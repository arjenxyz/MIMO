"use client";

import { useRouter } from "next/navigation";
import { checkDue } from "@/lib/store/checks";
import { useEffect, useMemo, useState } from "react";
import { isScreeningReview } from "@/lib/engine/assessment";
import { useLearner } from "@/lib/store/LearnerProvider";
import { Icon } from "./ui/Icon";
import { Onboarding } from "./ui/Onboarding";
import { userName } from "./ui/Avatar";
import { NameModal } from "./ui/setup/NameModal";
import { Loading } from "./ui/Loading";
import { Note } from "./ui/Note";
import { quickReviewHref, useRoundSize } from "./drill/source";
import { PageHero } from "./ui/PageHero";
import { Marker } from "./ui/Scribble";
import { TodayArt } from "./ui/art/Art";
import { HomeCards, SessionCard } from "./ui/home/SessionCard";
import { HomeTour } from "./ui/tour/Tour";
import { HomeFooter } from "./ui/HomeFooter";


/** "1 day", "3 days": the home page is in English. */
function count(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

function dayKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export default function TodayPage() {
  const { ready, settings, plan, reviews, packs, today, error, keepGoing, setupChecked, user, nameChecked, saveName, cards } = useLearner();
  const [showCheck, setShowCheck] = useState(false);
  useEffect(() => {
    // Meanings already started: the monthly check is offered once there are enough.
    const started = new Set([...cards.values()].map((c) => c.senseId)).size;
    setShowCheck(checkDue(started));
  }, [cards]);
  const [askLater, setAskLater] = useState(false);
  const router = useRouter();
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
    return { streak };
  }, [reviews]);

  if (!ready) return <Loading label="Loading" />;
  if (error) return <p className="text-bad">{error}</p>;
  if (!settings.onboarded) return setupChecked ? <Onboarding /> : <Loading label="Loading" />;
  // Someone set up before names were asked, or an account without a name: ask once.
  const ask = nameChecked && !settings.name && !askLater ? <NameModal onSave={(n) => void saveName(n)} onClose={() => setAskLater(true)} /> : null;
  if (!full) return ask;

  const total = full.items.filter((i) => i.kind === "question" || i.kind === "verification").length;
  const doneToday = today.reviewsDone + today.newDone;
  const hour = new Date().getHours();
  const name = settings.name ?? userName(user)?.split(/\s+/)[0];
  const hello = hour >= 5 && hour < 12 ? "Good morning" : hour >= 12 && hour < 18 ? "Good afternoon" : "Good evening";

  // A new word's written recap belongs to the new word, not to the reviews.
  const reviewsLeft = full.items.filter((i) => i.kind === "verification" || (i.kind === "question" && !i.isNew && !i.recap)).length;
  const newLeft = full.items.filter((i) => i.kind === "intro").length;

  return (
    <div lang="en" className="stagger flex flex-col gap-4">
      {ask}
      <PageHero
        label={new Date().toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long" })}
        title={
          <>
            {hello.split(" ")[0]} <Marker delay={400}>{hello.split(" ")[1]}</Marker>
            {name && <span className="break-words">, {name}</span>}
          </>
        }
        art={<TodayArt night={hour < 6 || hour >= 19} className="w-full" />}
      >
        {week.streak > 0 ? (
          <span className="chip gap-1 font-semibold text-ink" role="img" aria-label={`${count(week.streak, "day")} in a row`}>
            <Icon name="bolt" size={15} className="text-co" />
            {count(week.streak, "day")} in a row
          </span>
        ) : (
          "A few words a day adds up."
        )}
      </PageHero>

      {full.catchUpActive && (
        <Note tone="warn" title="Welcome back">
          {count(full.dueTotal, "review")} have piled up while you were away. You’ll clear them in about {count(full.daysToClear, "day")}, and new words are paused until then.
        </Note>
      )}

      <SessionCard
        total={total}
        reviewsLeft={reviewsLeft}
        newLeft={newLeft}
        doneToday={doneToday}
        newDoneToday={today.newDone}
        limitReached={full.limitReached}
        going={going}
        onKeepGoing={async () => {
          setGoing(true);
          await keepGoing();
          router.push("/study");
        }}
      />

      <HomeCards quickHref={quickReviewHref()} roundSize={roundSize} showQuick={packs.length > 0 && reviews.some((r) => !isScreeningReview(r))} showCheck={showCheck} />

      <HomeFooter />
      <HomeTour />
    </div>
  );
}
