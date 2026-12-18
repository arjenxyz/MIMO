"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { isScreeningReview } from "@/lib/engine/assessment";
import { useLearner } from "@/lib/store/LearnerProvider";
import { Icon } from "./ui/Icon";
import { Onboarding } from "./ui/Onboarding";
import { Loading } from "./ui/Loading";
import { Note } from "./ui/Note";
import { quickReviewHref, useRoundSize } from "./drill/source";
import { CountUp } from "./ui/CountUp";
import { PageHero } from "./ui/PageHero";
import { Marker } from "./ui/Scribble";
import { CardsSpot, QuickSpot, TodayArt } from "./ui/art/Art";
import { TourGate } from "./ui/tour/Tour";
import { HomeFooter } from "./ui/HomeFooter";


/** "1 day", "3 days": the home page is in English. */
function count(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

function dayKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export default function TodayPage() {
  const { ready, settings, plan, reviews, packs, today, error, keepGoing, setupChecked } = useLearner();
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
  if (!full) return null;

  const total = full.items.filter((i) => i.kind === "question" || i.kind === "verification").length;
  const doneToday = today.reviewsDone + today.newDone;
  const hour = new Date().getHours();
  const hello = hour >= 5 && hour < 12 ? "Good morning" : hour >= 12 && hour < 18 ? "Good afternoon" : "Good evening";

  const reviewsLeft = full.items.filter((i) => i.kind === "verification" || (i.kind === "question" && !i.isNew)).length;
  const newLeft = full.items.filter((i) => i.kind === "intro").length;

  return (
    <div lang="en" className="stagger flex flex-col gap-4">
      <PageHero
        label={new Date().toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long" })}
        title={<>{hello.split(" ")[0]} <Marker delay={400}>{hello.split(" ")[1]}</Marker></>}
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

      <section data-tour="session" className="relative overflow-hidden rounded-3xl bg-co p-5 text-white dark:text-paper md:p-7">
        <div className="relative">
          {total > 0 ? (
            <>
              <p className="text-[15px] opacity-90">Today’s session</p>
              <div className="mt-2 flex items-end justify-between gap-4">
                <span className="font-serif text-[68px] font-bold leading-none tabular-nums"><CountUp value={total} /></span>
                <span className="pb-1 text-right text-[15px] leading-snug">
                  {count(reviewsLeft, "review")}
                  <br />
                  {count(newLeft, "new word")}
                </span>
              </div>
              <Link href="/study" className="press btn btn-hl sheen mt-5 w-full text-[17px]">
                Start <Icon name="arrow" size={20} />
              </Link>
            </>
          ) : full.limitReached ? (
            <>
              <p className="text-[15px] opacity-90">Today’s session</p>
              <p className="mt-2 font-serif text-[32px] font-bold leading-tight">You’ve reached today’s goal.</p>
              <p className="mt-2 text-[15px] opacity-90">
                {today.newDone > 0 ? `You learned ${count(today.newDone, "new word")} today. ` : ""}New ones come tomorrow.
              </p>
              <button
                type="button"
                disabled={going}
                onClick={async () => {
                  setGoing(true);
                  await keepGoing();
                  router.push("/study");
                }}
                className="press btn btn-hl mt-5 w-full"
              >
                Keep going
              </button>
            </>
          ) : (
            <>
              <p className="text-[15px] opacity-90">Today’s session</p>
              <p className="mt-2 font-serif text-[32px] font-bold leading-tight">That’s all for today.</p>
              {doneToday > 0 && <p className="mt-2 text-[15px] opacity-90">You answered {count(doneToday, "question")} today.</p>}
              <Link href="/practice" className="press btn btn-hl mt-5 w-full">
                Practice
              </Link>
            </>
          )}
        </div>
      </section>

      {packs.length > 0 && (
        <Link data-tour="quick" href={quickReviewHref()} className="press tap card flex min-h-[64px] items-center gap-3 px-4 py-3 hover:border-co">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-hl/40">
            <QuickSpot className="h-10 w-10" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Quick review</span>
            <span className="block text-[14px] text-mute">{roundSize} questions on the words you find hardest</span>
          </span>
          <Icon name="arrow" size={18} className="shrink-0 text-mute" />
        </Link>
      )}

      <Link href="/taboo" className="press tap card flex min-h-[64px] items-center gap-3 px-4 py-3 hover:border-co">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-soft">
            <CardsSpot className="h-10 w-10" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Taboo</span>
            <span className="block text-[14px] text-mute">A word game for teams in class, on one device</span>
          </span>
          <Icon name="arrow" size={18} className="shrink-0 text-mute" />
        </Link>

      <HomeFooter />
      <TourGate />
    </div>
  );
}
