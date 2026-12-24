"use client";

import Script from "next/script";
import { Marker } from "@/app/ui/Scribble";
import { DevArt } from "@/app/ui/art/Art";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import * as remote from "@/lib/store/remote";

const SSO_URL = (process.env.NEXT_PUBLIC_ARJENHUB_SSO_URL ?? "").replace(/\/+$/, "");
const CLIENT_ID = process.env.NEXT_PUBLIC_ARJENHUB_CLIENT_ID?.trim() ?? "";
const MAINTENANCE_ENTRY = "mimo.dev.fromMaintenance";
const RETURN_TO = "mimo.dev.returnTo";
/** The page that asked for the developer sign-in, opened once it is done. */
const OPEN_AFTER = "mimo.dev.openAfter";

type ArjenHubSdk = {
  signIn(options: { clientId: string; redirectUri: string; scopes: string[] }): Promise<unknown>;
  handleCallback(): Promise<{ accessToken?: string } | null>;
};

function sdk() {
  return (window as Window & { ArjenHubAuth?: ArjenHubSdk }).ArjenHubAuth;
}

export function ArjenHubDeveloperSignIn() {
  const router = useRouter();
  const [sdkReady, setSdkReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  const start = useCallback(async () => {
    setError(null);
    if (!SSO_URL || !CLIENT_ID) {
      setError("ArjenHub sign-in is not ready yet.");
      return;
    }
    const auth = sdk();
    if (!auth) {
      setError("ArjenHub could not open. Please try again.");
      return;
    }

    setBusy(true);
    if (new URLSearchParams(window.location.search).get("arjenhub") === "1" && !sessionStorage.getItem(RETURN_TO)) {
      sessionStorage.setItem(MAINTENANCE_ENTRY, "1");
    }
    // Keep the authorize query from being replaced by this page's start flag.
    window.history.replaceState({}, "", window.location.pathname);
    try {
      await auth.signIn({
        clientId: CLIENT_ID,
        redirectUri: `${window.location.origin}/dev/`,
        scopes: ["profile.name", "profile.email", "profile.avatar"],
      });
    } catch {
      setError("ArjenHub sign-in failed. Please try again.");
      setBusy(false);
    }
  }, []);

  const finish = useCallback(async () => {
    setError(null);
    setBusy(true);
    try {
      const session = await sdk()?.handleCallback();
      if (!session?.accessToken || !remote.hasBackend) throw new Error("Sign-in failed.");

      const response = await fetch("/api/auth/arjenhub", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessToken: session.accessToken }),
        cache: "no-store",
      });
      const result = (await response.json()) as { tokenHash?: string };
      if (!response.ok || !result.tokenHash) throw new Error("Sign-in failed.");

      const { error: authError } = await remote.supabase()!.auth.verifyOtp({
        token_hash: result.tokenHash,
        type: "magiclink",
      });
      if (authError) throw authError;

      sessionStorage.removeItem(RETURN_TO);
      sessionStorage.removeItem(MAINTENANCE_ENTRY);
      const after = sessionStorage.getItem(OPEN_AFTER);
      sessionStorage.removeItem(OPEN_AFTER);
      if (after?.startsWith("/announcements?")) return window.location.assign(after);
      router.replace("/dev");
      router.refresh();
    } catch {
      setError("Sign-in failed. Please try again.");
      setBusy(false);
    }
  }, [router]);

  const backToMimo = useCallback(() => {
    const storedPath = sessionStorage.getItem(RETURN_TO);
    const fromMaintenance = sessionStorage.getItem(MAINTENANCE_ENTRY) === "1";
    const returnTo = storedPath?.startsWith("/") && !storedPath.startsWith("//")
      ? storedPath
      : fromMaintenance ? "/?bakim-onizleme" : "/";
    sessionStorage.removeItem(RETURN_TO);
    sessionStorage.removeItem(OPEN_AFTER);
    sessionStorage.removeItem(MAINTENANCE_ENTRY);
    router.replace(returnTo);
  }, [router]);

  useEffect(() => {
    if (!sdkReady || started.current) return;
    const params = new URLSearchParams(window.location.search);
    const hasCallback = params.has("code") || params.has("error");
    const shouldStart = params.get("arjenhub") === "1";
    if (!hasCallback && !shouldStart) return;

    started.current = true;
    if (params.has("error")) backToMimo();
    else if (hasCallback) void finish();
    else void start();
  }, [backToMimo, finish, sdkReady, start]);

  return (
    <>
      {SSO_URL && (
        <Script
          src={`${SSO_URL}/arjenhub-auth.js`}
          data-sso-base={SSO_URL}
          data-client-id={CLIENT_ID}
          strategy="afterInteractive"
          onReady={() => setSdkReady(true)}
          onError={() => setError("ArjenHub could not open. Please try again.")}
        />
      )}
      <div className="flex max-w-[440px] flex-col items-center gap-3 text-center pop">
        <DevArt className="w-full max-w-[280px]" />
        <p className="label">For developers</p>
        <h1 className="headword text-[32px] leading-tight">
          Developer <Marker delay={400}>sign-in</Marker>
        </h1>
        <p className="max-w-[340px] text-[16px] leading-relaxed text-mute">This page is only for the people who build MIMO. Sign in with ArjenHub to open it.</p>
        <button type="button" onClick={() => void start()} disabled={busy} className="btn btn-primary mt-2 w-full max-w-[340px]">
          {busy ? "Opening ArjenHub…" : "Continue with ArjenHub"}
        </button>
        {error && <p className="text-bad" role="alert">{error}</p>}
        <button type="button" onClick={backToMimo} className="tap inline-flex min-h-[44px] items-center text-[15px] text-mute underline">
          Back to MIMO
        </button>
      </div>
    </>
  );
}
