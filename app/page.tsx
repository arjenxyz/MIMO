"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ladderStep, senseLevel } from "@/lib/engine/facets";
import { LEVEL_CHECK, useLearner } from "@/lib/store/LearnerProvider";
import { Icon } from "./ui/Icon";
import { Onboarding } from "./ui/Onboarding";
import { Loading } from "./ui/Loading";

const DAYS = ["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"];

function dayKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export default function TodayPage() {
  const { ready, settings, plan, reviews, packs, cards, today, error } = useLearner();
  const full = useMemo(() => (ready && settings.onboarded ? plan("full") : null), [ready, settings.onboarded, plan]);

  const week = useMemo(() => {
    const studied = new Set(reviews.filter((r) => r.answer !== LEVEL_CHECK).map((r) => dayKey(new Date(r.reviewedAt))));
    const now = new Date();
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    return DAYS.map((label, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return { label, done: studied.has(dayKey(d)), isToday: dayKey(d) === dayKey(now), future: d > now };
    });
  }, [reviews]);

  if (!ready) return <Loading />;
  if (error) return <p className="text-bad">{error}</p>;
  if (!settings.onboarded) return <Onboarding />;
  if (!full) return null;

  const total = full.items.filter((i) => i.kind === "question").length;
  const doneToday = today.reviewsDone + today.newDone;
  const activePacks = packs.filter((p) => settings.activePackIds.includes(p.id));
  const weekDone = week.filter((d) => d.done).length;

  return (
    <div className="flex flex-col gap-4 pop">
      <h1 className="sr-only">Bugün</h1>

      {full.catchUpActive && (
        <div className="rounded-2xl bg-warnbg px-5 py-4 text-warn">
          <p className="font-semibold">Biraz ara vermişsin, sorun değil.</p>
          <p className="mt-1 text-[15px]">
            {full.dueTotal} tekrar birikmiş. Günde {settings.reviewCap} tekrarla yaklaşık {full.daysToClear} günde biter. Bu sürede yeni kelime eklemiyoruz; önce hâlâ hatırlayabileceğin kelimeler geliyor.
          </p>
        </div>
      )}

      <section className="rounded-2xl bg-co p-5 text-white dark:text-paper md:p-7">
        {total > 0 ? (
          <>
            <p className="text-[15px] opacity-90">Bugünkü oturum</p>
            <div className="mt-2 flex items-end justify-between gap-4">
              <span className="font-serif text-[64px] font-bold leading-none">{total}</span>
              <span className="pb-1 text-right text-[15px] leading-snug">
                {full.items.filter((i) => i.kind === "question" && !i.isNew).length} tekrar
                <br />
                {full.items.filter((i) => i.kind === "intro").length} yeni kelime
              </span>
            </div>
            <p className="mt-2 text-[15px] opacity-90">yaklaşık {Math.max(2, Math.round(total * 0.3))} dakika</p>
            <Link href="/study" className="btn btn-hl mt-5 w-full text-[17px]">
              Başla
            </Link>
          </>
        ) : (
          <>
            <p className="text-[15px] opacity-90">Bugünkü oturum</p>
            <p className="mt-2 font-serif text-[32px] font-bold leading-tight">Bugünlük hepsi bu.</p>
            <p className="mt-2 text-[15px] opacity-90">
              {doneToday > 0 ? `Bugün ${doneToday} soru çözdün. ` : ""}Bir sonraki tekrar zamanı gelince burada görünecek.
            </p>
            <Link href="/practice" className="btn btn-hl mt-5 w-full">
              Pratik yap
            </Link>
          </>
        )}
      </section>

      {total > 0 && (
        <Link href="/study?mode=short" className="tap card flex min-h-[56px] items-center justify-between px-5">
          <span>Sadece 5 dakikam var</span>
          <span className="flex items-center gap-1 font-semibold text-co">
            12 soru <Icon name="arrow" size={18} />
          </span>
        </Link>
      )}

      {packs.length > 0 && (
        <Link href="/drill" className="tap card flex min-h-[56px] items-center justify-between px-5">
          <span className="flex items-center gap-2"><Icon name="bolt" size={18} className="text-co" /> Hızlı tekrar</span>
          <span className="flex items-center gap-1 font-semibold text-co">
            Öğretmeden <Icon name="arrow" size={18} />
          </span>
        </Link>
      )}

      <section className="card px-5 py-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold">Bu hafta</h2>
          <span className="text-[14px] text-mute">{weekDone} / 7 gün</span>
        </div>
        <div className="mt-3 grid grid-cols-7 gap-1.5">
          {week.map((d) => (
            <div key={d.label} className="flex flex-col items-center gap-1">
              <span
                className={`h-8 w-full rounded-md ${d.done ? "bg-co" : d.isToday ? "border-2 border-co" : "bg-soft"}`}
                aria-label={`${d.label}: ${d.done ? "çalışıldı" : "çalışılmadı"}`}
              />
              <span className={`text-[12px] ${d.isToday ? "font-semibold text-ink" : "text-mute"}`}>{d.label}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[14px] text-mute">Seri tutmak zorunda değilsin. Haftada 4–5 gün düzenli çalışmak yeterli.</p>
      </section>

      {activePacks.map((p) => {
        const ids = p.senseIds;
        const hasRecall = (id: string) => p.entries.find((e) => e.senses.some((s) => s.id === id))?.senses.find((s) => s.id === id)?.hasRecall ?? true;
        const started = ids.filter((id) => senseLevel(cards, id, hasRecall(id)) !== "new").length;
        const mastered = ids.filter((id) => senseLevel(cards, id, hasRecall(id)) === "mastered").length;
        const steps = ids.reduce((n, id) => n + ladderStep(cards, id, hasRecall(id)), 0);
        const pct = ids.length ? Math.round((steps / (ids.length * 4)) * 100) : 0;
        return (
          <Link key={p.id} href={`/packs/${encodeURIComponent(p.id)}`} className="tap card block px-5 py-4 hover:border-co">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="truncate font-semibold">{p.name}</h2>
              <span className="text-[14px] tabular-nums text-mute">%{pct}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-soft">
              <div className="h-full rounded-full bg-co" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-2 text-[14px] text-mute">
              {started} / {ids.length} kelime başladı · {mastered} kalıcı
            </p>
          </Link>
        );
      })}
    </div>
  );
}
