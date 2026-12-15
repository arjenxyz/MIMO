// Content generation worker. The only place that calls an AI model.
//
// cron-job.org calls this every 10 minutes:
//   POST https://<project>.supabase.co/functions/v1/generate
//   Authorization: Bearer <CRON_SECRET>
//
// Free-plan limits: 150 s wall clock, 2 s CPU (waiting on the network does not count).
// Each run takes at most GEN_BATCH jobs, runs two at a time, stops taking new work
// at 60 s and cuts model calls off at 135 s. Unfinished jobs go back to the queue.

import { createClient, type SupabaseClient } from "jsr:@supabase/supabase-js@2";
import { entryPrompt, judgePrompt, passagePrompt, sentencesPrompt } from "../_shared/prompts.ts";
import {
  applyJudge,
  checkDraft,
  checkPassage,
  checkSentence,
  recallFlags,
  type GroundSense,
  type JudgeReport,
  type PassageWords,
} from "../_shared/validate.ts";

const env = (k: string, d = "") => Deno.env.get(k) ?? d;
const BATCH = Number(env("GEN_BATCH", "4"));
const DAILY_CALLS = Number(env("GEN_DAILY_CALLS", "150"));
const DET_PASSAGES = Number(env("GEN_DAILY_DET_PASSAGES", "4"));
const DET_SENTENCES = Number(env("GEN_DAILY_DET_SENTENCES", "10"));
const MODEL = env("GEMINI_MODEL", "gemini-3.8-flash");
// The platform kills the run at 150 s. Stop starting jobs at 60 s, cut every
// model call off by 135 s, and give unfinished jobs back.
const START_BY_MS = 60_000;
const HARD_STOP_MS = 135_000;
const CALL_TIMEOUT_MS = 55_000;
const THINKING = env("GEMINI_THINKING", "low");
const MAX_ATTEMPTS = 3;

type Job = { id: number; kind: string; key: string; payload: Record<string, unknown>; attempts: number };

/** The model refused for a reason no retry fixes now (rate limit, bad or missing key). */
class QuotaError extends Error {}

let calls = 0;
let runStarted = 0;

async function gemini(prompt: string, temperature = 0.4): Promise<unknown> {
  const left = HARD_STOP_MS - (Date.now() - runStarted);
  if (left < 15_000) throw new QuotaError("out of time");
  calls++;
  const generationConfig: Record<string, unknown> = { responseMimeType: "application/json", temperature };
  if (THINKING) generationConfig.thinkingConfig = { thinkingLevel: THINKING };
  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": env("GEMINI_API_KEY") },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig }),
      signal: AbortSignal.timeout(Math.min(CALL_TIMEOUT_MS, left)),
    });
  } catch (e) {
    throw new QuotaError(`model call cut off: ${String(e).slice(0, 80)}`);
  }
  if (res.status === 429 || res.status === 503) throw new QuotaError(`model busy (${res.status})`);
  if (res.status === 400 || res.status === 401 || res.status === 403 || res.status === 404) {
    const detail = await res.text().catch(() => "");
    throw new QuotaError(`model ${res.status}: check GEMINI_API_KEY and GEMINI_MODEL. ${detail.slice(0, 200)}`);
  }
  if (!res.ok) throw new Error(`model ${res.status}`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  return JSON.parse(text);
}

/** Open dictionary senses for grounding. No senses, no entry. */
async function groundSenses(lemma: string): Promise<GroundSense[]> {
  const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(lemma)}`);
  if (!res.ok) return [];
  const rows = (await res.json()) as { meanings?: { partOfSpeech: string; definitions: { definition: string }[] }[] }[];
  const out: GroundSense[] = [];
  for (const r of rows ?? [])
    for (const m of r.meanings ?? [])
      for (const d of m.definitions.slice(0, 4)) out.push({ pos: m.partOfSpeech, definition: d.definition });
  return out.slice(0, 12);
}

function istanbulDate(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(d);
}

async function doWord(db: SupabaseClient, job: Job): Promise<"done" | "review"> {
  const lemma = String(job.payload.lemma ?? job.key).toLowerCase();
  // Never overwrite a word that is already live or was written by a person:
  // learners' review history points at its sense ids.
  const { data: existing } = await db.from("lexemes").select("id").eq("lemma", lemma).or("status.eq.live,quality.eq.human").limit(1);
  if (existing?.length) {
    await db.rpc("refresh_packs_for", { p_lemma: lemma });
    return "done";
  }
  const ground = await groundSenses(lemma);
  if (!ground.length) return "review";
  const draft = checkDraft(await gemini(entryPrompt(lemma, ground)), lemma);
  if (!draft.ok) throw new Error(`draft refused: ${draft.reason}`);
  const report = (await gemini(judgePrompt(draft.entry), 0)) as JudgeReport;
  const { entry, needsReview } = applyJudge(draft.entry, report);
  if (!entry.senses.length) return "review";

  const { data: lex, error } = await db
    .from("lexemes")
    .upsert(
      {
        lemma,
        pos: entry.pos || "word",
        ipa: entry.ipa,
        cefr: entry.cefr,
        family: entry.family,
        quality: "ai_verified",
        status: needsReview ? "draft" : "live",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "lemma,pos" }
    )
    .select("id")
    .single();
  if (error) throw error;
  await db.from("senses").delete().eq("lexeme_id", lex.id);
  const flags = recallFlags(entry.senses);
  for (let i = 0; i < entry.senses.length; i++) {
    const s = entry.senses[i];
    const { data: sense, error: e2 } = await db
      .from("senses")
      .insert({
        lexeme_id: lex.id,
        position: i + 1,
        tr: s.tr,
        en: s.en,
        collocations: s.collocations,
        synonyms: s.synonyms,
        forms: entry.forms,
        has_recall: flags[i],
      })
      .select("id")
      .single();
    if (e2) throw e2;
    await db.from("examples").insert(s.examples.map((x) => ({ sense_id: sense.id, en: x.en, tr: x.tr, form: x.form, source: MODEL })));
  }
  if (!needsReview) await db.rpc("refresh_packs_for", { p_lemma: lemma });
  return needsReview ? "review" : "done";
}

const PASSAGE_WORDS = 24;

/** Every Oxford 3000 headword, and the B1-B2 ones, from the official pack lists. */
async function oxfordLists(db: SupabaseClient): Promise<{ all: Set<string>; b: string[] }> {
  const all = new Set<string>();
  const b = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("official_list_items").select("pack_id, lemma").like("pack_id", "ox3000-%").range(from, from + 999);
    if (error) throw error;
    for (const r of data ?? []) {
      const lemma = String(r.lemma).toLowerCase();
      all.add(lemma);
      if (/^ox3000-b[12]-/.test(String(r.pack_id))) b.add(lemma);
    }
    if (!data || data.length < 1000) break;
  }
  return { all, b: [...b] };
}

/** B1-B2 Oxford words that learners reviewed in the last two weeks, most reviewed first. */
async function studiedWords(db: SupabaseClient, b: Set<string>): Promise<string[]> {
  const since = new Date(Date.now() - 14 * 86_400_000).toISOString();
  const { data: logs } = await db.from("review_log").select("sense_id").gte("reviewed_at", since).order("reviewed_at", { ascending: false }).limit(1000);
  const count = new Map<string, number>();
  for (const r of logs ?? []) count.set(r.sense_id, (count.get(r.sense_id) ?? 0) + 1);
  const ids = [...count.keys()].slice(0, 150);
  if (!ids.length) return [];
  const { data: senses } = await db.from("senses").select("id, lexemes(lemma)").in("id", ids);
  const byLemma = new Map<string, number>();
  for (const s of senses ?? []) {
    const lex = (s as { lexemes?: { lemma?: string } | { lemma?: string }[] }).lexemes;
    const lemma = String((Array.isArray(lex) ? lex[0]?.lemma : lex?.lemma) ?? "").toLowerCase();
    if (b.has(lemma)) byLemma.set(lemma, (byLemma.get(lemma) ?? 0) + (count.get(s.id) ?? 0));
  }
  return [...byLemma.entries()].sort((x, y) => y[1] - x[1]).map(([l]) => l);
}

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

async function doPassages(db: SupabaseClient, job: Job) {
  const { data: recent } = await db.from("det_items").select("topic").eq("kind", "read_complete").order("id", { ascending: false }).limit(20);
  const avoid = [...new Set((recent ?? []).map((r) => r.topic).filter(Boolean))] as string[];
  // Gaps come from the Oxford 3000: half the word list is what learners are
  // studying now, the rest is drawn from the B1-B2 packs. Without the lists
  // (migration not run yet) passages are written as before.
  let words: PassageWords | undefined;
  let pick: string[] = [];
  try {
    const { all, b } = await oxfordLists(db);
    if (b.length >= PASSAGE_WORDS) {
      const studied = shuffle((await studiedWords(db, new Set(b))).slice(0, 40)).slice(0, PASSAGE_WORDS / 2);
      const rest = shuffle(b.filter((w) => !studied.includes(w))).slice(0, PASSAGE_WORDS - studied.length);
      pick = shuffle([...studied, ...rest]);
      words = { oxford: all, targets: new Set(pick) };
    }
  } catch (e) {
    console.warn("oxford lists unavailable", e);
  }
  const rows = (await gemini(passagePrompt(DET_PASSAGES + 2, avoid, pick), 0.8)) as { title: string; body: string; topic: string }[];
  const pass = (w?: PassageWords) =>
    rows.map((r) => ({ ...r, check: checkPassage(String(r.body ?? ""), w) })).filter((r) => r.check.ok).slice(0, DET_PASSAGES);
  // If no passage meets the word rule, take the ones that come closest rather
  // than spend another model call on a retry.
  let good = pass(words);
  if (!good.length && words) good = pass({ ...words, minTargets: 1, oxfordShare: 0.5 });
  if (!good.length) throw new Error("no valid passage");
  const { error } = await db.from("det_items").insert(
    good.map((r) => ({ kind: "read_complete", title: String(r.title).slice(0, 80), body: r.body, answers: r.check.answers, topic: String(r.topic).slice(0, 60), set_date: job.key }))
  );
  if (error) throw error;
}

async function doSentences(db: SupabaseClient, job: Job) {
  const rows = (await gemini(sentencesPrompt(DET_SENTENCES + 4), 0.8)) as string[];
  const good = [...new Set(rows.map((s) => String(s).trim()))].filter(checkSentence).slice(0, DET_SENTENCES);
  if (!good.length) throw new Error("no valid sentence");
  const { error } = await db.from("det_items").insert(good.map((body) => ({ kind: "listen_type", body, answers: [body], set_date: job.key })));
  if (error) throw error;
}

Deno.serve(async (req) => {
  // GET or POST both work. The secret goes in "Authorization: Bearer <CRON_SECRET>"
  // (or "x-cron-secret: <CRON_SECRET>"). The reply says which part is wrong.
  const secret = env("CRON_SECRET").trim();
  if (!secret) return Response.json({ ok: false, error: "CRON_SECRET is not set in the function secrets" }, { status: 500 });
  const header = (req.headers.get("authorization") ?? req.headers.get("x-cron-secret") ?? "").trim();
  if (!header) return Response.json({ ok: false, error: "no Authorization header" }, { status: 401 });
  const given = header.replace(/^bearer\s+/i, "").trim();
  if (given !== secret) return Response.json({ ok: false, error: "secret does not match CRON_SECRET" }, { status: 401 });

  const started = Date.now();
  runStarted = started;
  calls = 0;
  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });

  // Today's quota, counted in model calls.
  const dayStart = new Date(`${istanbulDate()}T00:00:00+03:00`).toISOString();
  const { data: runs } = await db.from("gen_runs").select("model_calls").gte("started_at", dayStart);
  const used = (runs ?? []).reduce((n, r) => n + (r.model_calls ?? 0), 0);
  const { data: run } = await db.from("gen_runs").insert({}).select("id").single();
  if (used >= DAILY_CALLS) {
    await db.from("gen_runs").update({ finished_at: new Date().toISOString(), note: "daily quota reached" }).eq("id", run!.id);
    return Response.json({ ok: true, skipped: "quota" });
  }

  // The day's DET set is queued once; the unique key makes repeats a no-op.
  const today = istanbulDate();
  await db.from("gen_jobs").upsert(
    [
      { kind: "det_read", key: today, requests: 1000 },
      { kind: "det_listen", key: today, requests: 1000 },
    ],
    { onConflict: "kind,key", ignoreDuplicates: true }
  );

  const { data: jobs, error } = await db.rpc("claim_gen_jobs", { p_limit: BATCH });
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });

  let done = 0;
  let failed = 0;
  const queue = [...((jobs ?? []) as Job[])];

  // Jobs this run claimed but never started: back to the queue, attempt not counted.
  async function release(rest: Job[]) {
    await Promise.all(
      rest.map((j) => db.from("gen_jobs").update({ status: "queued", attempts: Math.max(0, j.attempts - 1) }).eq("id", j.id))
    );
  }

  async function worker() {
    while (queue.length) {
      if (Date.now() - started > START_BY_MS || used + calls >= DAILY_CALLS) {
        // Out of time or quota: hand the rest back untouched.
        await release(queue.splice(0));
        return;
      }
      const job = queue.shift()!;
      try {
        let status: "done" | "review" = "done";
        if (job.kind === "word") status = await doWord(db, job);
        else if (job.kind === "det_read") await doPassages(db, job);
        else if (job.kind === "det_listen") await doSentences(db, job);
        await db.from("gen_jobs").update({ status, error: null, updated_at: new Date().toISOString() }).eq("id", job.id);
        done++;
      } catch (e) {
        failed++;
        const quota = e instanceof QuotaError;
        const status = quota ? "queued" : job.attempts >= MAX_ATTEMPTS ? "failed" : "queued";
        // A quota or key problem is not the job's fault: give the attempt back.
        const attempts = quota ? Math.max(0, job.attempts - 1) : job.attempts;
        await db.from("gen_jobs").update({ status, attempts, error: String(e).slice(0, 300), updated_at: new Date().toISOString() }).eq("id", job.id);
        if (quota) {
          // The model said stop: return the rest of this run's jobs to the queue.
          await release(queue.splice(0));
        }
      }
    }
  }

  const work = (async () => {
    await Promise.all([worker(), worker()]);
    await db
      .from("gen_runs")
      .update({ finished_at: new Date().toISOString(), model_calls: calls, jobs_done: done, jobs_failed: failed })
      .eq("id", run!.id);
  })();

  // cron-job.org stops waiting after 30 s. Answer at once and keep working in
  // the background; the 150 s limit still applies, which the deadline respects.
  const runtime = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime;
  if (runtime) {
    runtime.waitUntil(work);
    return Response.json({ ok: true, claimed: jobs?.length ?? 0 }, { status: 202 });
  }
  await work;
  return Response.json({ ok: true, done, failed, calls, ms: Date.now() - started });
});
