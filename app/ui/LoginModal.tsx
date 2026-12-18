"use client";

import Script from "next/script";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import * as remote from "@/lib/store/remote";
import { Mark } from "./Mark";
import { useLoginModal } from "./LoginModalProvider";

const ARJENHUB_SSO_URL = (process.env.NEXT_PUBLIC_ARJENHUB_SSO_URL ?? "").replace(/\/+$/, "");
const ARJENHUB_CLIENT_ID = process.env.NEXT_PUBLIC_ARJENHUB_CLIENT_ID?.trim() ?? "";
const NEXT_KEY = "mimo.auth.next";
const arjenHubConfigured = Boolean(ARJENHUB_SSO_URL && ARJENHUB_CLIENT_ID);

type ArjenHubSession = { accessToken?: string };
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

export function LoginContent({ next, onClose }: { next: string; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"google" | "arjenhub" | null>(null);
  const [sdkReady, setSdkReady] = useState(false);

  const google = useCallback(async () => {
    setError(null);
    setBusy("google");
    const client = remote.supabase();
    if (!client) {
      setError("Sign-in is not ready yet.");
      setBusy(null);
      return;
    }
    try {
      const { error: authError } = await client.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
        },
      });
      if (authError) throw authError;
    } catch {
      setError("Google sign-in failed. Please try again.");
      setBusy(null);
    }
  }, [next]);

  const arjenHub = useCallback(async () => {
    setError(null);
    if (!ARJENHUB_SSO_URL || !ARJENHUB_CLIENT_ID) {
      setError("ArjenHub sign-in is not ready yet.");
      return;
    }
    const auth = window.ArjenHubAuth;
    if (!auth) {
      setError("ArjenHub could not open. Please try again.");
      return;
    }

    setBusy("arjenhub");
    sessionStorage.setItem(NEXT_KEY, next);
    // The hosted gate prefers location.search. Save the return path above, then clear this page's query.
    window.history.replaceState({}, "", window.location.pathname);
    try {
      await auth.signIn({
        clientId: ARJENHUB_CLIENT_ID,
        redirectUri: `${window.location.origin}/login`,
        scopes: ["profile.name", "profile.email"],
      });
    } catch {
      sessionStorage.removeItem(NEXT_KEY);
      setError("ArjenHub sign-in failed. Please try again.");
      setBusy(null);
    }
  }, [next]);

  return (
    <>
      {ARJENHUB_SSO_URL && (
        <Script
          src={`${ARJENHUB_SSO_URL}/arjenhub-auth.js`}
          data-sso-base={ARJENHUB_SSO_URL}
          data-client-id={ARJENHUB_CLIENT_ID}
          strategy="afterInteractive"
          onReady={() => setSdkReady(true)}
          onError={() => {
            setSdkReady(true);
            setError("ArjenHub could not load. Check your connection and try again.");
          }}
        />
      )}

      <div lang="en" className="relative text-center">
        <div className="stagger relative flex flex-col items-center">
          <div className="relative grid h-[104px] w-[104px] place-items-center" aria-hidden="true">
            <span className="ripple absolute inset-1 rounded-full border-2 border-co/30" />
            <span className="ripple ripple-2 absolute inset-1 rounded-full border-2 border-co/20" />
            <span className="float-up relative">
              <Mark size={64} className="hop rounded-[16px] shadow-[0_14px_30px_-10px_rgb(43_68_214/0.55)]" />
            </span>
          </div>

          <h1 id="login-title" className="headword mt-3 text-[30px] leading-tight">
            Keep your progress
          </h1>
          <p id="login-description" className="mt-2 max-w-[330px] text-[15px] leading-relaxed text-mute">
            Sign in to save your words on all your devices.
          </p>

          <div className="mt-6 flex w-full flex-col gap-3">
            <button
              type="button"
              onClick={() => void google()}
              disabled={busy !== null}
              className="press btn btn-ghost min-h-[52px] w-full hover:border-co hover:bg-soft"
            >
              <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6C12.3 13.6 17.7 9.5 24 9.5z"
                />
                <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.2 5.6c4.2-3.9 7.1-9.6 7.1-17.1z" />
                <path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.8-6z" />
                <path
                  fill="#34A853"
                  d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.2-5.6c-2 1.4-4.7 2.3-8.7 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6C6.6 42.6 14.6 48 24 48z"
                />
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
                onClick={() => void arjenHub()}
                disabled={busy !== null || (arjenHubConfigured && !sdkReady)}
                className="press btn btn-ghost min-h-[52px] w-full hover:border-co hover:bg-soft"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/arjenhub-mark.png"
                  width={30}
                  height={30}
                  alt=""
                  aria-hidden="true"
                  className="h-[30px] w-[30px] shrink-0 rounded-lg object-cover dark:bg-white dark:p-0.5"
                />
                {busy === "arjenhub" ? "Opening ArjenHub…" : arjenHubConfigured && !sdkReady ? "Loading ArjenHub…" : "Continue with ArjenHub"}
              </button>
              <p className="text-[13px] text-mute">For developers only</p>
            </div>
          </div>

          {error && (
            <p className="mt-4 w-full rounded-xl border border-bad/20 bg-badbg px-4 py-3 text-left text-[14px] text-bad" role="alert">
              {error}
            </p>
          )}
          <p className="mt-5 text-[13px] text-mute">You can study without an account.</p>
          <button
            type="button"
            onClick={onClose}
            className="tap mt-1 inline-flex min-h-[40px] items-center justify-center px-3 text-[14px] font-semibold text-co hover:underline"
          >
            Back to MIMO
          </button>
        </div>
      </div>
    </>
  );
}

/** ArjenHub sends you back to /login?code=…; this finishes the sign-in behind the status window. */
export function ArjenHubReturn({ next }: { next: string }) {
  const router = useRouter();
  const { signIn } = useLoginModal();
  const [sdkReady, setSdkReady] = useState(false);
  const started = useRef(false);
  const returnTo = useRef(next);

  // Show "Signing you in" before ArjenHub's script has even loaded.
  useEffect(() => {
    returnTo.current = safeNext(sessionStorage.getItem(NEXT_KEY) ?? next);
    if (ARJENHUB_SSO_URL) signIn.checking("arjenhub", returnTo.current);
    else {
      signIn.failed("arjenhub", returnTo.current, "ArjenHub sign-in is not ready yet.");
      router.replace(returnTo.current);
    }
  }, [next, signIn, router]);

  const finish = useCallback(async () => {
    if (started.current) return;
    started.current = true;
    const to = returnTo.current;
    sessionStorage.removeItem(NEXT_KEY);
    try {
      const session = await window.ArjenHubAuth?.handleCallback();
      if (!session?.accessToken || !remote.hasBackend) throw new Error("ArjenHub didn't confirm the sign-in.");

      const response = await fetch("/api/auth/arjenhub", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessToken: session.accessToken }),
        cache: "no-store",
      });
      const result = (await response.json().catch(() => ({}))) as { tokenHash?: string; error?: string };
      if (!response.ok || !result.tokenHash) throw new Error(result.error || "MIMO couldn't open your account.");

      const { data, error: authError } = await remote.supabase()!.auth.verifyOtp({ token_hash: result.tokenHash, type: "magiclink" });
      if (authError) throw new Error("MIMO couldn't open your account.");

      signIn.done(data.user?.email);
      router.replace(to);
      router.refresh();
    } catch (e) {
      signIn.failed("arjenhub", to, e instanceof Error ? e.message : null);
      router.replace(to);
    }
  }, [router, signIn]);

  useEffect(() => {
    if (sdkReady) void finish();
  }, [sdkReady, finish]);

  if (!ARJENHUB_SSO_URL) return null;
  return (
    <>
      <link rel="preconnect" href={ARJENHUB_SSO_URL} />
      <Script
        src={`${ARJENHUB_SSO_URL}/arjenhub-auth.js`}
        data-sso-base={ARJENHUB_SSO_URL}
        data-client-id={ARJENHUB_CLIENT_ID}
        strategy="afterInteractive"
        onReady={() => setSdkReady(true)}
        onError={() => {
          started.current = true;
          signIn.failed("arjenhub", returnTo.current, "ArjenHub could not load. Check your connection and try again.");
          router.replace(returnTo.current);
        }}
      />
    </>
  );
}

export function LoginModal({ next, onClose }: { next: string; onClose: () => void }) {
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current?.focus({ preventScroll: true });

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !dialog.current) return;
      const items = [...dialog.current.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[110] grid place-items-center p-4" role="presentation">
      <div className="gate-backdrop absolute inset-0 bg-paper/75 backdrop-blur-md dark:bg-[#05070f]/80" onMouseDown={onClose} aria-hidden="true" />
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-title"
        aria-describedby="login-description"
        tabIndex={-1}
        className="gate-card relative max-h-[calc(100dvh-2rem)] w-full max-w-[420px] overflow-y-auto overflow-x-hidden overscroll-contain rounded-[28px] border border-line bg-paper p-6 pt-8 shadow-[0_30px_80px_-20px_rgb(15_18_32/0.45)] outline-none sm:p-7"
      >
        <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-[28px]" aria-hidden="true">
          <span className="drift absolute -left-16 -top-12 h-40 w-40 rounded-full bg-co/15 blur-3xl" />
          <span className="drift-slow absolute -bottom-16 -right-16 h-40 w-40 rounded-full bg-hl/25 blur-3xl" />
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign-in"
          className="tap absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full text-[25px] leading-none text-mute hover:bg-soft hover:text-ink"
        >
          ×
        </button>
        <LoginContent next={next} onClose={onClose} />
      </div>
    </div>
  );
}
