"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ladderStep } from "@/lib/engine/facets";
import { isScreeningReview } from "@/lib/engine/assessment";
import { useLearner } from "@/lib/store/LearnerProvider";
import { Icon } from "./ui/Icon";
import { Onboarding } from "./ui/Onboarding";
import { Loading } from "./ui/Loading";
import { quickReviewHref, useRoundSize } from "./drill/source";
import { CountUp } from "./ui/CountUp";

const DAYS = ["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"];

function dayKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export default function TodayPage() {
  const { ready, settings, plan, reviews, packs, cards, today, error, keepGoing } = useLearner();
  const router = useRouter();
  const [going, setGoing] = useState(false);
  const roundSize = useRoundSize();
  const full = useMemo(() => (ready && settings.onboarded ? plan("full") : null), [ready, settings.onboarded, plan]);

  const week = useMemo(() => {
    const studied = new Set(reviews.filter((r) => !isScreeningReview(r)).map((r) => dayKey(new Date(r.reviewedAt))));
    const now = new Date();
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    let streak = 0;
    const s = new Date(now);
    if (!studied.has(dayKey(s))) s.setDate(s.getDate() - 1);
    while (studied.has(dayKey(s))) {
      streak++;
      s.setDate(s.getDate() - 1);
    }
    const days = DAYS.map((label, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return { label, done: studied.has(dayKey(d)), isToday: dayKey(d) === dayKey(now), future: d > now };
    });
    return { days, streak };
  }, [reviews]);

  if (!ready) return <Loading />;
  if (error) return <p className="text-bad">{error}</p>;
  if (!settings.onboarded) return <Onboarding />;
  if (!full) return null;

  const total = full.items.filter((i) => i.kind === "question" || i.kind === "verification").length;
  const doneToday = today.reviewsDone + today.newDone;
  const activePacks = packs.filter((p) => settings.activePackIds.includes(p.id));
  const weekDone = week.days.filter((d) => d.done).length;
  const hour = new Date().getHours();
  const hello = hour < 5 ? "İyi geceler" : hour < 12 ? "Günaydın" : hour < 18 ? "İyi günler" : "İyi akşamlar";
  let steps = 0;
  let senseCount = 0;
  for (const p of activePacks) {
    const recall = new Map(p.entries.flatMap((e) => e.senses.map((s) => [s.id, s.hasRecall] as const)));
    for (const id of p.senseIds) {
      steps += ladderStep(cards, id, recall.get(id) ?? true);
      senseCount++;
    }
  }
  const packPct = senseCount ? Math.round((steps / (senseCount * 4)) * 100) : 0;

  const reviewsLeft = full.items.filter((i) => i.kind === "verification" || (i.kind === "question" && !i.isNew)).length;
  const newLeft = full.items.filter((i) => i.kind === "intro").length;

  return (
    <div className="stagger flex flex-col gap-4">
      <h1 className="sr-only">Bugün</h1>

      <header className="flex items-center gap-3 px-1 pt-1">
        <div className="min-w-0 flex-1">
          <p className="font-serif text-[24px] font-bold leading-tight">{hello}</p>
          <p className="text-[14px] text-mute">{new Date().toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" })}</p>
        </div>
        {week.streak > 0 && (
          <span className="chip shrink-0 gap-1 font-semibold" role="img" aria-label={`${week.streak} gün üst üste`}>
            <Icon name="bolt" size={15} className="text-co" />
            {week.streak} gün
          </span>
        )}
      </header>

      {full.catchUpActive && (
        <div className="rounded-2xl bg-warnbg px-5 py-4 text-warn">
          <p className="font-semibold">Biraz ara vermişsin, sorun değil.</p>
          <p className="mt-1 text-[15px]">
            {full.dueTotal} tekrar birikmiş, yaklaşık {full.daysToClear} günde biter. O zamana kadar yeni kelime gelmez.
          </p>
        </div>
      )}

      <section className="relative overflow-hidden rounded-3xl bg-co p-5 text-white dark:text-paper md:p-7">
        <div className="relative">
          {total > 0 ? (
            <>
              <p className="text-[15px] opacity-90">Bugünkü oturum</p>
              <div className="mt-2 flex items-end justify-between gap-4">
                <span className="font-serif text-[68px] font-bold leading-none tabular-nums"><CountUp value={total} /></span>
                <span className="pb-1 text-right text-[15px] leading-snug">
                  {reviewsLeft} tekrar
                  <br />
                  {newLeft} yeni kelime
                </span>
              </div>
              <Link href="/study" className="press btn btn-hl sheen mt-5 w-full text-[17px]">
                Başla <Icon name="arrow" size={20} />
              </Link>
            </>
          ) : full.limitReached ? (
            <>
              <p className="text-[15px] opacity-90">Bugünkü oturum</p>
              <p className="mt-2 font-serif text-[32px] font-bold leading-tight">Bugünlük hedefini tamamladın.</p>
              <p className="mt-2 text-[15px] opacity-90">
                {today.newDone > 0 ? `Bugün ${today.newDone} yeni kelime öğrendin. ` : ""}Yarın yenileri gelir.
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
                Yine de devam et
              </button>
            </>
          ) : (
            <>
              <p className="text-[15px] opacity-90">Bugünkü oturum</p>
              <p className="mt-2 font-serif text-[32px] font-bold leading-tight">Bugünlük hepsi bu.</p>
              {doneToday > 0 && <p className="mt-2 text-[15px] opacity-90">Bugün {doneToday} soru çözdün.</p>}
              <Link href="/practice" className="press btn btn-hl mt-5 w-full">
                Pratik yap
              </Link>
            </>
          )}
        </div>
      </section>

      {packs.length > 0 && (
        <Link href={quickReviewHref()} className="press tap card flex min-h-[64px] items-center gap-3 px-4 py-3 hover:border-co">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-hl text-[#1a1a1a]">
            <Icon name="bolt" size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Hızlı tekrar</span>
            <span className="block text-[14px] text-mute">En zorlandığın kelimelerden {roundSize} soru</span>
          </span>
          <Icon name="arrow" size={18} className="shrink-0 text-mute" />
        </Link>
      )}

      <section className="card px-5 py-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold">Bu hafta</h2>
          <span className="text-[14px] text-mute">{weekDone} / 7 gün</span>
        </div>
        <div className="mt-3 grid grid-cols-7 gap-1.5">
          {week.days.map((d, i) => (
            <div key={d.label} className="flex flex-col items-center gap-1">
              <span
                className={`h-9 w-full rounded-lg ${d.done ? "fill-y bg-co" : d.isToday ? "border-2 border-co" : "bg-soft"}`}
                style={d.done ? { animationDelay: `${200 + i * 50}ms` } : undefined}
                role="img"
                aria-label={`${d.label}: ${d.done ? "çalışıldı" : "çalışılmadı"}`}
              />
              <span className={`text-[12px] ${d.isToday ? "font-semibold text-ink" : "text-mute"}`}>{d.label}</span>
            </div>
          ))}
        </div>
      </section>

      {activePacks.length > 0 && (
        <Link href="/packs" className="press tap card block px-5 py-4 hover:border-co">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-semibold">{activePacks.length === 1 ? activePacks[0].name : `${activePacks.length} paket çalışmada`}</h2>
            <span className="text-[14px] tabular-nums text-mute">%{packPct}</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-soft">
            <div className="fill-x h-full rounded-full bg-co" style={{ width: `${packPct}%` }} />
          </div>
        </Link>
      )}
    </div>
  );
}
