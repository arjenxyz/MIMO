import { NextResponse } from "next/server";
import { createAdminClient, getSupabaseAdminKey } from "@/lib/supabase/admin";

/**
 * Whether one account is banned, for the "banned" page on a device that account used.
 * It answers yes or no for an account id and nothing else, so that page can lift itself
 * when the developer unbans the account, even after the session has ended.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (!getSupabaseAdminKey()) return NextResponse.json({ ok: false }, { status: 500 });
  const sb = createAdminClient();
  const { data, error } = await sb.auth.admin.getUserById(id);
  // A deleted account has nothing left to keep out.
  if (error || !data?.user) return NextResponse.json({ ok: true, banned: false }, { headers: { "Cache-Control": "no-store" } });
  const until = (data.user as { banned_until?: string | null }).banned_until;
  let banned = Boolean(until && Date.parse(until) > Date.now());
  if (!banned && data.user.email) {
    const email = data.user.email.toLowerCase();
    const { data: rows } = await sb.from("banned_emails").select("pattern");
    banned = (rows ?? []).some((r: { pattern: string }) => (r.pattern.startsWith("@") ? email.endsWith(r.pattern) : email === r.pattern));
  }
  return NextResponse.json({ ok: true, banned }, { headers: { "Cache-Control": "no-store" } });
}
