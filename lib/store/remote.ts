"use client";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { SAMPLE_DET, SAMPLE_PACK, type DetItem } from "@/lib/content/sample";
import type { Entry, Pack, PackMeta } from "@/lib/content/types";
import type { ReviewEntry } from "@/lib/engine/types";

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
  const { data } = await sb.auth.getUser();
  return data.user ?? null;
}

// --- official packs ------------------------------------------------------------

function sampleMeta(): PackMeta {
  const meta: PackMeta = { ...SAMPLE_PACK };
  delete (meta as Partial<Pack>).entries;
  delete (meta as Partial<Pack>).senseIds;
  return meta;
}

/** Official packs that have at least one live word, in natural order (list 2 before list 10). */
export async function officialPacks(): Promise<PackMeta[]> {
  const sb = supabase();
  if (!sb) return [sampleMeta()];
  const { data, error } = await sb
    .from("packs")
    .select("id, name, description, color, version, updated_at, pack_items(count), official_list_items(count)")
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
    }))
    .filter((p) => p.count > 0)
    .sort((a, b) => a.name.localeCompare(b.name, "tr", { numeric: true }));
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
  const { data } = await sb.from("lexemes").select("id").eq("lemma", key).limit(1).maybeSingle();
  if (!data) return null;
  const { data: res } = await sb.rpc("entry_by_id", { p_id: data.id });
  return (res as Entry) ?? null;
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

// --- reviews -------------------------------------------------------------------

export async function pushReviews(userId: string, rows: ReviewEntry[]): Promise<string[]> {
  const sb = supabase();
  if (!sb || !rows.length) return [];
  const payload = rows.map((r) => ({
    id: r.id,
    user_id: userId,
    sense_id: r.senseId,
    facet: r.facet,
    grade: r.grade,
    correct: r.correct,
    answer: r.answer?.slice(0, 200) ?? null,
    ms: Math.round(r.ms),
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

/** The server decides who is a developer; this only asks it. */
export async function isDeveloper(): Promise<boolean> {
  const sb = supabase();
  if (!sb) return false;
  const { data, error } = await sb.rpc("is_developer");
  if (error) return false;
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
  if (!sb) throw new Error("Bu kurulumda sunucu yok.");
  const { data, error } = await sb.rpc("dev_status");
  if (error) throw error;
  return data as DevStatus;
}

export async function setPracticeOpen(open: boolean): Promise<boolean> {
  const sb = supabase();
  if (!sb) throw new Error("Bu kurulumda sunucu yok.");
  const { data, error } = await sb.rpc("dev_set_practice_open", { p_open: open });
  if (error) throw error;
  return data === true;
}

export type DevReport = {
  id: number;
  sense_id: string;
  lemma: string;
  cefr: string | null;
  lexeme_status: string;
  tr: string;
  en: string | null;
  field: string;
  reason: string | null;
  created_at: string;
  resolved_at: string | null;
  same_sense: number;
};

/** Reports for the developer; null when the database doesn't have the inbox yet. */
export async function devReports(open: boolean): Promise<DevReport[] | null> {
  const sb = supabase();
  if (!sb) return null;
  const { data, error } = await sb.rpc("dev_reports", { p_open: open, p_limit: 50 });
  if (error) return null;
  return (data ?? []) as DevReport[];
}

export async function resolveReport(id: number, resolved: boolean): Promise<boolean> {
  const sb = supabase();
  if (!sb) throw new Error("Bu kurulumda sunucu yok.");
  const { data, error } = await sb.rpc("dev_resolve_report", { p_id: id, p_resolved: resolved });
  if (error) throw error;
  return data === true;
}
