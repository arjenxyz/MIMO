"use client";

import { useEffect, useState } from "react";
import { POS_TR } from "@/lib/content/types";
import type { ScreeningChoice } from "@/lib/engine/assessment";
import { cap, SCAN_CHOICES, type ScanAnswers, type ScanWord } from "./shared";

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
  const word = words[index];

  function answer(choice: ScreeningChoice) {
    if (!word) return;
    const next = { ...answers, [word.senseId]: choice };
    setAnswers(next);
    if (index + 1 >= words.length) onDone(next);
    else setIndex(index + 1);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
      const c = SCAN_CHOICES.find((x) => x.key === e.key);
      if (c) {
        e.preventDefault();
        answer(c.id);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!word) return null;
  const done = Object.keys(answers).length;
  const pos = word.entry.pos;

  return (
    <section className="flex flex-col">
      <div className="flex items-baseline justify-between gap-3 text-[14px] text-mute">
        <span className="label">{title}</span>
        <span className="tabular-nums" aria-label={`${words.length} kelimeden ${index + 1}.`}>
          {index + 1} / {words.length}
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <span className="block h-full rounded-full bg-co transition-[width] duration-300" style={{ width: `${(done / words.length) * 100}%` }} />
      </div>

      <div key={word.senseId} className="card pop mt-5 grid min-h-[168px] place-items-center px-4 py-6 text-center">
        <div>
          <h1 className="headword text-[44px] leading-tight">{cap(word.entry.lemma)}</h1>
          <p className="mt-1 text-[15px] text-mute">
            {cap(pos)}
            {POS_TR[pos] ? ` · ${POS_TR[pos]}` : ""}
          </p>
        </div>
      </div>

      <p className="mt-5 text-center text-[17px] font-semibold">Bu kelimeyi biliyor musun?</p>
      <div className="mt-3 flex flex-col gap-2">
        {SCAN_CHOICES.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={answers[word.senseId] === c.id}
            aria-keyshortcuts={c.key}
            onClick={() => answer(c.id)}
            className={`tap press flex min-h-[64px] w-full flex-col items-start justify-center rounded-2xl border px-4 py-3 text-left transition-colors ${
              c.id === "know" ? "border-co bg-co text-white dark:text-paper" : "border-line bg-paper hover:border-co"
            } ${answers[word.senseId] === c.id ? "ring-2 ring-co ring-offset-2 ring-offset-paper" : ""}`}
          >
            <span className="flex w-full items-center justify-between gap-2 font-semibold">
              {c.title}
              <kbd className={`hidden rounded border px-1.5 text-[12px] font-normal sm:inline ${c.id === "know" ? "border-white/40" : "border-line text-mute"}`}>{c.key}</kbd>
            </span>
            <span className={`text-[14px] ${c.id === "know" ? "opacity-90" : "text-mute"}`}>{c.hint}</span>
          </button>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between text-[14px]">
        <button
          type="button"
          className="tap min-h-[44px] px-2 text-mute underline disabled:opacity-40"
          disabled={index === 0}
          onClick={() => setIndex(index - 1)}
        >
          Önceki kelime
        </button>
        <button type="button" className="tap min-h-[44px] px-2 text-mute underline" onClick={() => onDone(answers)}>
          Burada bitir
        </button>
      </div>
      <p className="mt-1 text-center text-[13px] leading-relaxed text-mute">
        Bitirdiğinde cevaplamadığın kelimeler &ldquo;Bilmiyorum&rdquo; gibi sırayla öğretilir.
      </p>
    </section>
  );
}
