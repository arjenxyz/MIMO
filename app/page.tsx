"use client";

import Link from "next/link";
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
import { HomeCards, SessionCard } from "./ui/home/SessionCard";
import { HomeTour } from "./ui/tour/Tour";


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

  const reviewsLeft = full.items.filter((i) => i.kind === "verification" || (i.kind === "question" && !i.isNew)).length;
  const newLeft = full.items.filter((i) => i.kind === "intro").length;

  return (
    <div lang="en" className="mx-auto flex w-full max-w-[640px] flex-col gap-4">
      {ask}
      <header className="pt-1">
        <p className="text-[14px] text-mute">{new Date().toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long" })}</p>
        <h1 className="mt-1 break-words font-serif text-[30px] font-normal leading-tight text-ink md:text-[36px]">
          {hello}
          {name && <>, {name}</>}
        </h1>
        <p className="mt-1 flex items-center gap-1.5 text-[14px] text-mute">
          {week.streak > 0 ? (
            <>
              <Icon name="bolt" size={14} className="text-co" />
              {count(week.streak, "day")} in a row
            </>
          ) : (
            "A few words a day adds up."
          )}
        </p>
      </header>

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

      <p className="mt-6 flex items-center justify-center gap-4 text-[14px] text-mute">
        <Link href="/rehber" className="tap inline-flex min-h-[44px] items-center hover:text-ink">
          How MIMO works
        </Link>
        <span aria-hidden="true">·</span>
        <Link href="/about" className="tap inline-flex min-h-[44px] items-center hover:text-ink">
          About
        </Link>
      </p>
      <HomeTour />
    </div>
  );
}
