import { NextResponse } from "next/server";
import { createAdminClient, getSupabaseAdminKey } from "@/lib/supabase/admin";
import { cleanPattern, deleteAccount, developerEmails, isDeveloper, patternMatches, shownName, whoIs } from "@/lib/server/accounts";

/**
 * The developer panel's account tools: delete an account with all its data, ban or unban it,
 * and keep a list of emails or domains that can't sign up. Only a developer's own sign-in
 * can use it (the database decides, as everywhere else), and a developer account is never touched.
 */
export const dynamic = "force-dynamic";

const FOREVER = "876000h";

/** Tells every open MIMO page to ask whether its account is still allowed in. */
async function tellPagesToRecheck() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = getSupabaseAdminKey();
  if (!url || !key) return;
  try {
    await fetch(`${url}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ messages: [{ topic: "mimo-ban", event: "recheck", payload: {} }] }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    // Pages also check on their own every few minutes.
  }
}

async function gate(req: Request) {
  if (!getSupabaseAdminKey()) return { error: NextResponse.json({ ok: false, error: "server not ready" }, { status: 500 }) };
  const sb = createAdminClient();
  const me = await whoIs(sb, req);
  if (!me || !(await isDeveloper(me.token))) return { error: NextResponse.json({ ok: false, error: "developers only" }, { status: 403 }) };
  return { sb, me };
}

export async function GET(req: Request) {
  const g = await gate(req);
  if ("error" in g) return g.error;
  const { sb } = g;
  const [users, emails, log] = await Promise.all([
    sb.auth.admin.listUsers({ perPage: 1000 }),
    sb.from("banned_emails").select("pattern,note,added_at").order("added_at", { ascending: false }),
    sb.from("admin_actions").select("id,action,target_name,target_pattern,done_by_email,at").order("at", { ascending: false }).limit(50),
  ]);
  const now = Date.now();
  const devs = await developerEmails(sb);
  const developers = (users.data?.users ?? []).filter((u) => devs.has((u.email ?? "").toLowerCase())).map((u) => u.id);
  const banned = (users.data?.users ?? [])
    .filter((u) => {
      const until = (u as { banned_until?: string | null }).banned_until;
      return until ? Date.parse(until) > now : false;
    })
    .map((u) => u.id);
  return NextResponse.json({ ok: true, banned, developers, emails: emails.data ?? [], log: log.data ?? [] });
}

type Body = { action?: string; userId?: string; pattern?: string; confirm?: string; blockEmail?: boolean };

export async function POST(req: Request) {
  const g = await gate(req);
  if ("error" in g) return g.error;
  const { sb, me } = g;
  const body = ((await req.json().catch(() => null)) ?? {}) as Body;
  const devs = await developerEmails(sb);
  const log = (row: Record<string, unknown>) => sb.from("admin_actions").insert({ ...row, done_by_email: me.user.email ?? null });

  if (body.action === "delete" || body.action === "ban" || body.action === "unban") {
    const id = String(body.userId ?? "");
    const { data, error } = await sb.auth.admin.getUserById(id);
    const target = data?.user;
    if (error || !target) return NextResponse.json({ ok: false, error: "no such account" }, { status: 404 });
    if (devs.has((target.email ?? "").toLowerCase()) || target.id === me.user.id) {
      return NextResponse.json({ ok: false, error: "developer account" }, { status: 403 });
    }
    const name = await shownName(sb, target);
    if (body.action === "delete") {
      if (body.confirm !== "DELETE") return NextResponse.json({ ok: false, error: "not confirmed" }, { status: 400 });
      // Blocking the email first means the same Google or ArjenHub account can't come back.
      const email = (target.email ?? "").toLowerCase();
      if (body.blockEmail && email) {
        const { error: blockErr } = await sb.from("banned_emails").upsert({ pattern: email, added_by: me.user.email ?? null }, { onConflict: "pattern" });
        if (blockErr) return NextResponse.json({ ok: false, error: "could not change" }, { status: 500 });
        await log({ action: "email_ban", target_name: name, target_pattern: "their email" });
      }
      await sb.rpc("end_sessions", { p_user: id });
      if (!(await deleteAccount(sb, id))) return NextResponse.json({ ok: false, error: "could not delete" }, { status: 500 });
    } else {
      const { error: upErr } = await sb.auth.admin.updateUserById(id, { ban_duration: body.action === "ban" ? FOREVER : "none" });
      if (upErr) return NextResponse.json({ ok: false, error: "could not change" }, { status: 500 });
    }
    await log({ action: body.action, target_id: id, target_name: name });
    if (body.action === "ban") await sb.rpc("end_sessions", { p_user: id });
    // Unban too, so a banned page that is still open closes at once.
    await tellPagesToRecheck();
    return NextResponse.json({ ok: true });
  }

  if (body.action === "email_ban" || body.action === "email_unban") {
    const pattern = cleanPattern(String(body.pattern ?? ""));
    if (!pattern) return NextResponse.json({ ok: false, error: "bad pattern" }, { status: 400 });
    if (body.action === "email_unban") {
      const { error } = await sb.from("banned_emails").delete().eq("pattern", pattern);
      if (error) return NextResponse.json({ ok: false, error: "could not change" }, { status: 500 });
      await log({ action: "email_unban", target_pattern: pattern });
      await tellPagesToRecheck();
      return NextResponse.json({ ok: true });
    }
    if ([...devs].some((d) => patternMatches(pattern, d))) return NextResponse.json({ ok: false, error: "covers developer" }, { status: 403 });
    const { error } = await sb.from("banned_emails").upsert({ pattern, added_by: me.user.email ?? null }, { onConflict: "pattern" });
    if (error) return NextResponse.json({ ok: false, error: "could not change" }, { status: 500 });
    // Accounts that already use a blocked email are banned too.
    const { data } = await sb.auth.admin.listUsers({ perPage: 1000 });
    let banned = 0;
    for (const u of data?.users ?? []) {
      if (!patternMatches(pattern, u.email) || devs.has((u.email ?? "").toLowerCase())) continue;
      const { error: upErr } = await sb.auth.admin.updateUserById(u.id, { ban_duration: FOREVER });
      if (!upErr) {
        banned += 1;
        await sb.rpc("end_sessions", { p_user: u.id });
        await log({ action: "ban", target_id: u.id, target_name: await shownName(sb, u) });
      }
    }
    await log({ action: "email_ban", target_pattern: pattern });
    await tellPagesToRecheck();
    return NextResponse.json({ ok: true, banned });
  }

  return NextResponse.json({ ok: false, error: "unknown action" }, { status: 400 });
}
