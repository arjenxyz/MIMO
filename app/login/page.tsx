"use client";

import Link from "next/link";
import Script from "next/script";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import * as remote from "@/lib/store/remote";
import { Mark } from "../ui/Mark";

const ARJENHUB_SSO_URL = (process.env.NEXT_PUBLIC_ARJENHUB_SSO_URL ?? "").replace(/\/+$/, "");
const ARJENHUB_CLIENT_ID = process.env.NEXT_PUBLIC_ARJENHUB_CLIENT_ID?.trim() ?? "";
const NEXT_KEY = "mimo.auth.next";

type ArjenHubSession = {
  accessToken?: string;
  user?: { email?: string };
};

type ArjenHubSdk = {
  signIn(options: { clientId: string; redirectUri: string; scopes: string[] }): Promise<unknown>;
  handleCallback(): Promise<ArjenHubSession | null>;
};

declare global {
  interface Window {
    ArjenHubAuth?: ArjenHubSdk;
  }
}

function safeNext(value: string | null | undefined) {
  return value?.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export default function LoginPage() {
  return (
    <Suspense>
      <Login />
    </Suspense>
  );
}

function Login() {
  const params = useSearchParams();
  const router = useRouter();
  const next = safeNext(params.get("next"));
  const hasArjenHubResponse = params.has("code") || params.has("error");
  const [err, setErr] = useState<string | null>(params.has("error") ? "Sign-in failed. Please try again." : null);
  const [busy, setBusy] = useState<"google" | "arjenhub" | null>(null);
  const [arjenHubSdkReady, setArjenHubSdkReady] = useState(false);
  const callbackStarted = useRef(false);

  async function google() {
    setErr(null);
    setBusy("google");
    const sb = remote.supabase();
    if (!sb) {
      setErr("Sign-in is not ready yet.");
      setBusy(null);
      return;
    }
    try {
      const { error } = await sb.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
        },
      });
      if (error) throw error;
    } catch {
      setErr("Google sign-in failed. Please try again.");
      setBusy(null);
    }
  }

  async function arjenHub() {
    setErr(null);
    if (!ARJENHUB_SSO_URL || !ARJENHUB_CLIENT_ID) {
      setErr("ArjenHub sign-in is not ready yet.");
      return;
    }
    if (!window.ArjenHubAuth) {
      setErr("ArjenHub could not open. Please try again.");
      return;
    }

    setBusy("arjenhub");
    sessionStorage.setItem(NEXT_KEY, next);
    // The hosted gate prefers location.search over its injected OAuth query.
    // Clear the login page's ?next= value first; the return path is already saved above.
    window.history.replaceState({}, "", window.location.pathname);
    try {
      await window.ArjenHubAuth.signIn({
        clientId: ARJENHUB_CLIENT_ID,
        redirectUri: `${window.location.origin}/login`,
        scopes: ["profile.name", "profile.email"],
      });
    } catch {
      sessionStorage.removeItem(NEXT_KEY);
      setErr("ArjenHub sign-in failed. Please try again.");
      setBusy(null);
    }
  }

  const finishArjenHubSignIn = useCallback(async () => {
    if (!hasArjenHubResponse || !arjenHubSdkReady || callbackStarted.current) return;
    callbackStarted.current = true;
    setBusy("arjenhub");
    setErr(null);

    try {
      const session = await window.ArjenHubAuth?.handleCallback();
      if (!session?.accessToken) {
        throw new Error("ArjenHub session not found.");
      }
      if (!remote.hasBackend) {
        throw new Error("MIMO sign-in is not ready yet.");
      }

      const response = await fetch("/api/auth/arjenhub", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessToken: session.accessToken }),
        cache: "no-store",
      });
      const result = (await response.json()) as {
        tokenHash?: string;
      };
      if (!response.ok || !result.tokenHash) {
        throw new Error("ArjenHub sign-in failed.");
      }

      const { error } = await remote.supabase()!.auth.verifyOtp({
        token_hash: result.tokenHash,
        type: "magiclink",
      });
      if (error) throw error;

      const returnTo = safeNext(sessionStorage.getItem(NEXT_KEY) ?? next);
      sessionStorage.removeItem(NEXT_KEY);
      router.replace(returnTo);
      router.refresh();
    } catch {
      sessionStorage.removeItem(NEXT_KEY);
      setErr("Sign-in failed. Please try again.");
      setBusy(null);
    }
  }, [arjenHubSdkReady, hasArjenHubResponse, next, router]);

  useEffect(() => {
    void finishArjenHubSignIn();
  }, [finishArjenHubSignIn]);

  return (
    <>
      {ARJENHUB_SSO_URL && (
        <Script
          src={`${ARJENHUB_SSO_URL}/arjenhub-auth.js`}
          data-sso-base={ARJENHUB_SSO_URL}
          data-client-id={ARJENHUB_CLIENT_ID}
          strategy="afterInteractive"
          onReady={() => setArjenHubSdkReady(true)}
          onError={() => setErr("ArjenHub could not open. Please try again.")}
        />
      )}
      <section lang="en" className="pop mx-auto max-w-[540px] overflow-hidden rounded-3xl border border-line bg-paper shadow-xl shadow-ink/5">
        <div className="relative isolate overflow-hidden bg-gradient-to-br from-co to-coink px-6 py-7 text-white dark:text-paper sm:px-8 sm:py-8">
          <div aria-hidden="true" className="pointer-events-none absolute -right-14 -top-20 h-52 w-52 rounded-full border-[30px] border-white/10" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 right-20 h-36 w-36 rounded-full bg-hl/15" />
          <div className="relative">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white shadow-sm">
                  <Mark size={38} className="rounded-xl" />
                </span>
                <span className="font-serif text-2xl font-bold tracking-tight">mimo</span>
              </div>
              <span className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide">
                Oxford 3000
              </span>
            </div>
            <h1 className="mt-7 font-serif text-[32px] font-bold leading-tight tracking-tight sm:text-[36px]">
              Keep your progress
            </h1>
            <p className="mt-2 max-w-[360px] text-[15px] leading-relaxed opacity-90">
              Sign in to save your words on all your devices.
            </p>
          </div>
        </div>

        <div className="space-y-5 px-5 py-6 sm:px-8 sm:py-7">
          <button
            type="button"
            className="btn btn-ghost min-h-[54px] w-full hover:border-co hover:bg-soft"
            onClick={() => void google()}
            disabled={busy !== null}
          >
            <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6C12.3 13.6 17.7 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.2 5.6c4.2-3.9 7.1-9.6 7.1-17.1z" />
              <path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.8-6z" />
              <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.2-5.6c-2 1.4-4.7 2.3-8.7 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6C6.6 42.6 14.6 48 24 48z" />
            </svg>
            {busy === "google" ? "Google is opening…" : "Continue with Google"}
          </button>

          <div className="flex items-center gap-3 text-[13px] text-mute">
            <span aria-hidden="true" className="h-px flex-1 bg-current opacity-20" />
            <span>or</span>
            <span aria-hidden="true" className="h-px flex-1 bg-current opacity-20" />
          </div>

          <div className="space-y-2">
            <button
              type="button"
              className="btn btn-ghost min-h-[54px] w-full hover:border-co hover:bg-soft"
              onClick={() => void arjenHub()}
              disabled={busy !== null}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/arjenhub-mark.png"
                width={32}
                height={32}
                alt=""
                aria-hidden="true"
                className="h-8 w-8 shrink-0 rounded-lg object-cover"
              />
              {busy === "arjenhub" ? "Opening ArjenHub…" : "Continue with ArjenHub"}
            </button>
            <p className="text-center text-[13px] text-mute">For developers only</p>
          </div>

          {err && <p className="rounded-xl border border-bad/20 bg-badbg px-4 py-3 text-[14px] text-bad" role="alert">{err}</p>}

          <div className="space-y-2 border-t border-line pt-4 text-center">
            <p className="text-[13px] text-mute">You can study without an account.</p>
            <Link href={next} className="tap inline-flex min-h-[40px] items-center justify-center px-3 text-[14px] font-semibold text-co hover:underline">
              Back to MIMO
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
