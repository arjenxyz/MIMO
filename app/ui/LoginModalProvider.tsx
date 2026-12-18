"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useLearner } from "@/lib/store/LearnerProvider";
import { LoginModal } from "./LoginModal";
import { SignInStatus, type SignInState, type SignInVia } from "./SignInStatus";

type SignInReport = {
  checking: (via: SignInVia, next: string) => void;
  done: (email?: string | null) => void;
  failed: (via: SignInVia, next: string, message?: string | null) => void;
};
type LoginModalContextValue = { openLogin: (next?: string) => void; signIn: SignInReport };
const LoginModalContext = createContext<LoginModalContextValue | null>(null);

/** Google returns through /auth/callback, which adds this to the page it sends you back to. */
const SIGNED_IN_PARAM = "signed_in";
const CHECK_LIMIT_MS = 20_000;
/** "Signing you in" shows only when the check really takes a while. */
const SHOW_CHECKING_AFTER_MS = 900;

function safeNext(value: string | undefined) {
  return value?.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export function LoginModalProvider({ children }: { children: React.ReactNode }) {
  const { authKnown, user } = useLearner();
  const [next, setNext] = useState<string | null>(null);
  const [status, setStatus] = useState<SignInState | null>(null);
  const openLogin = useCallback((returnTo = "/") => setNext(safeNext(returnTo)), []);
  const close = useCallback(() => setNext(null), []);
  const closeStatus = useCallback(() => setStatus(null), []);

  const signIn = useMemo<SignInReport>(
    () => ({
      checking: (via, to) => {
        setNext(null);
        setStatus({ phase: "checking", via, next: safeNext(to) });
      },
      done: (email) => setStatus((s) => (s ? { ...s, phase: "done", email: email ?? s.email } : s)),
      failed: (via, to, message) => {
        setNext(null);
        setStatus({ phase: "failed", via, next: safeNext(to), message });
      },
    }),
    [],
  );

  // Back from Google: say so at once, then confirm when the account is known.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(SIGNED_IN_PARAM)) return;
    url.searchParams.delete(SIGNED_IN_PARAM);
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    signIn.checking("google", url.pathname + url.search);
  }, [signIn]);

  const waitingForGoogle = status?.phase === "checking" && status.via === "google";
  useEffect(() => {
    if (!waitingForGoogle || !authKnown) return;
    if (user) signIn.done(user.email);
    else setStatus((s) => (s ? { ...s, phase: "failed", message: "Google sent you back, but MIMO couldn't open your account." } : s));
  }, [waitingForGoogle, authKnown, user, signIn]);

  // Once an account is open, the sign-in window has nothing left to do.
  useEffect(() => {
    if (user) setNext(null);
  }, [user]);

  // Never leave someone looking at "Signing you in" for good.
  useEffect(() => {
    if (status?.phase !== "checking") return;
    const t = window.setTimeout(
      () =>
        setStatus((s) =>
          s?.phase === "checking" ? { ...s, phase: "failed", message: "This took too long. Check your connection and try again." } : s,
        ),
      CHECK_LIMIT_MS,
    );
    return () => window.clearTimeout(t);
  }, [status?.phase]);

  // A quick check shows nothing at all; a slow one shows the waiting window.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (status?.phase !== "checking") return;
    const t = window.setTimeout(() => setSlow(true), SHOW_CHECKING_AFTER_MS);
    return () => window.clearTimeout(t);
  }, [status?.phase]);

  const retry = useCallback(() => {
    const to = status?.next ?? "/";
    setStatus(null);
    setNext(to);
  }, [status?.next]);

  return (
    <LoginModalContext.Provider value={{ openLogin, signIn }}>
      {children}
      {next !== null && <LoginModal next={next} onClose={close} />}
      {/* A quick check goes straight to "You're signed in"; a slow one shows the waiting window first. */}
      {status && (status.phase !== "checking" || slow) && <SignInStatus state={status} onClose={closeStatus} onRetry={retry} />}
    </LoginModalContext.Provider>
  );
}

export function useLoginModal() {
  const value = useContext(LoginModalContext);
  if (!value) throw new Error("useLoginModal must be used inside LoginModalProvider.");
  return value;
}
