"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { senseLevel } from "@/lib/engine/facets";
import { useLearner } from "@/lib/store/LearnerProvider";
import { searchWords, type WordHit } from "@/lib/store/remote";
import { Icon } from "@/app/ui/Icon";
import { LEVEL_TINT } from "@/app/ui/setup/SetupBits";
import type { LevelId } from "@/app/drill/source";
import { NO_FILL } from "@/lib/noFill";
import { PondPage } from "@/app/ui/pond/PondPage";
import { LENS } from "@/lib/pondSpots";

type Row = { lemma: string; tr: string; level: string; cefr: string | null };

export default function SearchPage() {
  const { senses, cards } = useLearner();
  const [q, setQ] = useState("");
  const [remote, setRemote] = useState<{ term: string; hits: WordHit[] } | null>(null);
  const term = q.trim();

  // Words on this device, with how well you know them.
  const local = useMemo(() => {
    const en = term.toLowerCase();
    const tr = term.toLocaleLowerCase("tr");
    if (!term) return [];
    const seen = new Set<string>();
    const out: Row[] = [];
    for (const { entry, sense } of senses.values()) {
      if (seen.has(entry.id)) continue;
      if (entry.lemma.startsWith(en) || sense.tr.toLocaleLowerCase("tr").includes(tr)) {
        seen.add(entry.id);
        out.push({ lemma: entry.lemma, tr: sense.tr, level: senseLevel(cards, sense.id, sense.hasRecall), cefr: entry.cefr ?? null });
      }
    }
    return out.sort((a, b) => a.lemma.localeCompare(b.lemma)).slice(0, 50);
  }, [term, senses, cards]);

  // The rest of the Oxford 3000, looked up after a short pause in typing.
  useEffect(() => {
    if (!term) return;
    let live = true;
    const t = setTimeout(() => {
      searchWords(term).then((hits) => live && setRemote({ term, hits }));
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [term]);

  const results = useMemo(() => {
    const have = new Set(local.map((r) => r.lemma));
    const extra: Row[] = remote && remote.term === term ? remote.hits.filter((h) => !have.has(h.lemma)).map((h) => ({ ...h, level: "none" })) : [];
    return [...local, ...extra].slice(0, 60);
  }, [local, remote, term]);

  const waiting = Boolean(term) && remote?.term !== term;
  const asWord = term.toLowerCase();

  // Words to try when the box is empty: the ones you are learning first, then others from your packs.
  const ideas = useMemo(() => {
    const learning: string[] = [];
    const other: string[] = [];
    const seen = new Set<string>();
    for (const { entry, sense } of senses.values()) {
      if (seen.has(entry.lemma) || entry.lemma.length < 3) continue;
      seen.add(entry.lemma);
      (senseLevel(cards, sense.id, sense.hasRecall) === "learning" ? learning : other).push(entry.lemma);
    }
    // A different handful each day, the same all day.
    const day = Math.floor(Date.now() / 86_400_000);
    const pick = (list: string[], n: number) => {
      const out: string[] = [];
      for (let i = 0; i < list.length && out.length < n; i++) out.push(list[(day * 7 + i * 13) % list.length]);
      return [...new Set(out)];
    };
    return [...new Set([...pick(learning, 4), ...pick(other, 8)])].slice(0, 8);
  }, [senses, cards]);

  // On a computer the top bar is see-through, so the words under the box need a cover once it sticks.
  const bar = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const look = () => setStuck((bar.current?.getBoundingClientRect().top ?? 999) <= 79);
    look();
    window.addEventListener("scroll", look, { passive: true });
    return () => window.removeEventListener("scroll", look);
  }, []);

  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => setRecent(readRecent()), []);
  const remember = (lemma: string) => {
    const next = [lemma, ...readRecent().filter((w) => w !== lemma)].slice(0, 8);
    try {
      localStorage.setItem(RECENT, JSON.stringify(next));
    } catch {
      // Private mode: no history, the page still works.
    }
  };

  return (
    <PondPage title="Dictionary" note="Write an English word or a Turkish meaning." spot={LENS} max={720}>
      <div lang="en" className="flex flex-col gap-6">

      {/* The box stays at the top while you scroll the results. */}
      <div ref={bar} data-stuck={stuck || undefined} className="search-stick sticky top-14 z-[15] -mx-1 px-1 py-2 md:top-[78px]">
        <label htmlFor="q" className="sr-only">
          Search for a word
        </label>
        <div className="flex min-h-[56px] items-center gap-2.5 rounded-[20px] border-2 border-line bg-paper px-4 shadow-[0_16px_36px_-22px_rgb(13_36_130/0.5)] focus-within:ring-4 focus-within:ring-co/20">
          <Icon name="search" size={22} className="shrink-0 text-co" />
          <input {...NO_FILL}
            data-tour="dict-input"
            id="q"
            type="search"
            className="min-w-0 flex-1 bg-transparent text-[18px] text-ink outline-none placeholder:text-mute [&::-webkit-search-cancel-button]:hidden"
            placeholder="Search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            autoFocus
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          {q && (
            <button
              type="button"
              onClick={() => {
                setQ("");
                document.getElementById("q")?.focus();
              }}
              aria-label="Clear"
              className="tap -mr-2 grid h-10 w-10 shrink-0 place-items-center rounded-full text-mute hover:bg-soft hover:text-ink"
            >
              <Icon name="close" size={18} />
            </button>
          )}
        </div>
      </div>

      {results.length > 0 ? (
        <section aria-live="polite">
          <p className="mb-2 px-1 text-[15px] first-letter:uppercase leading-none text-co">
            {results.length} {results.length === 1 ? "word" : "words"}
          </p>
          <ul className="overflow-hidden rounded-[22px] border-2 border-line">
            {results.map((r, i) => {
              const lvl = (r.cefr ?? "").toLowerCase() as LevelId;
              return (
                <li key={r.lemma} className={i ? "border-t border-line" : ""}>
                  <Link
                    href={`/w/${encodeURIComponent(r.lemma)}`}
                    onClick={() => remember(r.lemma)}
                    className="tap group flex min-h-[56px] items-center gap-3 px-4 py-2.5 hover:bg-soft/60"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[17px] font-semibold">{r.lemma}</span>
                      <span lang="tr" className="block truncate text-[14px] text-mute">
                        {r.tr}
                      </span>
                    </span>
                    {r.level === "mastered" || r.level === "learning" ? (
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${r.level === "mastered" ? "bg-okbg text-ok" : "bg-co/10 text-co"}`}
                      >
                        {r.level === "mastered" ? "learned" : "learning"}
                      </span>
                    ) : null}
                    {r.cefr && (
                      <span
                        className={`grid h-8 min-w-[38px] shrink-0 place-items-center rounded-lg border-2 border-transparent px-1.5 text-[12px] font-bold ${LEVEL_TINT[lvl] ?? "bg-soft"}`}
                      >
                        {r.cefr}
                      </span>
                    )}
                    <Icon name="chevron" size={18} className="shrink-0 text-mute transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : term && !waiting ? (
        <section className="flex flex-col items-center rounded-[22px] border-2 border-dashed border-line px-5 py-8 text-center" aria-live="polite">
          <p className="text-[19px] first-letter:uppercase leading-tight text-ink">no words for “{term}”</p>
          <p className="mt-1 text-[15px] text-mute">Check the spelling, or try a shorter word.</p>
          {/^[a-z][a-z' -]*$/.test(asWord) && (
            <Link href={`/w/${encodeURIComponent(asWord)}`} className="btn btn-ghost press mt-4 min-h-[44px]">
              Open the word page
            </Link>
          )}
        </section>
      ) : term ? (
        <p className="px-1 text-[15px] first-letter:uppercase text-mute" aria-live="polite">
          looking…
        </p>
      ) : (
        <div className="stagger flex flex-col gap-5">
          {recent.length > 0 && (
            <section>
              <div className="flex items-center justify-between gap-3 px-1">
                <h2 className="font-show text-[24px] font-bold leading-tight tracking-[-0.02em] first-letter:uppercase">your last words</h2>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      localStorage.removeItem(RECENT);
                    } catch {
                      // Nothing to clear.
                    }
                    setRecent([]);
                  }}
                  className="tap min-h-[36px] text-[13px] text-mute underline decoration-dashed underline-offset-4 hover:text-ink"
                >
                  Clear
                </button>
              </div>
              <ul className="mt-2.5 flex flex-wrap gap-2">
                {recent.map((w) => (
                  <li key={w}>
                    <Link
                      href={`/w/${encodeURIComponent(w)}`}
                      onClick={() => remember(w)}
                      className="tap press inline-flex min-h-[40px] items-center gap-1.5 rounded-full border-2 border-line bg-paper px-3.5 text-[15px] font-semibold hover:border-co/50"
                    >
                      <Icon name="refresh" size={14} className="text-mute" />
                      {w}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {ideas.length > 0 && (
            <section>
              <h2 className="px-1 font-show text-[24px] font-bold leading-tight tracking-[-0.02em] first-letter:uppercase">try one of these</h2>
              <ul className="mt-2.5 flex flex-wrap gap-2">
                {ideas.map((w, i) => (
                  <li key={w}>
                    <Link
                      href={`/w/${encodeURIComponent(w)}`}
                      onClick={() => remember(w)}
                      className={`tap press inline-flex min-h-[40px] items-center rounded-xl border-2 border-transparent px-3.5 text-[15px] font-semibold transition-transform ${
                        ["bg-hl", "bg-co/15", "bg-ok/25", "bg-bad/20"][i % 4]
                      }`}
                    >
                      {w}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="flex items-start gap-3.5 rounded-[22px] border-2 border-dashed border-line p-4">
            <span
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border-2 border-transparent bg-hl text-[20px]"
              aria-hidden="true"
            >
              ✎
            </span>
            <div className="min-w-0">
              <p className="font-semibold">Turkish works too</p>
              <p className="mt-0.5 text-[15px] leading-relaxed text-mute">
                You can write a Turkish word too, like <b className="text-ink">okul</b> or <b className="text-ink">kitap</b>. Open a word to see its
                meanings, examples and forms.
              </p>
            </div>
          </section>
        </div>
      )}
      </div>
    </PondPage>
  );
}

const RECENT = "mimo.search.recent";

function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 8) : [];
  } catch {
    return [];
  }
}
