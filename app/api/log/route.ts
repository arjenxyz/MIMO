import { NextResponse } from "next/server";
import { logSystem } from "@/lib/server/log";

/**
 * Errors that happen on someone's screen, sent by the page so they show in #system-logs.
 * Anyone can send one, so it is short, plain text only, and limited per address.
 */
export const dynamic = "force-dynamic";

const seen = new Map<string, number[]>();

function allowed(ip: string) {
  const now = Date.now();
  const list = (seen.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  if (list.length >= 15) return false;
  list.push(now);
  seen.set(ip, list);
  if (seen.size > 5000) seen.clear();
  return true;
}

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, max) : "");

export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  if (!allowed(ip)) return NextResponse.json({ ok: false }, { status: 429 });
  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const message = clean(body.message, 400);
  if (!message) return NextResponse.json({ ok: false }, { status: 400 });
  await logSystem("error", "client", message, {
    page: clean(body.page, 200),
    where: clean(body.where, 600),
    browser: clean(req.headers.get("user-agent"), 200),
  });
  return NextResponse.json({ ok: true });
}
