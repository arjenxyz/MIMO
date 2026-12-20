import { NextResponse } from "next/server";
import { createAdminClient, getSupabaseAdminKey } from "@/lib/supabase/admin";

/**
 * "Delete my account": a signed-in learner removes their own account and everything tied to it.
 * The account is read from the learner's own sign-in, so nobody can name someone else's.
 * Deleting the account takes its learning data with it (cards, answers, packs, settings, irregular verbs).
 * Reports they sent are removed too. The developer account can't be deleted here.
 */
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  const body = (await req.json().catch(() => null)) as { confirm?: unknown } | null;
  if (!token) return NextResponse.json({ ok: false, error: "not signed in" }, { status: 401 });
  if (body?.confirm !== "DELETE") return NextResponse.json({ ok: false, error: "not confirmed" }, { status: 400 });
  if (!getSupabaseAdminKey()) return NextResponse.json({ ok: false, error: "server not ready" }, { status: 500 });

  const sb = createAdminClient();
  const { data: who, error: whoErr } = await sb.auth.getUser(token);
  const user = who?.user;
  if (whoErr || !user) return NextResponse.json({ ok: false, error: "not signed in" }, { status: 401 });

  const email = (user.email ?? "").toLowerCase();
  if (email) {
    const { data: dev } = await sb.from("developers").select("email").eq("email", email).limit(1);
    if (dev?.length) return NextResponse.json({ ok: false, error: "developer" }, { status: 403 });
  }

  // Reports keep no link to a deleted account by themselves, so remove them first.
  const { error: fbErr } = await sb.from("feedback").delete().eq("user_id", user.id);
  if (fbErr) return NextResponse.json({ ok: false, error: "could not remove reports" }, { status: 500 });

  const { error } = await sb.auth.admin.deleteUser(user.id);
  if (error) return NextResponse.json({ ok: false, error: "could not delete" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
