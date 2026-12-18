import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") ?? "/";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/";
  const failed = (message: string) =>
    NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(message)}&via=google&next=${encodeURIComponent(next)}`);

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    // The page you return to shows "You're signed in" when it sees this flag.
    if (!error) return NextResponse.redirect(`${origin}${next}${next.includes("?") ? "&" : "?"}signed_in=1`);
    return failed(error.message);
  }
  return failed(searchParams.get("error_description") ?? "Sign-in couldn't be completed.");
}
