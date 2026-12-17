"use client";

import { useEffect, useState } from "react";

/** A few Oxford 3000 words with their meaning, shown one after another on the welcome screen. */
const WORDS = [
  { en: "journey", pos: "noun", tr: "yolculuk" },
  { en: "achieve", pos: "verb", tr: "başarmak" },
  { en: "curious", pos: "adjective", tr: "meraklı" },
  { en: "borrow", pos: "verb", tr: "ödünç almak" },
  { en: "improve", pos: "verb", tr: "geliştirmek" },
  { en: "brave", pos: "adjective", tr: "cesur" },
];

export function WordCycle() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % WORDS.length), 2800);
    return () => clearInterval(t);
  }, []);
  const w = WORDS[i];
  return (
    <div className="welcome-card card relative w-full max-w-[340px] overflow-hidden px-6 py-5" aria-hidden="true">
      <div key={i} className="flex flex-col items-center">
        <span className="word-in headword text-[34px] leading-tight">{w.en}</span>
        <span className="word-in mt-0.5 text-[13px] text-mute" style={{ animationDelay: "80ms" }}>
          {w.pos}
        </span>
        <span lang="tr" className="meaning-in mt-3 inline-flex items-center gap-2 rounded-full bg-soft px-3 py-1 text-[15px] font-semibold text-co">
          <span className="h-1.5 w-1.5 rounded-full bg-co" />
          {w.tr}
        </span>
      </div>
      <div className="mt-4 flex justify-center gap-1.5">
        {WORDS.map((_, n) => (
          <span key={n} className={`h-1 rounded-full transition-[width,background-color] duration-500 ${n === i ? "w-5 bg-co" : "w-1.5 bg-line"}`} />
        ))}
      </div>
    </div>
  );
}
