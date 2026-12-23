"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { POS_LABEL, type Entry } from "@/lib/content/types";
import { facetsFor, ladderStep, senseLevel } from "@/lib/engine/facets";
import { cardKey } from "@/lib/engine/types";
import { useLearner } from "@/lib/store/LearnerProvider";
import * as remote from "@/lib/store/remote";
import { EntryView } from "../../ui/EntryView";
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

  useEffect(() => {
    if (!ready || local) return;
    remote.lookupWord(lemma).then(setRemoteEntry).catch(() => setRemoteEntry(null));
  }, [ready, local, lemma]);

  if (!ready || (!local && remoteEntry === undefined)) return <Loading />;
  const entry = local ?? remoteEntry;

  const line = entry ? [entry.ipa, entry.pos && (POS_LABEL[entry.pos] ?? entry.pos), entry.cefr].filter(Boolean).join(", ") : null;

  if (!entry)
    return (
      <PondPage title={<Word>{lemma}</Word>} note="This word isn’t in the dictionary yet." back={{ href: "/search", label: "Dictionary" }} spot={LENS} max={720}>
        {user ? (
          requested ? (
            <Note role="status">{requested}</Note>
          ) : (
            <button
              type="button"
              className="btn btn-primary self-start"
              onClick={async () => {
                const r = await remote.requestWord(lemma).catch(() => "offline");
                setRequested(r === "queued" ? "Added to the list. It will show up here once the entry is written and checked." : "The request couldn't be sent right now.");
              }}
            >
              Ask to add it to the dictionary
            </button>
          )
        ) : (
          <Link href="/search" className="btn btn-primary press">
            Look for another word
          </Link>
        )}
      </PondPage>
    );

  return (
    <PondPage title={<Word>{entry.lemma}</Word>} note={line} back={{ href: "/search", label: "Dictionary" }} spot={LENS} max={720}>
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
