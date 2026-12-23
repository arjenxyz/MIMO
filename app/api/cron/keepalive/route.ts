import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendLegalNotices } from "@/lib/server/legalMail";
import { logSystem } from "@/lib/server/log";

/**
 * The daily check that keeps the free Supabase project awake.
 * GET: Vercel Cron, with the CRON_SECRET header. POST: "Check now" in the developer panel.
 * It reads one real table, posts the result to Discord and saves it for the panel.
 * The Discord address lives only in the DISCORD_WEBHOOK_URL setting and is never logged.
 */
export const dynamic = "force-dynamic";
export const revalidate = 0;

const BUILD = process.env.NEXT_PUBLIC_BUILD_NUMBER ?? "";

function bearer(req: Request) {
  const h = req.headers.get("authorization") ?? "";
  return h.startsWith("Bearer ") ? h.slice(7).trim() : "";
}

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** True when the token belongs to a signed-in developer. The database decides. */
async function isDeveloper(token: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || !token) return false;
  const sb = createClient(url, key, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data, error } = await sb.rpc("is_developer");
  return !error && data === true;
}

async function toDiscord(ok: boolean, ms: number | null, error: string | null, source: string, words: number | null) {
  const hook = process.env.DISCORD_WEBHOOK_URL?.trim();
  if (!hook) return null;
  const embed = {
    title: ok ? "MIMO database is up" : "MIMO database check failed",
    color: ok ? 0x22a06b : 0xd6383f,
    fields: [
      { name: "Status", value: ok ? "OK" : "Error", inline: true },
      { name: "Response", value: ms === null ? "–" : `${ms} ms`, inline: true },
      { name: "Run by", value: source === "manual" ? "Check now (panel)" : "Daily schedule", inline: true },
      ...(words !== null ? [{ name: "Packs", value: String(words), inline: true }] : []),
      ...(error ? [{ name: "Error", value: error.slice(0, 900) }] : []),
    ],
    footer: { text: BUILD ? `MIMO v${BUILD}` : "MIMO" },
    timestamp: new Date().toISOString(),
  };
  try {
    const res = await fetch(hook, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: "MIMO status", embeds: [embed] }),
      signal: AbortSignal.timeout(8000),
    });
    return res.status;
  } catch {
    return 0;
  }
}

async function run(source: "cron" | "manual") {
  let ok = false;
  let ms: number | null = null;
  let error: string | null = null;
  let packs: number | null = null;
  let admin: ReturnType<typeof createAdminClient> | null = null;
  try {
    admin = createAdminClient();
    const t = Date.now();
    const { count, error: e } = await admin.from("packs").select("id", { count: "exact", head: true });
    ms = Date.now() - t;
    if (e) throw new Error(e.message);
    ok = true;
    packs = count ?? null;
  } catch (e) {
    error = e instanceof Error ? e.message : "Unknown error";
  }
  const discord = await toDiscord(ok, ms, error, source, packs);
  await logSystem(ok ? "info" : "error", "database check", ok ? `Database is up (${ms} ms)` : `Database check failed: ${error ?? "unknown"}`, {
    run: source === "manual" ? "Check now" : "daily schedule",
    discord: discord ?? "not set",
  });
  let saved = false;
  if (admin) {
    const { error: e } = await admin.from("app_heartbeat").insert({ ok, ms, error, discord, source });
    saved = !e;
    // Keep three months of checks.
    if (saved)
      await admin
        .from("app_heartbeat")
        .delete()
        .lt("checked_at", new Date(Date.now() - 90 * 86400000).toISOString());
  }
  // Members hear about a change to the legal texts at least 30 days before it counts.
  if (admin && ok) await sendLegalNotices(admin);
  return NextResponse.json({ ok, ms, error, discord, saved }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 500 });
  if (!same(bearer(req), `${secret}`)) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  return run("cron");
}

export async function POST(req: Request) {
  if (!(await isDeveloper(bearer(req)))) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  return run("manual");
}
