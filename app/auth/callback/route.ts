import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") ?? "/";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/";
  const failed = (message: string) =>
    NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(message)}&via=google&next=${encodeURIComponent(next)}`);
  // A banned account, or a blocked email that tried to make one, gets its own clear message.
  const bannedTo = () => NextResponse.redirect(`${origin}/login?error=banned&reason=banned&via=google&next=${encodeURIComponent(next)}`);
  const isBanned = (code?: string | null, text?: string | null) =>
    code === "user_banned" || /banned/i.test(text ?? "") || /can.t be used on MIMO|database error saving new user/i.test(text ?? "");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    // The page you return to shows "You're signed in" when it sees this flag.
    if (!error) return NextResponse.redirect(`${origin}${next}${next.includes("?") ? "&" : "?"}signed_in=1`);
    if (isBanned(error.code, error.message)) return bannedTo();
    return failed(error.message);
  }
  if (isBanned(searchParams.get("error_code"), searchParams.get("error_description"))) return bannedTo();
  return failed(searchParams.get("error_description") ?? "Sign-in couldn't be completed.");
}
