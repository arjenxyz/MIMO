"use client";

import { useEffect, useState } from "react";
import { useLearner } from "@/lib/store/LearnerProvider";
import { clearDraft, loadDraft } from "@/lib/store/draft";
import { filterDeck, isTabooGame, type TabooGame } from "@/lib/engine/taboo";
import { DECK, DRAFT_KEY, DRAFT_NAME } from "@/lib/taboo/shared";
import { POND_H2, PondPage } from "@/app/ui/pond/PondPage";
import { CARDS } from "@/lib/pondSpots";

/** An unfinished game on this device, if there is one. */
export function useSavedGame() {
  const { deviceId } = useLearner();
  const [saved, setSaved] = useState<TabooGame | null>(null);

  useEffect(() => {
    if (!deviceId) return;
    const d = loadDraft(DRAFT_NAME, DRAFT_KEY, deviceId, (v): v is TabooGame => {
      if (!v || typeof v !== "object") return false;
      const settings = (v as TabooGame).settings;
      return !!settings && isTabooGame(v, filterDeck(DECK, settings).length);
    });
    setSaved(d && d.data.phase !== "over" ? d.data : null);
  }, [deviceId]);

  const discard = () => {
    clearDraft(DRAFT_NAME);
    setSaved(null);
  };

  return { saved, discard };
}

/** A Taboo sub-page: the title on the pond, with a way back to the Taboo home. */
export function SubPage({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <PondPage title={title} note={note} back={{ href: "/taboo", label: "Taboo" }} spot={CARDS} max={860}>
      <div lang="en" className="flex flex-col gap-10">
        {children}
      </div>
    </PondPage>
  );
}

/** A heading, numbered when the page is a list of steps. */
export function HandHead({ id, children, note }: { id?: string; children: React.ReactNode; note?: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 id={id} className={POND_H2}>
        {children}
      </h2>
      {note && <span className="text-[15px] leading-none text-mute">{note}</span>}
    </div>
  );
}

/** Example cards from the deck, shown one after another. */
const DEMO = ["dog", "birthday", "football", "apple"]
  .map((w) => DECK.find((c) => c.w === w))
  .filter((c): c is (typeof DECK)[number] => !!c);

export function DemoCard() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (DEMO.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setI((n) => (n + 1) % DEMO.length), 3200);
    return () => window.clearInterval(id);
  }, []);
  const card = DEMO[i];
  if (!card) return null;
  return (
    <figure className="relative mx-auto w-full max-w-[260px]" aria-label={`Example card: ${card.w}`}>
      <span className="tb-stack absolute inset-0 rounded-[24px] border border-line bg-soft" aria-hidden="true" />
      <div key={card.w} className="tb-demo tb-panel relative flex flex-col items-center px-5 pb-5 pt-5 text-center" aria-hidden="true">
        <span className="text-[15px] first-letter:uppercase leading-none text-co">Say this</span>
        <span className="headword mt-2 text-[34px] leading-none">{card.w}</span>
        <span className="my-3 w-full border-t border-dashed border-line" />
        <span className="text-[15px] first-letter:uppercase leading-none text-bad">Don&apos;t say</span>
        <span className="mt-1.5 flex flex-col text-[16px] leading-snug">
          {card.t.map((t, j) => (
            <span key={t} className="tb-word" style={{ animationDelay: `${120 + j * 60}ms` }}>
              {t}
            </span>
          ))}
        </span>
      </div>
      <figcaption className="mt-4 flex justify-center gap-1.5" aria-hidden="true">
        {DEMO.map((c, j) => (
          <span key={c.w} className={`h-1.5 rounded-full transition-all duration-300 ${j === i ? "w-5 bg-co" : "w-1.5 bg-line"}`} />
        ))}
      </figcaption>
    </figure>
  );
}
