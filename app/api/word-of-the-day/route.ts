import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient, getSupabaseAdminKey } from "@/lib/supabase/admin";
import { logSystem } from "@/lib/server/log";
import { WOTD_CHANNEL, pickWord, questionPost, readWordEmbed, turkeyNow, wordPost } from "@/lib/wordOfDay";
import { readSettings } from "@/lib/chat";

/**
 * Word of the day. Once a day, from 09:00 Turkey time, the MIMO bot posts one Oxford 3000
 * word in #word-of-the-day, picked at random from the words it has never posted.
 * GET: Vercel Cron with the CRON_SECRET header. POST: open pages knock once a day, as a
 * backup if the schedule is late; it only posts when today's word is due and not out yet.
 * Nobody chooses the word or the text: both come from the database, on the server.
 */
export const dynamic = "force-dynamic";
export const revalidate = 0;

const DAY_KEY = (day: string) => `wotd_day:${day}`;
const QUESTION_KEY = (day: string) => `chat_question:${day}`;
const WORD_KEY = (id: string) => `wotd_word:${id}`;

type Item = { sense_id: string | null; senses: { lexeme_id: string; position: number; lexemes: { status: string } | null } | null };

/** All pages of a select, 1000 rows at a time. */
async function all<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[] | null> {
  const out: T[] = [];
  for (let from = 0; from < 50_000; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error || !data) return null;
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}

async function post(sb: SupabaseClient, day: string) {
  const items = await all<Item>((a, b) =>
    sb.from("pack_items").select("sense_id, senses(lexeme_id, position, lexemes(status))").like("pack_id", "ox3000%").not("sense_id", "is", null).order("pack_id").order("position").range(a, b) as unknown as PromiseLike<{ data: Item[] | null; error: unknown }>,
  );
  const flags = await all<{ key: string }>((a, b) => sb.from("app_flags").select("key").like("key", "wotd_word:%").order("key").range(a, b));
  if (!items || !flags) return { ok: false as const, error: "read failed" };
  const posted = new Set(flags.map((f) => f.key.slice("wotd_word:".length)));
  // One entry per word, with the first of its meanings that the Oxford packs teach.
  const words = new Map<string, { lexeme: string; sense: string; position: number }>();
  for (const it of items) {
    const s = it.senses;
    if (!it.sense_id || !s || s.lexemes?.status !== "live") continue;
    const had = words.get(s.lexeme_id);
    if (!had || s.position < had.position) words.set(s.lexeme_id, { lexeme: s.lexeme_id, sense: it.sense_id, position: s.position });
  }
  const pick = pickWord([...words.values()], (w) => w.lexeme, posted);
  if (!pick) return { ok: true as const, skipped: "every word has been posted" };

  const [{ data: lex }, { data: sense }, { data: ex }] = await Promise.all([
    sb.from("lexemes").select("lemma,pos,ipa,cefr").eq("id", pick.lexeme).single(),
    sb.from("senses").select("en,tr,collocations,forms,synonyms").eq("id", pick.sense).single(),
    sb.from("examples").select("en,tr").eq("sense_id", pick.sense).order("id").limit(1),
  ]);
  if (!lex || !sense) return { ok: false as const, error: "word read failed" };
  const row = {
    ...wordPost({
      word: lex.lemma,
      pos: lex.pos ?? "",
      ipa: lex.ipa ?? "",
      cefr: lex.cefr ?? "",
      meaning: sense.en ?? "",
      meaning_tr: sense.tr ?? "",
      example: ex?.[0]?.en ?? "",
      example_tr: ex?.[0]?.tr ?? "",
      collocations: sense.collocations ?? [],
      forms: sense.forms ?? [],
      synonyms: sense.synonyms ?? [],
      day,
    }),
    release_key: `wotd:${pick.lexeme}`,
  };
  const { error } = await sb.from("announcements").insert(row);
  if (error && error.code !== "23505") return { ok: false as const, error: "post failed" };
  // Remembered apart from the post, so a word whose post was deleted never comes back.
  await sb.from("app_flags").upsert({ key: WORD_KEY(pick.lexeme), value: { day } }, { onConflict: "key", ignoreDuplicates: true });
  return { ok: true as const, word: lex.lemma };
}

/**
 * The question of the day: a small writing task with today's word, in the chat.
 * It goes to #english-practice while that channel is open to everyone, or else to #general.
 */
async function askQuestion(sb: SupabaseClient, day: string) {
  const { data: posts, error } = await sb.from("announcements").select("embed").eq("channel", WOTD_CHANNEL).eq("hidden", false).order("id", { ascending: false }).limit(3);
  if (error) return { ok: false as const, error: "read failed" };
  const word = (posts ?? []).map((p) => readWordEmbed((p as { embed: unknown }).embed)).find((w) => w?.day === day);
  if (!word) return { ok: true as const, skipped: "no word today" };
  const { data: open, error: chErr } = await sb.from("chat_channels").select("id").in("id", ["english-practice", "general"]).eq("archived", false).is("read_role", null);
  if (chErr) return { ok: false as const, error: "channel read failed" };
  const ids = (open ?? []).map((c) => (c as { id: string }).id);
  const channel = ["english-practice", "general"].find((c) => ids.includes(c));
  if (!channel) return { ok: true as const, skipped: "no open channel" };
  // Today's lock, as for the word: only one server asks.
  const { error: lockErr } = await sb.from("app_flags").insert({ key: QUESTION_KEY(day), value: { channel } });
  if (lockErr) return lockErr.code === "23505" ? { ok: true as const, skipped: "already asked" } : { ok: false as const, error: "lock failed" };
  const { error: postErr } = await sb.from("chat_messages").insert(questionPost(word, channel));
  if (postErr) {
    await sb.from("app_flags").delete().eq("key", QUESTION_KEY(day));
    return { ok: false as const, error: "post failed" };
  }
  return { ok: true as const, asked: channel };
}

let doneDay: string | null = null;
let askedDay: string | null = null;

async function run() {
  if (process.env.VERCEL_ENV !== "production" && process.env.RELEASE_BOT_LOCAL !== "1") {
    return NextResponse.json({ ok: true, skipped: "not production" });
  }
  const { day, hour } = turkeyNow();
  if (doneDay === day && askedDay === day) return NextResponse.json({ ok: true, day, already: true });
  if (!getSupabaseAdminKey()) return NextResponse.json({ ok: false, error: "no server key" }, { status: 500 });
  const sb = createAdminClient();
  // The developer can turn the word off or move its hour in the panel.
  const { data: flag } = await sb.from("app_flags").select("value").eq("key", "community_settings").maybeSingle();
  const settings = readSettings((flag as { value?: unknown } | null)?.value);
  if (!settings.wotd_on) return NextResponse.json({ ok: true, skipped: "turned off" });
  if (hour < settings.wotd_hour) return NextResponse.json({ ok: true, skipped: "not yet" });
  const res = doneDay === day ? NextResponse.json({ ok: true, day, already: true }) : await runWord(sb, day);
  // The question needs today's word, so it comes after it. Its failure never holds the word back.
  if (res.ok && askedDay !== day && settings.question_on) {
    const q = await askQuestion(sb, day);
    if (q.ok) askedDay = day;
    if (!q.ok || "asked" in q) await logSystem(q.ok ? "info" : "error", "question of the day", q.ok ? `Asked in #${q.asked}` : `Question of the day failed: ${q.error}`, { day });
  }
  return res;
}

async function runWord(sb: SupabaseClient, day: string) {
  // Today's lock: the first server to write it posts; the others stop here.
  const { error: lockErr } = await sb.from("app_flags").insert({ key: DAY_KEY(day), value: { channel: WOTD_CHANNEL } });
  if (lockErr) {
    if (lockErr.code === "23505") {
      doneDay = day;
      return NextResponse.json({ ok: true, day, already: true });
    }
    return NextResponse.json({ ok: false, error: "lock failed" }, { status: 500 });
  }
  const r = await post(sb, day);
  // A failed post frees the day, so the next knock or run can try again.
  if (!r.ok) await sb.from("app_flags").delete().eq("key", DAY_KEY(day));
  else doneDay = day;
  await logSystem(r.ok ? "info" : "error", "word of the day", r.ok ? ("word" in r ? `Posted “${r.word}”` : r.skipped ?? "Nothing posted") : `Word of the day failed: ${r.error}`, { day });
  return NextResponse.json({ ...r, day }, { status: r.ok ? 200 : 500, headers: { "Cache-Control": "no-store" } });
}

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 500 });
  const h = req.headers.get("authorization") ?? "";
  if (!same(h.startsWith("Bearer ") ? h.slice(7).trim() : "", secret)) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  return run();
}

export async function POST() {
  return run();
}
