"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { LAST_SEARCH } from "@/lib/content/find";
import { spell } from "@/lib/content/spell";
import { POS_LABEL, type Entry } from "@/lib/content/types";
import { facetsFor, ladderStep, senseLevel } from "@/lib/engine/facets";
import { cardKey } from "@/lib/engine/types";
import { useLearner } from "@/lib/store/LearnerProvider";
import * as remote from "@/lib/store/remote";
import { EntryView } from "../../ui/EntryView";
import { Icon } from "../../ui/Icon";
import { Note } from "../../ui/Note";
import { Loading } from "../../ui/Loading";
import { ReportButton } from "../../ui/ReportButton";
import { POND_H2, PondPage } from "@/app/ui/pond/PondPage";
import { LENS } from "@/lib/pondSpots";

const FACET_LABEL = {
  recognize: "Understanding the English word",
  recall: "Finding the English for the Turkish",
  context: "Choosing the right word in a sentence",
  listen: "Typing what you hear",
} as const;
const LEVEL_LABEL = { new: "Not learned yet", learning: "Learning", mastered: "Learned" } as const;

function days(n: number) {
  if (n < 1) return "Review today";
  return `Stays for ${Math.round(n)} ${Math.round(n) === 1 ? "day" : "days"}`;
}

export default function WordPage({ params }: { params: { lemma: string } }) {
  const lemma = decodeURIComponent(params.lemma).toLowerCase();
  const { ready, senses, cards, user } = useLearner();
  const local = useMemo(() => [...senses.values()].find((x) => x.entry.lemma === lemma)?.entry, [senses, lemma]);
  const [remoteEntry, setRemoteEntry] = useState<Entry | null | undefined>(undefined);
  const [requested, setRequested] = useState<string | null>(null);
  // Not reaching the dictionary is not the same as a word that isn't in it.
  const [offline, setOffline] = useState(false);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    if (!ready || local) return;
    setOffline(!navigator.onLine);
    if (!navigator.onLine) return;
    remote.lookupWord(lemma).then(setRemoteEntry).catch(() => setOffline(true));
  }, [ready, local, lemma, tries]);

  // Not a word of its own: perhaps a form of one ("went"), or a spelling mistake.
  const [other, setOther] = useState<{ bases: string[]; near: string[] } | null>(null);
  const missing = ready && !local && remoteEntry === null;
  useEffect(() => {
    if (!missing) return;
    let live = true;
    void (async () => {
      const bases = (await remote.wordsFor([lemma]).catch(() => [])).filter((w) => w !== lemma);
      const near = bases.length ? [] : await remote.nearWords(lemma).catch(() => []);
      if (live) setOther({ bases, near });
    })();
    return () => {
      live = false;
    };
  }, [missing, lemma]);

  // Back to the list this word was found in.
  const [from, setFrom] = useState("");
  useEffect(() => {
    try {
      setFrom(sessionStorage.getItem(LAST_SEARCH) ?? "");
    } catch {
      // Private mode: an empty search box.
    }
  }, []);

  if (ready && !local && offline)
    return (
      <PondPage title={<Word>{spell(lemma)}</Word>} note="The word didn’t open. Check your connection." back={{ href: "/search", label: "Dictionary" }} spot={LENS} max={720}>
        <button type="button" className="btn btn-primary press" onClick={() => setTries((n) => n + 1)}>
          Try again
        </button>
      </PondPage>
    );
  if (!ready || (!local && remoteEntry === undefined) || (missing && !other)) return <Loading />;
  const entry = local ?? remoteEntry;
  const back = { href: from ? `/search?q=${encodeURIComponent(from)}` : "/search", label: "Dictionary" };

  const line = entry ? [entry.ipa, entry.pos && (POS_LABEL[entry.pos] ?? entry.pos), entry.cefr].filter(Boolean).join(", ") : null;

  if (!entry)
    return (
      <PondPage
        title={<Word>{spell(lemma)}</Word>}
        note={other?.bases.length ? "This is a form of another word." : "This word isn’t in the dictionary yet."}
        back={back}
        spot={LENS}
        max={720}
      >
        {other && (other.bases.length > 0 || other.near.length > 0) && (
          <section className="mb-8">
            <h2 className={POND_H2}>{other.bases.length ? "Look at" : "Did you mean"}</h2>
            <ul className="mt-3 flex flex-wrap gap-2.5">
              {(other.bases.length ? other.bases : other.near).map((w) => (
                <li key={w}>
                  <Link href={`/w/${encodeURIComponent(w)}`} className="press inline-flex min-h-[54px] items-center gap-2 rounded-2xl bg-hl px-5 font-show text-[22px] font-bold text-[#15171e]">
                    {spell(w)} <Icon name="arrow" size={18} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        {user && !other?.bases.length ? (
          requested ? (
            <Note role="status">{requested}</Note>
          ) : (
            <button
              type="button"
              className={`btn press ${other?.near.length ? "btn-ghost" : "btn-primary"}`}
              onClick={async () => {
                const r = await remote.requestWord(lemma).catch(() => "offline");
                setRequested(r === "queued" ? "Added to the list. It will show up here once the entry is written and checked." : "The request couldn't be sent right now.");
              }}
            >
              Ask to add it to the dictionary
            </button>
          )
        ) : (
          <Link href="/search" className={`btn press ${other?.bases.length || other?.near.length ? "btn-ghost" : "btn-primary"}`}>
            Look for another word
          </Link>
        )}
      </PondPage>
    );

  return (
    <PondPage title={<Word>{spell(entry.lemma, entry.senses.length === 1 ? entry.senses[0].tr : undefined)}</Word>} note={line} back={back} spot={LENS} max={720}>
      <div className="flex flex-col gap-9">
        <EntryView entry={entry} page />

      {entry.senses.some((s) => cards.has(cardKey(s.id, "recognize"))) && (
        <section>
          <h2 className={POND_H2}>Where you are with this word</h2>
          {entry.senses.map((s) => {
            const lv = senseLevel(cards, s.id, s.hasRecall);
            const facets = facetsFor(s.hasRecall);
            const step = ladderStep(cards, s.id, s.hasRecall);
            return (
              <div key={s.id} className="mt-4">
                <div className="flex items-baseline justify-between gap-3">
                  <p lang={entry.senses.length > 1 ? "tr" : undefined} className="min-w-0 truncate text-[15px]">{entry.senses.length > 1 ? s.tr : LEVEL_LABEL[lv]}</p>
                  {entry.senses.length > 1 && <span className="shrink-0 text-[13px] text-mute">{LEVEL_LABEL[lv]}</span>}
                </div>
                <div className="mt-2 flex gap-1" role="img" aria-label={`${step} of ${facets.length} steps open`}>
                  {facets.map((f, i) => (
                    <span key={f} className={`h-1.5 flex-1 rounded-full ${i < step ? "bg-co" : "bg-soft"}`} />
                  ))}
                </div>
                <ul className="mt-3 flex flex-col gap-1.5 text-[14px]">
                  {facets.map((f) => {
                    const c = cards.get(cardKey(s.id, f));
                    return (
                      <li key={f} className="flex items-baseline justify-between gap-3">
                        <span className="min-w-0 text-mute">{FACET_LABEL[f]}</span>
                        <span className="shrink-0 font-semibold">{c ? days(c.card.stability ?? 0) : "Up next"}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </section>
      )}

      <ReportButton senseId={entry.senses[0].id} />
      </div>
    </PondPage>
  );
}

/** The word as the page's title; a long one gets smaller letters, so it stays on one line on a phone. */
function Word({ children }: { children: string }) {
  return <span className={`block break-words pb-1 ${children.length > 14 ? "max-md:text-[30px]" : children.length > 11 ? "max-md:text-[36px]" : ""}`}>{children}</span>;
}
