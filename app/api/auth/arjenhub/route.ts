import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

/**
 * Checks the ArjenHub OAuth token with the SSO server, then issues a one-use
 * MIMO Supabase magic-link token for the verified identity. The service key
 * never leaves this route.
 */
export async function POST(request: NextRequest) {
  const ssoUrl = (
    process.env.ARJENHUB_SSO_URL ?? process.env.NEXT_PUBLIC_ARJENHUB_SSO_URL ?? ""
  ).trim().replace(/\/+$/, "");
  if (!ssoUrl) return json({ error: "ArjenHub sign-in is not ready." }, 503);

  let accessToken: unknown;
  try {
    ({ accessToken } = await request.json());
  } catch {
    return json({ error: "This sign-in request is not valid." }, 400);
  }
  if (typeof accessToken !== "string" || accessToken.length < 16 || accessToken.length > 4096) {
    return json({ error: "This ArjenHub token is not valid." }, 400);
  }

  let identity: { sub?: unknown; email?: unknown; email_verified?: unknown };
  try {
    const response = await fetch(`${ssoUrl}/userinfo`, {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return json({ error: "Your ArjenHub sign-in has ended. Please sign in again." }, 401);
    identity = await response.json();
  } catch {
    return json({ error: "We cannot check your ArjenHub account now." }, 502);
  }

  const email = typeof identity.email === "string" ? identity.email.trim().toLowerCase() : "";
  if (
    typeof identity.sub !== "string" ||
    !email ||
    identity.email_verified !== true ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return json({ error: "Your ArjenHub email is not verified." }, 403);
  }

  try {
    const admin = createAdminClient();
    // A blocked email gets a clear answer and no account.
    const { data: blocked } = await admin.from("banned_emails").select("pattern");
    if ((blocked ?? []).some((b: { pattern: string }) => (b.pattern.startsWith("@") ? email.endsWith(b.pattern) : email === b.pattern))) {
      return json({ error: "Your account is banned from MIMO.", reason: "banned" }, 403);
    }
    const { error: createError } = await admin.auth.admin.createUser({
      email,
      email_confirm: true,
    });
    if (createError && !["email_exists", "user_already_exists"].includes(createError.code ?? "")) {
      return json({ error: "We could not set up your MIMO account." }, 500);
    }

    const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    const tokenHash = data?.properties?.hashed_token;
    const until = (data?.user as { banned_until?: string | null } | undefined)?.banned_until;
    if (until && Date.parse(until) > Date.now()) return json({ error: "Your account is banned from MIMO.", reason: "banned" }, 403);
    if (error || !tokenHash) return json({ error: "We could not finish your sign-in." }, 500);

    return json({ tokenHash });
  } catch {
    return json({ error: "ArjenHub sign-in is not ready on this server." }, 503);
  }
}
