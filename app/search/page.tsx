"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { senseLevel } from "@/lib/engine/facets";
import { useLearner } from "@/lib/store/LearnerProvider";
import { LAST_SEARCH, readTerm, sortFound, trPattern } from "@/lib/content/find";
import { spell } from "@/lib/content/spell";
import { nearWords, searchWords, type WordHit } from "@/lib/store/remote";
import { Icon } from "@/app/ui/Icon";
import { LEVEL_TINT } from "@/app/ui/setup/SetupBits";
import type { LevelId } from "@/app/drill/source";
import { NO_FILL } from "@/lib/noFill";
import { PondPage } from "@/app/ui/pond/PondPage";
import { LENS } from "@/lib/pondSpots";

const EVERYDAY = "friend water travel decide weather beautiful enjoy between breakfast improve journey happy language dream forget remember early quiet choose together".split(" ");

type Row = WordHit & { level: string };

export default function SearchPage() {
  const { senses, cards, user } = useLearner();
  const [q, setQ] = useState("");
  const [remote, setRemote] = useState<{ term: string; hits: WordHit[]; failed?: boolean } | null>(null);
  const term = q.trim();

  // A search is part of the address: a reload, or the way back from a word, shows it again.
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const at = new URLSearchParams(window.location.search).get("q");
    if (at) setQ(at.slice(0, 60));
  }, []);
  const asked = useRef(false);
  useEffect(() => {
    if (!asked.current && !term) return;
    asked.current = true;
    try {
      sessionStorage.setItem(LAST_SEARCH, term);
    } catch {
      // Private mode: the way back opens an empty box.
    }
    // After a short rest, not for every letter: browsers refuse too many changes of the address.
    const t = setTimeout(() => {
      if (window.location.pathname === "/search") window.history.replaceState(window.history.state, "", term ? `/search?q=${encodeURIComponent(term)}` : "/search");
    }, 400);
    return () => clearTimeout(t);
  }, [term]);

  // Words on this device, with how well you know them.
  const local = useMemo(() => {
    const want = readTerm(term);
    if (!want.tr) return [];
    const means = want.tr.length >= 2 ? new RegExp(trPattern(want.tr, want.marked)) : null;
    const out = new Map<string, Row>();
    for (const { entry, sense } of senses.values()) {
      const starts = Boolean(want.en) && entry.lemma.startsWith(want.en);
      const fits = means?.test(sense.tr.toLocaleLowerCase("tr"));
      const form = want.en.length >= 2 && entry.lemma !== want.en && sense.forms.includes(want.en) ? want.en : undefined;
      if (!starts && !fits && !form) continue;
      const had = out.get(entry.id);
      const row: Row = { lemma: entry.lemma, tr: sense.tr, level: senseLevel(cards, sense.id, sense.hasRecall), cefr: entry.cefr ?? null, ...(form ? { form } : {}) };
      // The meaning that fits what was written stands beside the word.
      if (!had || (fits && sortFound([had, row], term)[0] === row)) out.set(entry.id, row);
    }
    return [...out.values()];
  }, [term, senses, cards]);

  // The rest of the Oxford 3000, looked up after a short pause in typing.
  useEffect(() => {
    if (!term) return;
    let live = true;
    const t = setTimeout(() => {
      searchWords(term)
        .then((hits) => live && setRemote({ term, hits }))
        .catch(() => live && setRemote({ term, hits: [], failed: true }));
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [term]);

  const results = useMemo(() => {
    const have = new Set(local.map((r) => r.lemma));
    const extra: Row[] = remote && remote.term === term ? remote.hits.filter((h) => !have.has(h.lemma)).map((h) => ({ ...h, level: "none" })) : [];
    return sortFound([...local, ...extra], term).slice(0, 60);
  }, [local, remote, term]);

  const waiting = Boolean(term) && remote?.term !== term;
  const asWord = term.toLowerCase();

  // Nothing found: perhaps only a spelling mistake.
  const [near, setNear] = useState<{ term: string; words: string[] } | null>(null);
  const failed = !waiting && Boolean(remote?.failed);
  const nothing = Boolean(term) && !waiting && !failed && results.length === 0;
  useEffect(() => {
    if (!nothing) return;
    let live = true;
    nearWords(term)
      .catch(() => [])
      .then((words) => live && setNear({ term, words }));
    return () => {
      live = false;
    };
  }, [nothing, term]);
  const guesses = near?.term === term ? near.words : [];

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
    // Nothing learned yet: some everyday words, so there is always a word to open.
    if (!seen.size) other.push(...EVERYDAY);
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
            ref={box}
            id="q"
            maxLength={60}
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
                box.current?.focus();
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
                      <span className="block truncate text-[17px] font-semibold">
                        {spell(r.lemma, r.tr)}
                        {r.form && <span className="text-[14px] font-normal text-mute">{" "}({r.form})</span>}
                      </span>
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
      ) : term && failed ? (
        <p className="rounded-[22px] bg-soft px-5 py-4 text-[16px]" role="status">
          The dictionary can’t be reached now. Check your connection, then write the word again.
        </p>
      ) : term && !waiting ? (
        <section className="flex flex-col items-center rounded-[22px] border-2 border-dashed border-line px-5 py-8 text-center" aria-live="polite">
          <p className="max-w-full break-words text-[19px] first-letter:uppercase leading-tight text-ink">no words for “{term}”</p>
          {guesses.length > 0 ? (
            <>
              <p className="mt-3 text-[15px] text-mute">Did you mean one of these?</p>
              <ul className="mt-2.5 flex flex-wrap justify-center gap-2">
                {guesses.map((w) => (
                  <li key={w}>
                    <Link
                      href={`/w/${encodeURIComponent(w)}`}
                      onClick={() => remember(w)}
                      className="tap press inline-flex min-h-[44px] items-center rounded-xl bg-hl px-4 text-[17px] font-semibold text-[#15171e]"
                    >
                      {spell(w)}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mt-1 text-[15px] text-mute">Check the spelling, or try a shorter word.</p>
          )}
          {/* Members can ask for a missing word on its page; for a guest that page has nothing to offer. */}
          {user && /^[a-z][a-z' -]*$/.test(asWord) && (
            <Link href={`/w/${encodeURIComponent(asWord)}`} className="btn btn-ghost press mt-4 min-h-[44px]">
              Ask for this word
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
                      {spell(w)}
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
                      {spell(w)}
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
