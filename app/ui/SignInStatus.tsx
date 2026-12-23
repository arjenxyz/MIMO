"use client";

import { useEffect, useRef } from "react";
import { PondScene } from "./pond/PondScene";

export type SignInVia = "google" | "arjenhub";
export type SignInState = {
  phase: "checking" | "done" | "failed";
  via: SignInVia;
  next: string;
  email?: string | null;
  message?: string | null;
};

/** How long "You're signed in" stays before it closes by itself. */
const DONE_MS = 2400;

const NAME: Record<SignInVia, string> = { google: "Google", arjenhub: "ArjenHub" };

/** The window that follows a sign-in: checking, signed in, or not signed in with a way to try again. */
export function SignInStatus({ state, onClose, onRetry }: { state: SignInState; onClose: () => void; onRetry: () => void }) {
  const action = useRef<HTMLButtonElement>(null);
  const { phase, via } = state;

  useEffect(() => {
    if (phase !== "checking") action.current?.focus({ preventScroll: true });
    if (phase === "checking") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, onClose]);

  // A success needs no answer; it steps aside on its own after a moment.
  useEffect(() => {
    if (phase !== "done") return;
    const t = window.setTimeout(onClose, DONE_MS);
    return () => window.clearTimeout(t);
  }, [phase, onClose]);

  return (
    <div lang="en" className="fixed inset-0 z-[120] grid place-items-center p-4" role="presentation">
      <div
        className="gate-backdrop absolute inset-0 bg-[#0f2371]/55 backdrop-blur-[3px]"
        onMouseDown={phase === "checking" ? undefined : onClose}
        aria-hidden="true"
      />
      <div
        role={phase === "failed" ? "alertdialog" : "dialog"}
        aria-modal="true"
        aria-labelledby="signin-status-title"
        aria-describedby="signin-status-text"
        aria-busy={phase === "checking"}
        className="gate-card relative w-full max-w-[380px] overflow-hidden rounded-[28px] bg-paper shadow-[0_30px_80px_-20px_rgb(15_18_32/0.45)]"
      >
        <PondScene h={150} act={phase === "checking" ? "walk" : phase === "done" ? "hop" : "stand"} friends={phase === "done"} />

        <div key={phase} className="stagger relative flex flex-col items-start px-6 pb-6 pt-3">
          <p className="label">{NAME[via]} sign-in</p>
          <h2 id="signin-status-title" className="headword mt-1 text-[26px] leading-tight">
            {phase === "checking" ? "Signing you in" : phase === "done" ? "You're signed in" : "Sign-in didn't go through"}
          </h2>

          <p id="signin-status-text" className="mt-2 text-[15px] leading-relaxed text-mute" aria-live="polite">
            {phase === "checking" && <>Checking your {NAME[via]} account with MIMO…</>}
            {phase === "done" && (
              <>
                {state.email ? (
                  <>
                    You&apos;re in as <span className="font-semibold text-ink">{state.email}</span>.{" "}
                  </>
                ) : null}
                Your words now save to your account.
              </>
            )}
            {phase === "failed" && (state.message || `${NAME[via]} didn't confirm the sign-in. Nothing was changed.`)}
          </p>

          {phase === "checking" && (
            <p className="mt-4 flex items-center gap-1.5" aria-hidden="true">
              <span className="pulse-dot h-2 w-2 rounded-full bg-co" />
              <span className="pulse-dot h-2 w-2 rounded-full bg-co [animation-delay:200ms]" />
              <span className="pulse-dot h-2 w-2 rounded-full bg-co [animation-delay:400ms]" />
            </p>
          )}

          {/* No button: the window closes by itself, and this line shows how soon. */}
          {phase === "done" && (
            <span className="mt-5 block h-1 w-full overflow-hidden rounded-full bg-soft" aria-hidden="true">
              <span className="signin-left block h-full w-full origin-left rounded-full bg-ok" style={{ animationDuration: `${DONE_MS}ms` }} />
            </span>
          )}

          {phase === "failed" && (
            <div className="mt-6 flex w-full flex-col gap-2">
              <button ref={action} type="button" onClick={onRetry} className="press btn btn-primary min-h-[50px] w-full">
                Try again
              </button>
              <button type="button" onClick={onClose} className="tap min-h-[44px] text-[15px] font-semibold text-co hover:underline">
                Not now
              </button>
            </div>
          )}

          <p className="mt-4 self-end text-[15px] first-letter:uppercase leading-none text-co" aria-hidden="true">
            {phase === "checking" ? "one moment…" : phase === "done" ? "welcome back!" : "no harm done"}
          </p>
        </div>
      </div>
    </div>
  );
}
