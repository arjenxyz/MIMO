"use client";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { SAMPLE_DET, SAMPLE_PACK, type DetItem } from "@/lib/content/sample";
import { closest, readTerm, sortFound, trPattern, type Found } from "@/lib/content/find";
import type { Entry, Pack, PackMeta } from "@/lib/content/types";
import type { ReviewEntry } from "@/lib/engine/types";
import type { IrregularAttempt, IrregularFormProgress, IrregularSession } from "@/lib/engine/irregularLearning";
import { cleanReview } from "./validate";

/** False in local development without Supabase keys: the app runs on sample content. */
export const hasBackend = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient | null {
  if (!hasBackend) return null;
  client ??= createClient();
  return client;
}

export async function currentUser(): Promise<User | null> {
  const sb = supabase();
  if (!sb) return null;
  const { data, error } = await sb.auth.getUser();
  if (data.user) return data.user;
  // No connection is not the same as signed out: the sign-in kept on this device still counts.
  if (error?.name === "AuthRetryableFetchError") return (await sb.auth.getSession()).data.session?.user ?? null;
  return null;
}

// --- official packs ------------------------------------------------------------

function sampleMeta(): PackMeta {
  const meta: PackMeta = { ...SAMPLE_PACK };
  delete (meta as Partial<Pack>).entries;
  delete (meta as Partial<Pack>).senseIds;
  return meta;
}

/** Official packs that have at least one live word, in natural order (list 2 before list 10).
 *  Hidden packs are left out unless asked for: devices that already have one still update it. */
export async function officialPacks({ includeHidden = false }: { includeHidden?: boolean } = {}): Promise<PackMeta[]> {
  const sb = supabase();
  if (!sb) return [sampleMeta()];
  const { data, error } = await sb
    .from("packs")
    .select("id, name, description, color, version, updated_at, hidden, locked, lock_reason, lock_note, pack_items(count), official_list_items(count)")
    .eq("kind", "official");
  if (error) throw error;
  const list = (data ?? [])
    .map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      color: p.color,
      kind: "official" as const,
      version: p.version,
      updatedAt: p.updated_at,
      count: (p.pack_items as unknown as { count: number }[])?.[0]?.count ?? 0,
      words: (p.official_list_items as unknown as { count: number }[])?.[0]?.count ?? 0,
      hidden: p.hidden === true,
      locked: p.locked === true,
      lockReason: (p.lock_reason as string | null) ?? null,
      lockNote: (p.lock_note as string | null) ?? null,
    }))
    .filter((p) => p.count > 0 && (includeHidden || !p.hidden))
    .sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
  // Until the first real words are ready, offer the built-in sample so a new
  // learner is never stuck.
  return list.length ? list : [sampleMeta()];
}

/** Which of these official pack ids the server still has. A list that was
 *  retired (its packs deleted) is missing here, so devices can drop it. */
export async function existingOfficialIds(ids: string[]): Promise<Set<string>> {
  const sb = supabase();
  if (!sb || !ids.length) return new Set(ids);
  const { data, error } = await sb.from("packs").select("id").eq("kind", "official").in("id", ids);
  if (error) throw error;
  return new Set((data ?? []).map((p) => p.id as string));
}

export async function downloadPack(meta: PackMeta): Promise<Pack> {
  const sb = supabase();
  if (!sb || meta.id === SAMPLE_PACK.id) return SAMPLE_PACK;
  const { data, error } = await sb.rpc("pack_entries", { p_pack: meta.id });
  if (error) throw error;
  const body = data as { senseIds: string[]; entries: Entry[] };
  return { ...meta, senseIds: body.senseIds, entries: body.entries, count: body.senseIds.length };
}

/** Looks a word up in the shared dictionary. */
export async function lookupWord(lemma: string): Promise<Entry | null> {
  const sb = supabase();
  const key = lemma.trim().toLowerCase();
  if (!sb) return SAMPLE_PACK.entries.find((e) => e.lemma === key) ?? null;
  const { data, error } = await sb.from("lexemes").select("id").eq("lemma", key).limit(1).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { data: res, error: failed } = await sb.rpc("entry_by_id", { p_id: data.id });
  if (failed) throw failed;
  const entry = res as Entry | null;
  return entry && Array.isArray(entry.senses) && entry.senses.length > 0 ? entry : null;
}

export type WordHit = Found;

/**
 * Searches the whole live dictionary, not just the packs on this device: English words that start
 * with the term, words it is a form of ("went" is go), and Turkish meanings.
 * Throws when the dictionary can't be reached, so an empty list means "nothing found".
 */
export async function searchWords(raw: string): Promise<WordHit[]> {
  const sb = supabase();
  const term = readTerm(raw);
  if (!sb || !term.tr) return [];
  type Lex = { id: string; lemma: string; cefr: string | null };
  type Meaning = { lexeme_id: string; tr: string; position: number };
  const [en, forms, tr] = await Promise.all([
    term.en ? sb.from("lexemes").select("id,lemma,cefr").eq("status", "live").ilike("lemma", `${term.en}%`).order("lemma").limit(12) : null,
    term.en.length >= 2 ? sb.from("senses").select("lexeme_id,tr,position").overlaps("forms", [term.en]).order("position").limit(12) : null,
    term.tr.length >= 2 ? sb.from("senses").select("lexeme_id,tr,position").filter("tr", "imatch", trPattern(term.tr, term.marked)).order("position").limit(150) : null,
  ]);
  const failed = en?.error ?? forms?.error ?? tr?.error;
  if (failed) throw failed;
  const lex = new Map<string, Lex>();
  for (const r of (en?.data ?? []) as Lex[]) lex.set(r.id, r);
  // The first meaning of a word that fits stands beside it in the list.
  const meaning = new Map<string, string>();
  for (const r of (tr?.data ?? []) as Meaning[]) if (!meaning.has(r.lexeme_id)) meaning.set(r.lexeme_id, r.tr);
  const formOf = new Map<string, string>();
  for (const r of (forms?.data ?? []) as Meaning[]) if (!formOf.has(r.lexeme_id)) formOf.set(r.lexeme_id, r.tr);

  const missing = [...new Set([...meaning.keys(), ...formOf.keys()])].filter((id) => !lex.has(id));
  if (missing.length) {
    const { data, error } = await sb.from("lexemes").select("id,lemma,cefr").eq("status", "live").in("id", missing);
    if (error) throw error;
    for (const r of (data ?? []) as Lex[]) lex.set(r.id, r);
  }
  const needTr = [...lex.keys()].filter((id) => !meaning.has(id) && !formOf.has(id));
  if (needTr.length) {
    const { data, error } = await sb.from("senses").select("lexeme_id,tr").in("lexeme_id", needTr).eq("position", 1);
    if (error) throw error;
    for (const r of (data ?? []) as Meaning[]) meaning.set(r.lexeme_id, r.tr);
  }
  const out = new Map<string, WordHit>();
  for (const [id, l] of lex) {
    const text = meaning.get(id) ?? formOf.get(id);
    if (!text || out.has(l.lemma)) continue;
    out.set(l.lemma, { lemma: l.lemma, tr: text, cefr: l.cefr, ...(formOf.has(id) && l.lemma !== term.en ? { form: term.en } : {}) });
  }
  return sortFound([...out.values()], raw);
}

/** Words that look like a spelling mistake. Empty when nothing is close, or offline. */
export async function nearWords(raw: string): Promise<string[]> {
  const sb = supabase();
  const { en } = readTerm(raw);
  if (!sb || en.length < 4) return [];
  // The first letter is almost always right; the second pair of letters catches most of the others.
  const { data } = await sb.from("lexemes").select("lemma").eq("status", "live").or(`lemma.ilike.${en[0]}%,lemma.ilike._${en.slice(1, 3).replace(/[^a-z]/g, "_")}%`).limit(900);
  return closest(en, (data ?? []).map((r) => r.lemma as string));
}

/**
 * Dictionary words that a word in a sentence can belong to: the word itself first,
 * then words it is a form of ("left" → left, leave; "went" → go).
 */
export async function wordsFor(keys: string[]): Promise<string[]> {
  const sb = supabase();
  if (!keys.length) return [];
  if (!sb) {
    const all = SAMPLE_PACK.entries;
    return [...new Set(keys.flatMap((k) => [...all.filter((e) => e.lemma === k), ...all.filter((e) => e.senses.some((s) => s.forms.includes(k)))].map((e) => e.lemma)))];
  }
  const [exact, forms] = await Promise.all([
    sb.from("lexemes").select("lemma").eq("status", "live").in("lemma", keys),
    sb.from("senses").select("forms,lexemes!inner(lemma)").overlaps("forms", keys).limit(30),
  ]);
  if (exact.error) throw exact.error;
  if (forms.error) throw forms.error;
  const lemmas = new Set((exact.data ?? []).map((r) => r.lemma as string));
  const rows = (forms.data ?? []) as unknown as { forms: string[]; lexemes: { lemma: string } }[];
  return [...new Set(keys.flatMap((k) => [...(lemmas.has(k) ? [k] : []), ...rows.filter((r) => r.forms.includes(k)).map((r) => r.lexemes.lemma)]))];
}

// --- the learner's own word list -------------------------------------------------

/** Words this member saved, newest first. Null when signed out or without a server. */
export async function savedWordIds(): Promise<string[] | null> {
  const sb = supabase();
  if (!sb) return null;
  const { data, error } = await sb.from("saved_words").select("lexeme_id").order("created_at", { ascending: false }).limit(500);
  if (error) throw error;
  return (data ?? []).map((r) => r.lexeme_id as string);
}

export async function saveWordId(id: string) {
  const { error } = (await supabase()?.from("saved_words").insert({ lexeme_id: id })) ?? { error: null };
  if (error && error.code !== "23505") throw error;
}

export async function removeWordIds(ids: string[]) {
  if (!ids.length) return;
  const { error } = (await supabase()?.from("saved_words").delete().in("lexeme_id", ids)) ?? { error: null };
  if (error) throw error;
}

export async function entryById(id: string): Promise<Entry | null> {
  const { data, error } = (await supabase()?.rpc("entry_by_id", { p_id: id })) ?? { data: null, error: null };
  if (error) throw error;
  const entry = data as Entry | null;
  return entry && Array.isArray(entry.senses) && entry.senses.length > 0 ? entry : null;
}

/** Puts a missing word in the generation queue. Signed-in only. */
export async function requestWord(lemma: string): Promise<"queued" | "exists" | "offline"> {
  const sb = supabase();
  if (!sb) return "offline";
  const { data, error } = await sb.rpc("request_word", { p_lemma: lemma });
  if (error) throw error;
  return data as "queued" | "exists";
}

export async function reportEntry(senseId: string, field: string, reason: string, device: string) {
  const sb = supabase();
  if (!sb) return;
  await sb.rpc("report_entry", { p_sense: senseId, p_field: field, p_reason: reason, p_device: device });
}


export type RemoteIrregularLearning = {
  progress: IrregularFormProgress[];
  attempts: IrregularAttempt[];
  sessions: IrregularSession[];
};

export async function pullIrregularLearning(): Promise<RemoteIrregularLearning> {
  const sb = supabase();
  if (!sb) return { progress: [], attempts: [], sessions: [] };
  const progress = await sb.from("irregular_verb_progress")
    .select("verb_id,form,stage_progress,interval_days,repetitions,lapses,due_at,last_reviewed_at,updated_at");
  if (progress.error) throw progress.error;
  const sessionRows: Record<string, unknown>[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from("irregular_learning_sessions")
      .select("id,stage,verb_ids,started_at,finished_at,correct,total")
      .order("started_at").range(from, from + 999);
    if (error) throw error;
    sessionRows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  const attemptRows: Record<string, unknown>[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from("irregular_learning_attempts")
      .select("id,session_id,verb_id,stage,form,exercise_type,answer,expected,correct,hint_used,ms,created_at")
      .order("created_at").range(from, from + 999);
    if (error) throw error;
    attemptRows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return {
    progress: (progress.data ?? []).map((row) => ({
      id: `${row.verb_id}:${row.form}`, verb: row.verb_id, form: row.form,
      stages: row.stage_progress, intervalDays: row.interval_days, repetitions: row.repetitions, lapses: row.lapses,
      dueAt: row.due_at, lastReviewedAt: row.last_reviewed_at, updatedAt: row.updated_at, synced: true,
    })) as IrregularFormProgress[],
    sessions: sessionRows.map((row) => ({ id: row.id, stage: row.stage, verbIds: row.verb_ids, startedAt: row.started_at, finishedAt: row.finished_at, correct: row.correct, total: row.total, synced: true })) as IrregularSession[],
    attempts: attemptRows.map((row) => ({
      id: row.id, sessionId: row.session_id, verb: row.verb_id, stage: row.stage, form: row.form,
      exerciseType: row.exercise_type, answer: row.answer, expected: row.expected, correct: row.correct,
      hintUsed: row.hint_used, ms: row.ms, at: row.created_at, synced: true,
    })) as IrregularAttempt[],
  };
}

export async function pushIrregularLearning(userId: string, data: RemoteIrregularLearning) {
  const sb = supabase();
  if (!sb) return { attemptIds: [] as string[], sessionIds: [] as string[] };
  const progressRows = data.progress.map((row) => ({
    user_id: userId, verb_id: row.verb, form: row.form, stage_progress: row.stages,
    interval_days: row.intervalDays, repetitions: row.repetitions, lapses: row.lapses,
    due_at: row.dueAt, last_reviewed_at: row.lastReviewedAt, updated_at: row.updatedAt,
  }));
  for (let i = 0; i < progressRows.length; i += 500) {
    const { error } = await sb.from("irregular_verb_progress").upsert(progressRows.slice(i, i + 500), { onConflict: "user_id,verb_id,form" });
    if (error) throw error;
  }
  const sessions = data.sessions.filter((row) => !row.synced).map((row) => ({
    id: row.id, user_id: userId, stage: row.stage, verb_ids: row.verbIds,
    started_at: row.startedAt, finished_at: row.finishedAt, correct: row.correct, total: row.total,
  }));
  for (const row of sessions) {
    const { error } = await sb.from("irregular_learning_sessions").upsert(row, { onConflict: "id" });
    if (error) throw error;
  }
  const attempts = data.attempts.filter((row) => !row.synced).map((row) => ({
    id: row.id, user_id: userId, session_id: row.sessionId, verb_id: row.verb, stage: row.stage, form: row.form,
    exercise_type: row.exerciseType, answer: row.answer.slice(0, 120), expected: row.expected.slice(0, 120),
    correct: row.correct, hint_used: row.hintUsed, ms: row.ms, created_at: row.at,
  }));
  const attemptIds: string[] = [];
  for (let i = 0; i < attempts.length; i += 500) {
    const chunk = attempts.slice(i, i + 500);
    const { error } = await sb.from("irregular_learning_attempts").upsert(chunk, { onConflict: "id", ignoreDuplicates: true });
    if (error) throw error;
    attemptIds.push(...chunk.map((row) => row.id));
  }
  return { attemptIds, sessionIds: sessions.map((row) => row.id) };
}

// --- reviews -------------------------------------------------------------------

export async function pushReviews(userId: string, rows: ReviewEntry[]): Promise<string[]> {
  const sb = supabase();
  if (!sb || !rows.length) return [];
  // Only rows the server will take: one broken row from an old version must not
  // hold back the others. Ids are made once on the device, so sending a row
  // again (after a reload mid-send) is ignored by the server, never doubled.
  const clean = rows.map(cleanReview).filter((r): r is ReviewEntry => !!r);
  const payload = clean.map((r) => ({
    id: r.id,
    user_id: userId,
    sense_id: r.senseId,
    facet: r.facet,
    grade: r.grade,
    correct: r.correct,
    answer: r.answer ?? null,
    ms: r.ms,
    reviewed_at: r.reviewedAt,
    device_id: r.deviceId,
  }));
  const done: string[] = [];
  for (let i = 0; i < payload.length; i += 500) {
    const chunk = payload.slice(i, i + 500);
    const { error } = await sb.from("review_log").upsert(chunk, { onConflict: "id", ignoreDuplicates: true });
    if (error) throw error;
    done.push(...chunk.map((c) => c.id));
  }
  return done;
}

export async function pullReviews(since: string | null): Promise<ReviewEntry[]> {
  const sb = supabase();
  if (!sb) return [];
  const out: ReviewEntry[] = [];
  for (let from = 0; ; from += 1000) {
    let q = sb
      .from("review_log")
      .select("id, sense_id, facet, grade, correct, answer, ms, reviewed_at, device_id, received_at")
      .order("received_at")
      .range(from, from + 999);
    if (since) q = q.gt("received_at", since);
    const { data, error } = await q;
    if (error) throw error;
    for (const r of data ?? []) {
      out.push({
        id: r.id,
        senseId: r.sense_id,
        facet: r.facet,
        grade: r.grade,
        correct: r.correct,
        answer: r.answer ?? undefined,
        ms: r.ms,
        reviewedAt: r.reviewed_at,
        deviceId: r.device_id,
      });
    }
    if (!data || data.length < 1000) break;
  }
  return out;
}

// --- DET pool ---------------------------------------------------------------------

export async function detItems(kind: DetItem["kind"], limit = 30): Promise<DetItem[]> {
  const sb = supabase();
  if (!sb) return SAMPLE_DET.filter((d) => d.kind === kind);
  const { data, error } = await sb
    .from("det_items")
    .select("id, kind, title, body, answers, cefr, set_date")
    .eq("kind", kind)
    .order("set_date", { ascending: false, nullsFirst: false })
    .order("id", { ascending: false })
    .limit(limit);
  if (error) throw error;
  const rows = (data ?? []).map((d) => ({ ...d, setDate: d.set_date }) as DetItem);
  return rows.length ? rows : SAMPLE_DET.filter((d) => d.kind === kind);
}

/** Graded reading passages (A1–B1): undated, so they never mix with the daily DET sets. */
export const READ_LEVELS = ["A1", "A2", "B1"] as const;
export type ReadLevel = (typeof READ_LEVELS)[number];

export async function detLevelItems(): Promise<DetItem[]> {
  const sb = supabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from("det_items")
    .select("id, kind, title, body, answers, cefr, set_date, topic")
    .eq("kind", "read_complete")
    .is("set_date", null)
    .in("cefr", [...READ_LEVELS])
    .order("id", { ascending: true })
    .limit(1000);
  if (error) throw error;
  return (data ?? []).map((d) => ({ ...d, setDate: d.set_date }) as DetItem);
}

/** Passages this signed-in learner has finished, on any device. Empty when signed out or not reachable. */
export async function readingDone(): Promise<Set<number>> {
  const sb = supabase();
  if (!sb) return new Set();
  const { data: auth } = await sb.auth.getSession();
  if (!auth.session) return new Set();
  const { data, error } = await sb.from("reading_done").select("item_id").limit(5000);
  if (error) return new Set();
  return new Set((data ?? []).map((r) => Number(r.item_id)));
}

/** Marks a passage as finished for the signed-in learner. The first finish stays; nothing is overwritten. */
export async function markReadingDone(itemId: number, correct: number, total: number) {
  const sb = supabase();
  if (!sb || itemId <= 0) return;
  const { data: auth } = await sb.auth.getSession();
  if (!auth.session) return;
  await sb
    .from("reading_done")
    .upsert({ item_id: itemId, correct: Math.min(correct, total), total: Math.min(total, 100) }, { onConflict: "user_id,item_id", ignoreDuplicates: true });
}

// --- practice lock and developer panel ------------------------------------------

export type PracticeProgress = { open: boolean; passages: number; sentences: number; lastAdded: string | null };

/** Whether practice is open to everyone, plus counts the closed page may show. */
export async function practiceProgress(): Promise<PracticeProgress> {
  const sb = supabase();
  if (!sb) return { open: true, passages: 0, sentences: 0, lastAdded: null };
  const { data, error } = await sb.rpc("practice_progress");
  if (error) throw error;
  const d = (data ?? {}) as { open?: boolean; passages?: number; sentences?: number; last_added?: string | null };
  return { open: Boolean(d.open), passages: d.passages ?? 0, sentences: d.sentences ?? 0, lastAdded: d.last_added ?? null };
}

/** The server decides who is a developer; this only asks it. Null: no answer. */
export async function isDeveloper(): Promise<boolean | null> {
  const sb = supabase();
  if (!sb) return false;
  const { data, error } = await sb.rpc("is_developer");
  if (error) return null;
  return data === true;
}

export type DevStatus = {
  now: string;
  practice_open: boolean;
  det: {
    passages: number;
    sentences: number;
    hidden: number;
    today: number;
    last_added: string | null;
    by_day: { day: string; read: number; listen: number }[];
    recent: { id: number; kind: string; title: string | null; body: string; topic: string | null; set_date: string | null; created_at: string }[];
  };
  jobs: { kind: string; status: string; n: number }[];
  failures: { kind: string; key: string; attempts: number; error: string; updated_at: string }[];
  runs: { id: number; started_at: string; finished_at: string | null; model_calls: number; jobs_done: number; jobs_failed: number; note: string | null }[];
  calls_today: number;
  runs_today: number;
  last_work: string | null;
  words: { live: number; listed: number; requests: number; reports: number };
  packs: { id: string; senses: number; listed: number }[];
  learners: { accounts: number; active_7d: number; reviews_7d: number };
};

export async function devStatus(): Promise<DevStatus> {
  const sb = supabase();
  if (!sb) throw new Error("This copy of MIMO has no server.");
  const { data, error } = await sb.rpc("dev_status");
  if (error) throw error;
  return data as DevStatus;
}

export type Heartbeat = { id: number; checked_at: string; ok: boolean; ms: number | null; error: string | null; discord: number | null; source: string };

/** The last daily database checks (developers only). */
export async function devHeartbeat(limit = 7): Promise<Heartbeat[]> {
  const sb = supabase();
  if (!sb) return [];
  const { data, error } = await sb.rpc("dev_heartbeat", { p_limit: limit });
  if (error) throw error;
  return (data ?? []) as Heartbeat[];
}

/** Runs the daily check now: the server asks the database, tells Discord and saves the result. */
export async function runHeartbeat(): Promise<{ ok: boolean; ms: number | null; error: string | null; discord: number | null; saved: boolean }> {
  const sb = supabase();
  if (!sb) throw new Error("This copy of MIMO has no server.");
  const { data } = await sb.auth.getSession();
  const res = await fetch("/api/cron/keepalive", { method: "POST", headers: { Authorization: `Bearer ${data.session?.access_token ?? ""}` } });
  if (res.status === 401) throw new Error("Only a developer can run the check.");
  return res.json();
}

export async function setPracticeOpen(open: boolean): Promise<boolean> {
  const sb = supabase();
  if (!sb) throw new Error("This copy of MIMO has no server.");
  const { data, error } = await sb.rpc("dev_set_practice_open", { p_open: open });
  if (error) throw error;
  return data === true;
}

// --- maintenance mode -----------------------------------------------------------

export type Maintenance = { on: boolean; message: string | null; since: string | null };

export async function maintenanceState(): Promise<Maintenance> {
  const sb = supabase();
  if (!sb) return { on: false, message: null, since: null };
  const { data, error } = await sb.from("app_flags").select("value").eq("key", "maintenance").maybeSingle();
  if (error) throw error;
  const v = (data?.value ?? {}) as Partial<Maintenance>;
  return { on: v.on === true, message: v.message ?? null, since: v.since ?? null };
}

/** Only a developer may change it; the server checks. */
export async function setMaintenance(on: boolean, message?: string): Promise<Maintenance> {
  const sb = supabase();
  if (!sb) throw new Error("This copy of MIMO has no server.");
  const { data, error } = await sb.rpc("dev_set_maintenance", { p_on: on, p_message: message ?? null });
  if (error) throw error;
  const v = (data ?? {}) as Partial<Maintenance>;
  return { on: v.on === true, message: v.message ?? null, since: v.since ?? null };
}

// --- account setup ----------------------------------------------------------------
// The packs a learner studies and their daily numbers live with the account too,
// so a new device or browser opens straight to the app instead of setup.

export type AccountSetup = {
  dailyNew: number | null;
  reviewCap: number | null;
  packs: { id: string; active: boolean }[];
};

export async function pullSetup(userId: string): Promise<AccountSetup> {
  const sb = supabase();
  if (!sb) return { dailyNew: null, reviewCap: null, packs: [] };
  const [learner, packs] = await Promise.all([
    sb.from("learners").select("daily_new, review_cap").eq("id", userId).maybeSingle(),
    sb.from("learner_packs").select("pack_id, active").eq("user_id", userId).order("added_at"),
  ]);
  if (learner.error) throw learner.error;
  if (packs.error) throw packs.error;
  return {
    dailyNew: learner.data?.daily_new ?? null,
    reviewCap: learner.data?.review_cap ?? null,
    packs: (packs.data ?? []).map((p) => ({ id: p.pack_id as string, active: p.active as boolean })),
  };
}

/** What this device last sent, so opening the site doesn't send the same again. */
const SENT_KEY = "mimo.setupSent";
const sent = (v?: string) => {
  try {
    if (v === undefined) return localStorage.getItem(SENT_KEY);
    localStorage.setItem(SENT_KEY, v);
  } catch {}
  return null;
};

export async function pushSetup(
  userId: string,
  setup: { dailyNew: number; reviewCap: number; packs: { id: string; active: boolean }[] }
) {
  const sb = supabase();
  if (!sb) return;
  const what = JSON.stringify([userId, setup.dailyNew, setup.reviewCap, setup.packs]);
  if (sent() === what) return;
  const learner = await sb
    .from("learners")
    .upsert({ id: userId, daily_new: setup.dailyNew, review_cap: setup.reviewCap }, { onConflict: "id" });
  if (learner.error) throw learner.error;
  if (!setup.packs.length) return void sent(what);
  const rows = setup.packs.map((p) => ({ user_id: userId, pack_id: p.id, active: p.active }));
  const packs = await sb.from("learner_packs").upsert(rows, { onConflict: "user_id,pack_id" });
  if (packs.error) throw packs.error;
  sent(what);
}

/** A pack the learner removed on this device leaves the account's list too. Its progress stays. */
export async function forgetPack(userId: string, packId: string) {
  const sb = supabase();
  if (!sb) return;
  sent("");
  await sb.from("learner_packs").delete().eq("user_id", userId).eq("pack_id", packId);
}

/** Official packs that hold any of these senses, for accounts that have progress but no saved pack list. */
export async function packsForSenses(senseIds: string[]): Promise<string[]> {
  const sb = supabase();
  if (!sb || !senseIds.length) return [];
  const found = new Set<string>();
  for (let i = 0; i < senseIds.length; i += 200) {
    const { data, error } = await sb.from("pack_items").select("pack_id").in("sense_id", senseIds.slice(i, i + 200));
    if (error) throw error;
    for (const r of data ?? []) found.add(r.pack_id as string);
  }
  return [...found];
}

/** The name on the signed-in account, if it has one. */
export async function myName(userId: string): Promise<string | null> {
  const sb = supabase();
  if (!sb) return null;
  const { data, error } = await sb.from("learners").select("display_name").eq("id", userId).maybeSingle();
  if (error) throw error;
  const name = (data?.display_name as string | null | undefined)?.trim();
  return name || null;
}

/** Give the account its name, once. An account that already has one keeps it, and that name comes back. */
export async function setMyName(name: string): Promise<string> {
  const sb = supabase();
  if (!sb) return name;
  const { data, error } = await sb.rpc("set_my_name", { p_name: name });
  if (error) throw error;
  return (data as string) || name;
}
