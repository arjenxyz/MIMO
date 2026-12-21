"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "../../ui/Icon";
import { Mark } from "../../ui/Mark";
import { ScoreRow } from "../parts";
import { PhoneLink, type RemoteCmd, type RemoteState } from "@/lib/speaking/link";

/**
 * The teacher's phone for the speaking exam. It pairs once with the board's one-time code,
 * then draws questions, moves to the next speaker, runs the time and gives scores.
 * The class sees none of the scores. No names come here.
 */

type Status = "off" | "joining" | "paired" | "failed" | "ended";

export default function SpeakingRemotePage() {
  const [status, setStatus] = useState<Status>("off");
  const [state, setState] = useState<RemoteState | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const link = useRef<PhoneLink | null>(null);
  const tapAt = useRef(0);

  useEffect(() => {
    const l = new PhoneLink(setState, setStatus);
    link.current = l;
    void (async () => {
      if (await l.resume()) return;
      const fromQr = window.location.hash.replace(/\D/g, "");
      if (fromQr.length === 6) {
        history.replaceState(null, "", "/speaking/remote");
        await l.pair(fromQr);
      }
    })();
    return () => l.close();
  }, []);

  /** One tap, one command: a quick second tap is ignored, like on the board. */
  const send = (cmd: RemoteCmd) => {
    const now = Date.now();
    if (cmd.k !== "score" && now - tapAt.current < 900) return;
    tapAt.current = now;
    if ("vibrate" in navigator) navigator.vibrate?.(15);
    void link.current?.send(cmd);
  };

  const pair = async () => {
    if (code.length !== 6 || busy) return;
    setBusy(true);
    await link.current?.pair(code);
    setBusy(false);
  };

  return (
    <div lang="en" className="mx-auto flex min-h-[100dvh] max-w-[520px] flex-col px-4 pb-6 pt-4">
      <header className="flex items-center gap-2">
        <Link href="/speaking" className="tap flex items-center gap-2 rounded-xl pr-2">
          <Mark size={24} className="rounded-[7px]" />
          <span className="-rotate-1 font-hand text-[20px] text-co">exam remote</span>
        </Link>
        <span className="flex-1" />
        {status === "paired" && <span className="rounded-full bg-ok/10 px-2.5 py-1 text-[13px] font-semibold text-ok">connected</span>}
      </header>

      {status !== "paired" && (
        <main className="flex flex-1 flex-col justify-center">
          <h1 className="headword text-[34px] leading-tight">Connect to the board</h1>
          <p className="mt-2 text-mute">
            {status === "failed"
              ? "That didn’t work. The code may be used already, too old, or the internet is down. Make a new code on the board."
              : status === "ended"
                ? "The board disconnected this phone. Make a new code on the board to connect again."
                : "On the board, tap “Use a phone”, then scan the QR code or type the 6 numbers here."}
          </p>
          <form
            className="mt-6 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void pair();
            }}
          >
            <input
              className="input h-14 flex-1 text-center font-mono text-[26px] tracking-[0.3em]"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              aria-label="Code on the board"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            />
            <button type="submit" disabled={code.length !== 6 || busy || status === "joining"} className="btn btn-primary h-14 px-5 disabled:opacity-50">
              {status === "joining" ? "…" : "Connect"}
            </button>
          </form>
        </main>
      )}

      {status === "paired" && !state && <p className="mt-10 text-center font-hand text-[22px] text-mute">waiting for the board…</p>}

      {status === "paired" && state && (
        <main className="flex flex-1 flex-col gap-4 pt-5">
          <section className="card p-4">
            <p className="font-hand text-[19px] text-co">
              {state.speaker === null
                ? "no speaker yet"
                : state.step === "name"
                  ? `speaker ${state.speaker} is writing their name`
                  : `speaker ${state.speaker}${state.asked ? ` · question ${state.asked}${state.perSpeaker ? ` of ${state.perSpeaker}` : ""}` : ""}`}
            </p>
            {state.step === "question" && state.question ? (
              <p className="mt-1 font-serif text-[24px] font-bold leading-snug">{state.question.q}</p>
            ) : state.step === "spinning" ? (
              <p className="mt-1 text-mute">Drawing a question…</p>
            ) : state.step === "turn" ? (
              <p className="mt-1 text-mute">The speaker can draw on the board, or you can draw here.</p>
            ) : null}
            {state.step === "question" && state.seconds > 0 && (
              <div className="mt-3 flex items-center gap-2">
                <span className={`font-serif text-[26px] font-bold tabular-nums ${state.left !== null && state.left <= 5 ? "text-bad" : ""}`}>
                  {state.left === null ? "–:––" : state.left <= 0 ? "Time!" : `${Math.floor(state.left / 60)}:${String(state.left % 60).padStart(2, "0")}`}
                </span>
                <span className="flex-1" />
                <button type="button" className="btn btn-ghost h-11" onClick={() => send({ k: "timer", on: true })}>
                  {state.left === null ? "Start time" : "Restart"}
                </button>
                {state.left !== null && (
                  <button type="button" className="btn btn-ghost h-11" onClick={() => send({ k: "timer", on: false })}>
                    Stop
                  </button>
                )}
              </div>
            )}
          </section>

          {state.step === "question" && state.question && (
            <section className="flex flex-col gap-2">
              <p className="label">Score this answer</p>
              <ScoreRow big scale={state.scale} value={state.score} onPick={(v) => send({ k: "score", q: state.question!.n, v })} />
            </section>
          )}

          <section className="mt-auto flex flex-col gap-3">
            {(state.step === "turn" || state.step === "question") && state.canDraw && (
              <button type="button" className="btn btn-ghost press min-h-[64px] text-[19px]" onClick={() => send({ k: "draw" })}>
                <Icon name="refresh" size={22} /> {state.step === "turn" ? "Draw a question" : "Another question"}
              </button>
            )}
            {state.step === "name" ? (
              <button type="button" className="btn btn-primary press min-h-[64px] text-[19px]" onClick={() => send({ k: "skipName" })}>
                Skip the name · next speaker <Icon name="arrow" size={22} />
              </button>
            ) : (
              state.step !== "spinning" && (
                <button type="button" className="btn btn-primary press min-h-[64px] text-[19px]" onClick={() => send({ k: "speaker" })}>
                  {state.speaker === null ? "First speaker" : "Next speaker"} <Icon name="arrow" size={22} />
                </button>
              )
            )}
            <button type="button" className="mt-2 self-center text-[14px] font-semibold text-mute underline" onClick={() => void link.current?.forget()}>
              Disconnect this phone
            </button>
          </section>
        </main>
      )}
    </div>
  );
}
