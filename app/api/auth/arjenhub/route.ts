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
  if (!ssoUrl) return json({ error: "ArjenHub giriş adresi yapılandırılmamış." }, 503);

  let accessToken: unknown;
  try {
    ({ accessToken } = await request.json());
  } catch {
    return json({ error: "Geçersiz giriş isteği." }, 400);
  }
  if (typeof accessToken !== "string" || accessToken.length < 16 || accessToken.length > 4096) {
    return json({ error: "Geçersiz ArjenHub erişim belirteci." }, 400);
  }

  let identity: { sub?: unknown; email?: unknown; email_verified?: unknown };
  try {
    const response = await fetch(`${ssoUrl}/userinfo`, {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return json({ error: "ArjenHub oturumu geçersiz veya süresi dolmuş." }, 401);
    identity = await response.json();
  } catch {
    return json({ error: "ArjenHub kimliği şu anda doğrulanamıyor." }, 502);
  }

  const email = typeof identity.email === "string" ? identity.email.trim().toLowerCase() : "";
  if (
    typeof identity.sub !== "string" ||
    !email ||
    identity.email_verified !== true ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return json({ error: "ArjenHub doğrulanmış bir e-posta adresi döndürmedi." }, 403);
  }

  try {
    const admin = createAdminClient();
    const { error: createError } = await admin.auth.admin.createUser({
      email,
      email_confirm: true,
    });
    if (createError && !["email_exists", "user_already_exists"].includes(createError.code ?? "")) {
      return json({ error: "MIMO hesabı hazırlanamadı." }, 500);
    }

    const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    const tokenHash = data?.properties?.hashed_token;
    if (error || !tokenHash) return json({ error: "MIMO oturumu oluşturulamadı." }, 500);

    return json({ tokenHash });
  } catch {
    return json({ error: "ArjenHub girişi sunucuda yapılandırılmamış." }, 503);
  }
}
