import { NextResponse } from "next/server";
import { createAdminClient, getSupabaseAdminKey } from "@/lib/supabase/admin";
import { deleteAccount, developerEmails, whoIs } from "@/lib/server/accounts";

/**
 * "Delete my account": a signed-in learner removes their own account and everything tied to it.
 * The account is read from the learner's own sign-in, so nobody can name someone else's.
 * The developer account can't be deleted here.
 */
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { confirm?: unknown } | null;
  if (!(req.headers.get("authorization") ?? "").trim()) return NextResponse.json({ ok: false, error: "not signed in" }, { status: 401 });
  if (body?.confirm !== "DELETE") return NextResponse.json({ ok: false, error: "not confirmed" }, { status: 400 });
  if (!getSupabaseAdminKey()) return NextResponse.json({ ok: false, error: "server not ready" }, { status: 500 });

  const sb = createAdminClient();
  const me = await whoIs(sb, req);
  if (!me) return NextResponse.json({ ok: false, error: "not signed in" }, { status: 401 });
  if ((await developerEmails(sb)).has((me.user.email ?? "").toLowerCase())) {
    return NextResponse.json({ ok: false, error: "developer" }, { status: 403 });
  }
  if (!(await deleteAccount(sb, me.user.id))) return NextResponse.json({ ok: false, error: "could not delete" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
