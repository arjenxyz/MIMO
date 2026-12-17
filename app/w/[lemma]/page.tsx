"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { Entry } from "@/lib/content/types";
import { facetsFor, ladderStep, senseLevel } from "@/lib/engine/facets";
import { cardKey } from "@/lib/engine/types";
import { useLearner } from "@/lib/store/LearnerProvider";
import * as remote from "@/lib/store/remote";
import { EntryView } from "../../ui/EntryView";
import { Note } from "../../ui/Note";
import { Icon } from "../../ui/Icon";
import { Loading } from "../../ui/Loading";
import { ReportButton } from "../../ui/ReportButton";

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
  const router = useRouter();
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

  if (!entry)
    return (
      <div className="flex flex-col gap-4 pop">
        <h1 className="headword text-[36px]">{lemma}</h1>
        <p className="text-mute">This word isn&apos;t in the dictionary yet.</p>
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
        ) : null}
      </div>
    );

  return (
    <div className="flex flex-col gap-6 pop">
      <button type="button" onClick={() => (window.history.length > 1 ? router.back() : router.push("/search"))} className="tap inline-flex min-h-[40px] items-center gap-1 self-start text-[15px] text-mute hover:text-ink">
        <Icon name="back" size={18} /> Back
      </button>
      <EntryView entry={entry} page />

      {entry.senses.some((s) => cards.has(cardKey(s.id, "recognize"))) && (
        <section className="card p-5">
          <h2 className="font-semibold">Where you are with this word</h2>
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
  );
}
