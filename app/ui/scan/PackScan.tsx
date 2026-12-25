"use client";

import { spell } from "@/lib/content/spell";
import { useEffect, useRef, useState } from "react";
import { POS_LABEL } from "@/lib/content/types";
import type { ScreeningChoice } from "@/lib/engine/assessment";
import { Icon } from "../Icon";
import { SpeakButton } from "../SpeakButton";
import { cap, countAnswers, SCAN_CHOICES, type ScanAnswers, type ScanWord } from "./shared";

/** How far a card has to be dragged before it counts as an answer. */
const SWIPE = 90;

/** Left to right on screen, the same way the card is swiped. */
const ORDER: ScreeningChoice[] = ["unknown", "unsure", "know"];
const ARROW: Record<ScreeningChoice, { key: string; glyph: string }> = {
  unknown: { key: "ArrowLeft", glyph: "←" },
  unsure: { key: "ArrowDown", glyph: "↓" },
  know: { key: "ArrowRight", glyph: "→" },
};
const EXIT: Record<ScreeningChoice, string> = {
  know: "scan-out-right",
  unknown: "scan-out-left",
  unsure: "scan-out-down",
};
const DOT: Record<ScreeningChoice, string> = { know: "bg-hl", unsure: "bg-co/50", unknown: "bg-co" };

/** Biliyorum / Emin değilim / Bilmiyorum for each word of a pack, one at a time. */
export function PackScan({
  title,
  words,
  initial,
  onDone,
}: {
  title: string;
  words: ScanWord[];
  initial?: ScanAnswers;
  onDone: (answers: ScanAnswers) => void;
}) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<ScanAnswers>(initial ?? {});
  const [leaving, setLeaving] = useState<{ word: ScanWord; choice: ScreeningChoice; from: number } | null>(null);
  const [flash, setFlash] = useState<ScreeningChoice | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const [snap, setSnap] = useState(false);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const word = words[index];

  function answer(choice: ScreeningChoice, from = 0) {
    if (!word) return;
    const next = { ...answers, [word.senseId]: choice };
    setAnswers(next);
    setLeaving({ word, choice, from });
    setFlash(choice);
    setDrag(null);
    setSnap(false);
    if (index + 1 >= words.length) onDone(next);
    else setIndex(index + 1);
  }

  /** Skips the check: every word not answered yet is taught from the start. */
  function skipRest() {
    const next = { ...answers };
    for (const w of words) if (!next[w.senseId]) next[w.senseId] = "unknown";
    setAnswers(next);
    onDone(next);
  }

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 240);
    return () => clearTimeout(t);
  }, [flash]);

  // The card that was just answered is drawn on top while it slides away.
  useEffect(() => {
    if (!leaving) return;
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const t = setTimeout(() => setLeaving(null), reducedMotion ? 0 : 620);
    return () => clearTimeout(t);
  }, [leaving]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
      const c = SCAN_CHOICES.find((x) => x.key === e.key)?.id ?? ORDER.find((id) => ARROW[id].key === e.key);
      if (c) {
        e.preventDefault();
        answer(c);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!word) return null;
  const done = Object.keys(answers).length;
  const tally = countAnswers(answers);
  const pos = word.entry.pos;
  const pull = drag === null ? 0 : Math.max(-1, Math.min(1, drag / SWIPE));

  function onPointerDown(e: React.PointerEvent) {
    if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  }
  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const s = start.current;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    if (drag === null) {
      if (Math.abs(dx) < 8) return;
      if (Math.abs(e.clientY - s.y) > Math.abs(dx)) {
        start.current = null; // the page is being scrolled
        return;
      }
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    setDrag(dx);
  }
  function onPointerEnd() {
    start.current = null;
    if (drag === null) return;
    if (drag > SWIPE) answer("know", drag);
    else if (drag < -SWIPE) answer("unknown", drag);
    else {
      setSnap(true);
      setDrag(null);
    }
  }

  return (
    <section className="flex flex-col">
      <div className="flex items-baseline justify-between gap-3 text-[14px] text-mute">
        <span className="label">{title}</span>
        <span className="tabular-nums" aria-label={`Word ${index + 1} of ${words.length}`}>
          <span className="font-semibold text-ink">{index + 1}</span> / {words.length}
        </span>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <span
          className="block h-full rounded-full bg-co transition-[width] duration-500 ease-out"
          style={{ width: `${(done / words.length) * 100}%` }}
        />
      </div>
      <p className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-mute">
        {SCAN_CHOICES.map((c) => (
          <span key={c.id} className="inline-flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${DOT[c.id]}`} aria-hidden="true" />
            {c.title}
            <span key={tally[c.id]} className="tally font-semibold tabular-nums text-ink">
              {tally[c.id]}
            </span>
          </span>
        ))}
      </p>

      <div className="relative mt-6">
        {index + 2 < words.length && (
          <span
            className="pointer-events-none absolute inset-0 translate-y-[18px] scale-[0.96] rounded-[22px] border-2 border-line bg-soft"
            aria-hidden="true"
          />
        )}
        {index + 1 < words.length && (
          <span
            className="pointer-events-none absolute inset-0 translate-y-2.5 rounded-[22px] border-2 border-line bg-paper"
            aria-hidden="true"
          />
        )}
        <div
          key={word.senseId}
          className={`relative grid min-h-[212px] cursor-grab rounded-[22px] border-2 border-line bg-paper shadow-[0_16px_36px_-22px_rgb(13_36_130/0.5)] touch-pan-y select-none place-items-center px-5 py-8 text-center active:cursor-grabbing ${
            drag !== null ? "" : snap ? "scan-back" : "scan-in"
          }`}
          style={drag === null ? undefined : { transform: `translateX(${drag}px) rotate(${drag / 24}deg)` }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        >
          <span
            className="pointer-events-none absolute left-4 top-4 rounded-md border border-co px-2 py-0.5 text-[13px] font-semibold text-co"
            style={{ opacity: Math.max(0, -pull) }}
            aria-hidden="true"
          >
            Don&apos;t know
          </span>
          <span
            className="pointer-events-none absolute right-4 top-4 rounded-md bg-co px-2 py-0.5 text-[13px] font-semibold text-white dark:text-paper"
            style={{ opacity: Math.max(0, pull) }}
            aria-hidden="true"
          >
            I know it
          </span>
          <div>
            <h1 className="headword break-words text-[46px] leading-tight">{cap(spell(word.entry.lemma))}</h1>
            <p className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2 text-[15px] text-mute">
              {word.entry.ipa && <span>{word.entry.ipa}</span>}
              {word.entry.ipa && pos && <span aria-hidden="true">·</span>}
              {pos && <span>{POS_LABEL[pos] ?? cap(pos)}</span>}
              {word.entry.cefr && <span className="chip ml-1">{word.entry.cefr}</span>}
            </p>
            <div className="mt-4 flex justify-center">
              <SpeakButton text={word.entry.lemma} label={`Listen to ${word.entry.lemma}`} />
            </div>
          </div>
        </div>

        {leaving && (
          <div
            key={`out-${leaving.word.senseId}`}
            className={`scan-leave pointer-events-none absolute inset-0 rounded-[22px] border-2 border-line bg-paper grid place-items-center px-5 py-8 text-center ${EXIT[leaving.choice]}`}
            style={{ "--from": `${leaving.from}px`, "--rot": `${leaving.from / 24}deg` } as React.CSSProperties}
            aria-hidden="true"
          >
            <p className="headword break-words text-[46px] leading-tight">{cap(spell(leaving.word.entry.lemma))}</p>
          </div>
        )}
      </div>

      <p className="mt-6 text-center text-[21px] first-letter:uppercase font-semibold leading-none">Do you know this word?</p>
      <p className="mt-1.5 text-center text-[13px] text-mute">You can also swipe the card right or left.</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {ORDER.map((id) => {
          const c = SCAN_CHOICES.find((x) => x.id === id)!;
          const strong = id === "know";
          const picked = answers[word.senseId] === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={picked}
              aria-keyshortcuts={`${c.key} ${ARROW[id].key}`}
              aria-describedby={`scan-hint-${id}`}
              onClick={() => answer(id)}
              className={`tap press flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-2xl border-2 px-1 py-2 text-center text-[15px] font-semibold leading-tight transition-colors duration-150 ${
                strong ? "border-transparent bg-co text-white hover:bg-co/90 dark:text-paper" : "border-line bg-paper hover:border-co/50"
              } ${picked ? "ring-2 ring-co ring-offset-2 ring-offset-paper" : ""} ${flash === id ? "scan-flash" : ""}`}
            >
              {c.title}
              <kbd
                className={`hidden rounded border px-1.5 text-[11px] font-normal sm:inline ${strong ? "border-white/40" : "border-line text-mute"}`}
                aria-hidden="true"
              >
                {ARROW[id].glyph} {c.key}
              </kbd>
              <span id={`scan-hint-${id}`} className="sr-only">
                {c.hint}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-2 text-[14px]">
        <button
          type="button"
          className="tap inline-flex min-h-[44px] items-center gap-1 px-2 text-mute hover:text-ink disabled:opacity-40"
          disabled={index === 0}
          onClick={() => {
            setLeaving(null);
            setIndex(index - 1);
          }}
        >
          <Icon name="back" size={16} /> Previous word
        </button>
        <button
          type="button"
          className="tap inline-flex min-h-[44px] items-center gap-1 px-2 font-semibold text-ink underline decoration-co decoration-2 underline-offset-4 hover:text-co"
          onClick={skipRest}
        >
          Skip · teach all the rest
        </button>
      </div>
      <p className="mt-1 text-center text-[13px] leading-relaxed text-mute">
        Words you leave unanswered are taught like &ldquo;Don&apos;t know&rdquo; words.
      </p>
    </section>
  );
}
