"use client";

import { spell } from "@/lib/content/spell";
import { useRouter } from "next/navigation";
import { checkDue } from "@/lib/store/checks";
import { useEffect, useMemo, useState } from "react";
import { isScreeningReview } from "@/lib/engine/assessment";
import { useLearner } from "@/lib/store/LearnerProvider";
import { Onboarding } from "./ui/Onboarding";
import { userName } from "./ui/Avatar";
import { NameModal } from "./ui/setup/NameModal";
import { Loading } from "./ui/Loading";
import { Note } from "./ui/Note";
import { quickReviewHref, useRoundSize } from "./drill/source";
import { skyAt } from "@/lib/meadow";
import { createScheduler } from "@/lib/engine/scheduler";
import { cardKey } from "@/lib/engine/types";
import { isDark, useSky } from "./ui/pond/useSky";
import { PondHome } from "./ui/home/PondHome";
import { MoreToDo, WeekRow, WordList, type HomeWord, type WeekDay } from "./ui/home/HomeSections";
import { HomeTour } from "./ui/tour/Tour";

/** "1 day", "3 days": the home page is in English. */
function count(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

/** The day the name window was closed without a name (local storage). */
const NAME_LATER = "mimo.nameLater";

function dayKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export default function TodayPage() {
  const { ready, settings, plan, reviews, packs, today, error, keepGoing, setupChecked, user, nameChecked, saveName, cards, senses } = useLearner();
  const [showCheck, setShowCheck] = useState(false);
  useEffect(() => {
    // Meanings already started: the monthly check is offered once there are enough.
    const started = new Set([...cards.values()].map((c) => c.senseId)).size;
    setShowCheck(checkDue(started));
  }, [cards]);
  // Closed without an answer: it asks again another day, not on every visit to this page.
  const [askLater, setAskLater] = useState(true);
  useEffect(() => {
    try {
      setAskLater(localStorage.getItem(NAME_LATER) === dayKey(new Date()));
    } catch {
      setAskLater(false);
    }
  }, []);
  const router = useRouter();
  const now = useSky();
  const [going, setGoing] = useState(false);
  const roundSize = useRoundSize();
  const full = useMemo(() => (ready && settings.onboarded ? plan("full") : null), [ready, settings.onboarded, plan]);

  const week = useMemo(() => {
    const studied = new Set(reviews.filter((r) => !isScreeningReview(r)).map((r) => dayKey(new Date(r.reviewedAt))));
    const now = new Date();
    let streak = 0;
    const s = new Date(now);
    if (!studied.has(dayKey(s))) s.setDate(s.getDate() - 1);
    while (studied.has(dayKey(s))) {
      streak++;
      s.setDate(s.getDate() - 1);
    }
    // Monday to Sunday of this week.
    const days: WeekDay[] = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + i);
      const isToday = dayKey(d) === dayKey(now);
      return { today: isToday, state: studied.has(dayKey(d)) ? "done" : isToday || d > now ? "ahead" : "missed" };
    });
    return { streak, days };
  }, [reviews]);

  // The words of today's reviews, the closest to being forgotten first; with none, the newest words.
  const words = useMemo(() => {
    const started = new Set<string>();
    for (const { senseId } of cards.values()) {
      const info = senses.get(senseId);
      if (info) started.add(info.entry.lemma);
    }
    // When each word was first answered, to find the ones learned last.
    const first = new Map<string, HomeWord & { at: string }>();
    for (const x of reviews) {
      const info = senses.get(x.senseId);
      if (!info || isScreeningReview(x) || !started.has(info.entry.lemma)) continue;
      const had = first.get(info.entry.lemma);
      if (!had || x.reviewedAt < had.at) first.set(info.entry.lemma, { id: x.senseId, word: spell(info.entry.lemma, info.sense.tr), tr: info.sense.tr, memory: null, at: x.reviewedAt });
    }
    const scheduler = createScheduler();
    const now = new Date();
    const weak = new Map<string, HomeWord & { memory: number }>();
    for (const i of full?.items ?? []) {
      if (i.kind !== "question" || i.isNew || i.recap) continue;
      const info = senses.get(i.senseId);
      // A facet that opens today has no memory of its own yet, so the word isn't fading.
      const own = cards.get(cardKey(i.senseId, i.facet));
      if (!info || !own?.card.last_review) continue;
      const memory = scheduler.get_retrievability(own.card, now, false) as number;
      // Answered a moment ago and asked again soon: that word is fresh.
      if (memory > 0.95) continue;
      const had = weak.get(info.entry.lemma);
      if (!had || memory < had.memory) weak.set(info.entry.lemma, { id: i.senseId, word: spell(info.entry.lemma, info.sense.tr), tr: info.sense.tr, memory });
    }
    const fading = [...weak.values()].sort((a, b) => a.memory - b.memory).slice(0, 3);
    return { started: started.size, weak: weak.size, fading, newest: [...first.values()].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 3) };
  }, [cards, senses, full, reviews]);

  if (!ready) return <Loading label="Loading" />;
  if (error) return <p className="text-bad">{error}</p>;
  if (!settings.onboarded) return setupChecked ? <Onboarding /> : <Loading label="Loading" />;
  // Someone set up before names were asked, or an account without a name: ask once.
  const ask = nameChecked && !settings.name && !askLater ? <NameModal onSave={(n) => void saveName(n)} onClose={() => {
        setAskLater(true);
        try {
          localStorage.setItem(NAME_LATER, dayKey(new Date()));
        } catch {
          // Private mode: it asks again on the next visit.
        }
      }}
    /> : null;
  if (!full) return ask;

  const total = full.items.filter((i) => i.kind === "question" || i.kind === "verification").length;
  const doneToday = today.reviewsDone + today.newDone;
  const hour = new Date().getHours();
  const name = settings.name ?? userName(user)?.split(/\s+/)[0];
  const sky = now ?? skyAt(hour);
  const dark = isDark(sky);
  const hello = hour >= 5 && hour < 12 ? "Good morning" : hour >= 12 && hour < 18 ? "Good afternoon" : "Good evening";

  // A new word's written recap belongs to the new word, not to the reviews.
  const reviewsLeft = full.items.filter((i) => i.kind === "verification" || (i.kind === "question" && !i.isNew && !i.recap)).length;
  const newLeft = full.items.filter((i) => i.kind === "intro").length;

  const answered = doneToday > 0 ? `${count(doneToday, "question")} done. ` : "";
  const line =
    words.weak > 0
      ? answered
        ? `${answered}${count(words.weak, "word")} ${words.weak === 1 ? "is" : "are"} still ${dark ? "losing light" : "losing air"}.`
        : `${count(words.weak, "word")} ${words.weak === 1 ? (dark ? "is losing light. Make it shine." : "is losing air. Lift it up.") : dark ? "are losing light. Make them shine." : "are losing air. Lift them up."}`
      : reviewsLeft > 0
        ? `${answered}${count(reviewsLeft, "review")} ${reviewsLeft === 1 ? "is" : "are"} waiting for you.`
        : newLeft > 0
          ? `${answered}${count(newLeft, "new word")} ${newLeft === 1 ? "is" : "are"} ready to ${dark ? "shine" : "fly"}.`
          : total > 0
            ? `${answered}${count(total, "question")} ${total === 1 ? "is" : "are"} waiting for you.`
            : full.limitReached
              ? `You reached today’s goal. ${today.newDone > 0 ? `${count(today.newDone, "new word")} today!` : "New words come tomorrow."}`
              : doneToday > 0
                ? `${answered}See you tomorrow!`
                : "Nothing is waiting now. Come back tomorrow.";

  return (
    <div lang="en" className="relative flex flex-col">
      {ask}
      <PondHome
        sky={sky}
        hello={hello}
        name={name}
        line={line}
        fading={words.fading.map((w) => w.word)}
        weak={words.weak}
        reviewsLeft={reviewsLeft}
        newLeft={newLeft}
        started={words.started}
        action={total > 0 ? "start" : full.limitReached ? "more" : "practice"}
        going={going}
        onKeepGoing={async () => {
          setGoing(true);
          await keepGoing();
          router.push("/study");
        }}
      >
        {full.catchUpActive && (
          <div className="px-4 pt-8 text-ink md:px-11">
            <Note tone="warn" title="Welcome back">
              {count(full.dueTotal, "review")} have piled up while you were away. You’ll clear them in about {count(full.daysToClear, "day")}, and new words are paused until then.
            </Note>
          </div>
        )}

        <div className="grid gap-x-12 gap-y-9 px-[22px] pb-9 pt-11 md:grid-cols-2 md:px-8 md:pt-14 lg:px-11 xl:grid-cols-[1fr_1.1fr_1fr]">
          <WeekRow streak={week.streak} days={week.days} />
          <WordList words={words.fading.length ? words.fading : words.newest} fading={words.fading.length > 0} />
          <MoreToDo quickHref={quickReviewHref()} roundSize={Math.min(roundSize, words.started)} showQuick={packs.length > 0 && reviews.some((r) => !isScreeningReview(r))} showCheck={showCheck} />
        </div>
      </PondHome>
      <HomeTour />
    </div>
  );
}
