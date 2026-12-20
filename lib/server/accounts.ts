import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";

/** The signed-in person behind a request, read from their own token. */
export async function whoIs(sb: SupabaseClient, req: Request): Promise<{ user: User; token: string } | null> {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;
  const { data, error } = await sb.auth.getUser(token);
  return error || !data?.user ? null : { user: data.user, token };
}

/** Asks the database itself whether this token is a developer's, with the same rule every page uses. */
export async function isDeveloper(token: string): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anon) return false;
  const asUser = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await asUser.rpc("is_developer");
  return !error && data === true;
}

export async function developerEmails(sb: SupabaseClient): Promise<Set<string>> {
  const { data } = await sb.from("developers").select("email");
  return new Set((data ?? []).map((r: { email: string }) => r.email.toLowerCase()));
}

/** The name a chat app would show for an account. Never the email. */
export async function shownName(sb: SupabaseClient, user: User): Promise<string> {
  const { data } = await sb.from("learners").select("display_name").eq("id", user.id).maybeSingle();
  const own = (data as { display_name?: string } | null)?.display_name?.trim();
  const meta = user.user_metadata as Record<string, unknown> | undefined;
  const google = typeof meta?.full_name === "string" ? meta.full_name : typeof meta?.name === "string" ? meta.name : "";
  return (own || google.trim().split(/\s+/)[0] || "Member").slice(0, 40);
}

/**
 * Removes an account and everything tied to it. Learning data (cards, answers, packs,
 * settings, irregular verbs) goes with the account; reports are removed first because
 * they would otherwise stay without an owner.
 */
export async function deleteAccount(sb: SupabaseClient, userId: string): Promise<boolean> {
  const { error: fbErr } = await sb.from("feedback").delete().eq("user_id", userId);
  if (fbErr) return false;
  const { error } = await sb.auth.admin.deleteUser(userId);
  return !error;
}

export const admin = createAdminClient;

/** Matches the database's own rule: an exact email, or a whole domain written as @domain. */
export function patternMatches(pattern: string, email: string | null | undefined): boolean {
  const e = (email ?? "").toLowerCase();
  return pattern.startsWith("@") ? e.endsWith(pattern) : e === pattern;
}

/** Cleans what the developer typed into the form the database accepts, or null. */
export function cleanPattern(raw: string): string | null {
  const p = raw.trim().toLowerCase();
  return /^(@|[^@\s]+@)[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(p) ? p : null;
}
