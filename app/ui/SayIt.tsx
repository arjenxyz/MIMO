"use client";

import { useEffect, useRef, useState } from "react";
import { heardWord } from "@/lib/sayIt";
import { Icon } from "./Icon";

type Recognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
};

function makeRecognition(): Recognition | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

type State = { kind: "idle" } | { kind: "listening" } | { kind: "ok"; heard: string } | { kind: "miss"; heard: string } | { kind: "error"; text: string };

/**
 * Practice saying the word out loud. Only shown where the browser can listen.
 * It's for practice only: nothing is saved and it never counts as an answer.
 */
export function SayIt({ word, className = "mt-4" }: { word: string; className?: string }) {
  const [supported, setSupported] = useState(false);
  const [state, setState] = useState<State>({ kind: "idle" });
  const rec = useRef<Recognition | null>(null);

  useEffect(() => {
    setSupported(makeRecognition() !== null);
    return () => rec.current?.abort();
  }, []);

  useEffect(() => {
    setState({ kind: "idle" });
    rec.current?.abort();
  }, [word]);

  if (!supported) return null;

  function listen() {
    rec.current?.abort();
    const r = makeRecognition();
    if (!r) return;
    rec.current = r;
    r.lang = "en-US";
    r.interimResults = false;
    r.maxAlternatives = 5;
    let got = false;
    r.onresult = (e) => {
      got = true;
      const alts = Array.from(e.results[0] ?? []).map((a) => a.transcript);
      const best = alts[0] ?? "";
      setState(heardWord(alts, word) ? { kind: "ok", heard: best } : { kind: "miss", heard: best });
    };
    r.onerror = (e) => {
      got = true;
      const text =
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? "The microphone is off for this site."
          : e.error === "no-speech"
            ? "I didn't hear anything. Try again."
            : "Listening didn't work. Try again.";
      setState({ kind: "error", text });
    };
    r.onend = () => {
      if (!got) setState({ kind: "idle" });
    };
    setState({ kind: "listening" });
    try {
      r.start();
    } catch {
      setState({ kind: "error", text: "Listening didn't work. Try again." });
    }
  }

  const listening = state.kind === "listening";
  return (
    <div className={`${className} flex flex-wrap items-center gap-x-3 gap-y-1.5`} data-pause-auto={listening ? "" : undefined}>
      <button
        type="button"
        onClick={listen}
        disabled={listening}
        aria-label={listening ? undefined : `Say it: ${word}`}
        className={`tap press inline-flex min-h-[44px] items-center gap-2 rounded-full border-2 px-4 text-[15px] font-semibold ${
          listening ? "border-co bg-co text-white dark:text-paper" : "border-line bg-paper hover:border-co/50"
        }`}
      >
        <Icon name="mic" size={18} />
        {listening ? "Listening…" : "Say it"}
      </button>
      <p className="text-[14px] leading-snug" aria-live="polite">
        {state.kind === "ok" && (
          <span className="font-semibold text-ink">
            Nice, I heard &ldquo;{state.heard}&rdquo;.
          </span>
        )}
        {state.kind === "miss" && (
          <span className="text-mute">
            I heard &ldquo;{state.heard}&rdquo;. Listen and try again.
          </span>
        )}
        {state.kind === "error" && <span className="text-mute">{state.text}</span>}
        {state.kind === "idle" && <span className="text-mute">Practice saying it. Nothing is saved.</span>}
      </p>
    </div>
  );
}
