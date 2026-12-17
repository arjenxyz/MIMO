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

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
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
  const [err, setErr] = useState<string | null>(params.get("error"));
  const [busy, setBusy] = useState<"google" | "arjenhub" | null>(null);
  const [arjenHubSdkReady, setArjenHubSdkReady] = useState(false);
  const callbackStarted = useRef(false);

  async function google() {
    setErr(null);
    setBusy("google");
    const sb = remote.supabase();
    if (!sb) {
      setErr("Bu kurulumda giriş kapalı.");
      setBusy(null);
      return;
    }
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    if (error) {
      setErr(error.message);
      setBusy(null);
    }
  }

  async function arjenHub() {
    setErr(null);
    if (!ARJENHUB_SSO_URL || !ARJENHUB_CLIENT_ID) {
      setErr("ArjenHub girişi şu anda kullanılamıyor.");
      return;
    }
    if (!window.ArjenHubAuth) {
      setErr("ArjenHub giriş bileşeni yüklenemedi. Lütfen tekrar deneyin.");
      return;
    }

    setBusy("arjenhub");
    sessionStorage.setItem(NEXT_KEY, next);
    try {
      await window.ArjenHubAuth.signIn({
        clientId: ARJENHUB_CLIENT_ID,
        redirectUri: `${window.location.origin}/login`,
        scopes: ["profile.name", "profile.email"],
      });
    } catch (error) {
      sessionStorage.removeItem(NEXT_KEY);
      setErr(errorMessage(error, "ArjenHub girişi başlatılamadı."));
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
        throw new Error("ArjenHub oturumu alınamadı. Lütfen tekrar giriş yapın.");
      }
      if (!remote.hasBackend) {
        throw new Error("ArjenHub girişi için MIMO Supabase yapılandırması gerekiyor.");
      }

      const response = await fetch("/api/auth/arjenhub", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessToken: session.accessToken }),
        cache: "no-store",
      });
      const result = (await response.json()) as {
        tokenHash?: string;
        error?: string;
      };
      if (!response.ok || !result.tokenHash) {
        throw new Error(result.error || "ArjenHub hesabı MIMO’da doğrulanamadı.");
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
    } catch (error) {
      sessionStorage.removeItem(NEXT_KEY);
      setErr(errorMessage(error, "ArjenHub girişi tamamlanamadı."));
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
          onError={() => setErr("ArjenHub giriş bileşeni yüklenemedi.")}
        />
      )}
      <div className="mx-auto flex max-w-[420px] flex-col gap-5 pt-6 pop">
        <Mark size={52} className="hop rounded-[14px]" />
        <h1 className="headword text-[34px] leading-tight">Giriş yap</h1>
        <p className="text-[15px] text-mute">İlerlemen telefonun ve bilgisayarın arasında eşitlenir.</p>
        <button
          type="button"
          className="btn btn-ghost w-full"
          onClick={() => void google()}
          disabled={busy !== null}
        >
          <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6C12.3 13.6 17.7 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.2 5.6c4.2-3.9 7.1-9.6 7.1-17.1z" />
            <path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.8-6z" />
            <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.2-5.6c-2 1.4-4.7 2.3-8.7 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6C6.6 42.6 14.6 48 24 48z" />
          </svg>
          {busy === "google" ? "Google açılıyor…" : "Google ile devam et"}
        </button>
        <div className="flex items-center gap-3 text-[13px] text-mute" aria-hidden="true">
          <span className="h-px flex-1 bg-current opacity-20" />
          veya
          <span className="h-px flex-1 bg-current opacity-20" />
        </div>
        <button
          type="button"
          className="btn btn-ghost w-full"
          onClick={() => void arjenHub()}
          disabled={busy !== null}
        >
          {ARJENHUB_SSO_URL ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`${ARJENHUB_SSO_URL}/arjenhub-mark.png`}
              width={20}
              height={20}
              alt=""
              aria-hidden="true"
              className="rounded-md object-cover"
            />
          ) : (
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-current/10 text-[12px] font-bold" aria-hidden="true">
              A
            </span>
          )}
          {busy === "arjenhub" ? "ArjenHub açılıyor…" : "ArjenHub ile devam et"}
        </button>
        {err && <p className="text-bad" role="alert">{err}</p>}
        <Link href={next} className="tap inline-flex min-h-[44px] items-center justify-center text-[15px] text-mute underline">Vazgeç</Link>
      </div>
    </>
  );
}
