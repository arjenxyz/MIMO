"use client";

import { useEffect, useRef } from "react";
import { Mark } from "./Mark";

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
        className="gate-backdrop absolute inset-0 bg-paper/75 backdrop-blur-md"
        onMouseDown={phase === "checking" ? undefined : onClose}
        aria-hidden="true"
      />
      <div
        role={phase === "failed" ? "alertdialog" : "dialog"}
        aria-modal="true"
        aria-labelledby="signin-status-title"
        aria-describedby="signin-status-text"
        aria-busy={phase === "checking"}
        className="gate-card relative w-full max-w-[380px] overflow-hidden rounded-[28px] border border-line bg-paper px-6 pb-6 pt-8 text-center shadow-[0_30px_80px_-20px_rgb(15_18_32/0.45)]"
      >
        <span className="pointer-events-none absolute inset-0" aria-hidden="true">
          <span className="drift absolute -left-16 -top-12 h-40 w-40 rounded-full bg-co/15 blur-3xl" />
          <span className="drift-slow absolute -bottom-16 -right-16 h-40 w-40 rounded-full bg-hl/25 blur-3xl" />
        </span>

        <div key={phase} className="stagger relative flex flex-col items-center">
          <Picture phase={phase} />

          <h2 id="signin-status-title" className="headword mt-4 text-[26px] leading-tight">
            {phase === "checking" ? "Signing you in" : phase === "done" ? "You're signed in" : "Sign-in didn't go through"}
          </h2>

          <p id="signin-status-text" className="mt-2 max-w-[300px] text-[15px] leading-relaxed text-mute" aria-live="polite">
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
            <span className="mt-6 block h-1 w-24 overflow-hidden rounded-full bg-soft" aria-hidden="true">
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

          <p className="mt-3 font-hand text-[19px] leading-none text-co" aria-hidden="true">
            {phase === "checking" ? "one moment…" : phase === "done" ? "welcome back!" : "no harm done"}
          </p>
        </div>
      </div>
    </div>
  );
}

function Picture({ phase }: { phase: SignInState["phase"] }) {
  if (phase === "checking") {
    return (
      <div className="relative grid h-[96px] w-[96px] place-items-center" aria-hidden="true">
        <span className="ripple absolute inset-1 rounded-full border-2 border-co/30" />
        <span className="ripple ripple-2 absolute inset-1 rounded-full border-2 border-co/20" />
        <span className="float-up relative">
          <Mark size={58} className="hop rounded-[15px] shadow-[0_14px_30px_-10px_rgb(43_68_214/0.55)]" />
        </span>
      </div>
    );
  }
  const ok = phase === "done";
  return (
    <svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true" className={ok ? "text-ok" : "text-bad"}>
      <circle cx="48" cy="48" r="40" className={ok ? "fill-okbg" : "fill-badbg"} />
      {/* A hand-drawn ring that does not quite close, like a pen circle. */}
      <path
        className="scribble-draw"
        pathLength={1}
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        d="M74 22C64 10 40 6 24 18 8 30 6 56 18 72s44 22 58 6c12-13 12-34 2-50"
      />
      {ok ? (
        <path
          className="scribble-draw"
          style={{ animationDelay: "650ms" }}
          pathLength={1}
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M31 49c4 3 8 7 12 12 6-11 13-20 23-28"
        />
      ) : (
        <>
          <path
            className="scribble-draw"
            style={{ animationDelay: "650ms" }}
            pathLength={1}
            fill="none"
            stroke="currentColor"
            strokeWidth="5"
            strokeLinecap="round"
            d="M35 34c9 8 17 18 27 28"
          />
          <path
            className="scribble-draw"
            style={{ animationDelay: "900ms" }}
            pathLength={1}
            fill="none"
            stroke="currentColor"
            strokeWidth="5"
            strokeLinecap="round"
            d="M62 33c-9 9-18 19-28 30"
          />
        </>
      )}
    </svg>
  );
}
