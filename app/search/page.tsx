"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { senseLevel } from "@/lib/engine/facets";
import { useLearner } from "@/lib/store/LearnerProvider";
import { searchWords, type WordHit } from "@/lib/store/remote";
import { Marker } from "@/app/ui/Scribble";
import { PageHero } from "@/app/ui/PageHero";
import { DictionaryArt } from "@/app/ui/art/Art";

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
  return (
    <div className="flex flex-col gap-4 pop">
      <PageHero label="Oxford 3000 and more" title={<Marker>Dictionary</Marker>} art={<DictionaryArt className="w-full" />}>
        Look up a word to see its meanings, examples and forms.
      </PageHero>
      <label htmlFor="q" className="sr-only">Search for a word</label>
      <input
        data-tour="dict-input"
        id="q"
        type="search"
        className="input text-[18px]"
        placeholder="An English word or a Turkish meaning"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        autoFocus
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
      />
      {results.length > 0 ? (
        <ul className="divide-y divide-line rounded-2xl border border-line" aria-live="polite">
          {results.map((r) => (
            <li key={r.lemma}>
              <Link href={`/w/${encodeURIComponent(r.lemma)}`} className="tap flex min-h-[48px] items-center justify-between gap-3 px-4 py-3 hover:bg-soft">
                <span className="min-w-0 truncate"><b>{r.lemma}</b> <span lang="tr" className="text-mute">· {r.tr}</span></span>
                {r.level === "mastered" || r.level === "learning" ? (
                  <span className="chip shrink-0">{r.level === "mastered" ? "learned" : "learning"}</span>
                ) : r.cefr ? (
                  <span className="shrink-0 text-[13px] font-semibold text-mute">{r.cefr}</span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : term && !waiting ? (
        <div className="text-mute" aria-live="polite">
          <p>No results for “{term}”.</p>
          {/^[a-z][a-z' -]*$/.test(asWord) && (
            <Link href={`/w/${encodeURIComponent(asWord)}`} className="tap mt-2 inline-flex min-h-[44px] items-center font-semibold text-co">
              Open the word page
            </Link>
          )}
        </div>
      ) : null}
    </div>
  );
}
