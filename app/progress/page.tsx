"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { readChecks, type CheckResult } from "@/lib/store/checks";
import { senseLevel } from "@/lib/engine/facets";
import { FACETS } from "@/lib/engine/types";
import { ASSESSMENT_STATUS_LABEL, isScreeningReview, type AssessmentStatus } from "@/lib/engine/assessment";
import { useLearner } from "@/lib/store/LearnerProvider";
import { oxford, packTitle, quickReviewHref } from "../drill/source";
import { Icon } from "../ui/Icon";
import { Loading } from "../ui/Loading";
import { Marker } from "@/app/ui/Scribble";
import { PageHero } from "@/app/ui/PageHero";
import { ProgressArt } from "@/app/ui/art/Art";

const FACET_LABEL = {
  recognize: "Understanding the English word",
  recall: "Finding the English for the Turkish",
  context: "Choosing the right word in a sentence",
  listen: "Typing what you hear",
} as const;
const WD = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const DAY = 86400000;

function dayKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

const STATES: { id: AssessmentStatus; hint: string; dot: string; bar: string }[] = [
  { id: "known", hint: "Right on different days", dot: "bg-hl", bar: "bg-hl" },
  { id: "review", hint: "Words you said you know, being checked with short questions", dot: "bg-co/60", bar: "bg-white/80 dark:bg-paper/80" },
  { id: "learning", hint: "Words you've started learning", dot: "bg-co", bar: "bg-white/45 dark:bg-paper/45" },
  { id: "new", hint: "Waiting their turn in your packs", dot: "bg-line", bar: "" },
];

export default function ProgressPage() {
  const { ready, reviews, cards, assessment, queue, senses, packs, settings } = useLearner();

  const data = useMemo(() => {
    const answers = reviews.filter((r) => !isScreeningReview(r));
    const now = new Date();

    // A word counts as learned once any of its meanings has been studied.
    const lemmaOf = (id: string) => senses.get(id)?.entry.lemma;
    const all = new Set([...queue.map((q) => q.senseId), ...[...cards.values()].map((c) => c.senseId)]);
    const learnedWords = new Set<string>();
    const lastingWords = new Set<string>();
    const startedSenses = new Set<string>();
    for (const id of all) {
      const lv = senseLevel(cards, id, senses.get(id)?.sense.hasRecall ?? true);
      const lemma = lemmaOf(id);
      if (lv === "new" || !lemma) continue;
      startedSenses.add(id);
      learnedWords.add(lemma);
      if (lv === "mastered") lastingWords.add(lemma);
    }

    // Streak: days in a row with at least one answer, counting today or ending yesterday.
    const studied = new Set(answers.map((r) => dayKey(new Date(r.reviewedAt))));
    let streak = 0;
    const d = new Date(now);
    if (!studied.has(dayKey(d))) d.setDate(d.getDate() - 1);
    while (studied.has(dayKey(d))) {
      streak++;
      d.setDate(d.getDate() - 1);
    }

    // Words waiting for review by the end of today, and tomorrow.
    const endToday = new Date(now);
    endToday.setHours(23, 59, 59, 999);
    const dueWords = (until: number, from = -Infinity) => {
      const s = new Set<string>();
      for (const c of cards.values()) {
        const t = c.card.due.getTime();
        if (t <= until && t > from) s.add(c.senseId);
      }
      return s.size;
    };
    const dueToday = dueWords(endToday.getTime());
    const dueTomorrow = dueWords(endToday.getTime() + DAY, endToday.getTime());

    // Right answers in the last 30 days.
    const month = answers.filter((r) => now.getTime() - Date.parse(r.reviewedAt) < 30 * DAY);
    const right = month.length ? Math.round((month.filter((r) => r.correct).length / month.length) * 100) : null;

    // This week: meanings first studied and days studied in the last seven days.
    const firstSeen = new Map<string, number>();
    for (const r of answers) {
      const t = Date.parse(r.reviewedAt);
      if (!firstSeen.has(r.senseId) || t < firstSeen.get(r.senseId)!) firstSeen.set(r.senseId, t);
    }
    const weekAgo = now.getTime() - 7 * DAY;
    const newThisWeek = [...firstSeen.values()].filter((t) => t >= weekAgo).length;
    const daysThisWeek = new Set(answers.filter((r) => Date.parse(r.reviewedAt) >= weekAgo).map((r) => dayKey(new Date(r.reviewedAt)))).size;

    // Last 14 days: answers per day.
    const days = Array.from({ length: 14 }, (_, i) => {
      const day = new Date(now);
      day.setDate(now.getDate() - (13 - i));
      return { key: dayKey(day), label: WD[day.getDay()], isToday: i === 13, n: 0 };
    });
    const byKey = new Map(days.map((x) => [x.key, x]));
    for (const r of answers) {
      const x = byKey.get(dayKey(new Date(r.reviewedAt)));
      if (x) x.n++;
    }

    // Packs being studied: words started out of all words in the pack.
    const active = packs
      .filter((p) => settings.activePackIds.includes(p.id))
      .map((p) => {
        const words = new Set(p.entries.map((e) => e.lemma));
        const started = new Set(p.entries.filter((e) => e.senses.some((s) => startedSenses.has(s.id))).map((e) => e.lemma));
        const ox = oxford(p.id);
        return { id: p.id, title: packTitle(p), level: ox?.level ?? "z", part: ox?.part ?? 0, total: words.size, started: started.size };
      })
      .sort((a, b) => a.level.localeCompare(b.level) || a.part - b.part || a.title.localeCompare(b.title, "tr"));
    const packWords = new Set(
      packs.filter((p) => settings.activePackIds.includes(p.id)).flatMap((p) => p.entries.map((e) => e.lemma))
    ).size;

    // One state per word in the packs being studied: the furthest any of its meanings has got.
    const RANK: Record<AssessmentStatus, number> = { new: 0, learning: 1, review: 2, known: 3 };
    const wordState = new Map<string, AssessmentStatus>();
    for (const q of queue) {
      const lemma = lemmaOf(q.senseId);
      if (!lemma) continue;
      const state = assessment.get(q.senseId);
      const level = senseLevel(cards, q.senseId, senses.get(q.senseId)?.sense.hasRecall ?? true);
      const status: AssessmentStatus =
        state?.status === "known" || level === "mastered"
          ? "known"
          : state?.status === "review"
            ? "review"
            : level !== "new" || state?.status === "learning"
              ? "learning"
              : "new";
      const prev = wordState.get(lemma);
      if (!prev || RANK[status] > RANK[prev]) wordState.set(lemma, status);
    }
    const statusCounts: Record<AssessmentStatus, number> = { new: 0, learning: 0, review: 0, known: 0 };
    for (const st of wordState.values()) statusCounts[st]++;

    const byFacet = FACETS.map((f) => {
      const rows = month.filter((r) => r.facet === f);
      return { f, n: rows.length, pct: rows.length ? Math.round((rows.filter((r) => r.correct).length / rows.length) * 100) : 0 };
    }).filter((r) => r.n > 0);

    const hard = [...cards.values()]
      .filter((c) => c.leech || c.lapses >= 3)
      .sort((a, b) => b.lapses - a.lapses)
      .map((c) => lemmaOf(c.senseId))
      .filter((l, i, arr): l is string => !!l && arr.indexOf(l) === i)
      .slice(0, 10);

    return {
      learned: learnedWords.size,
      lasting: lastingWords.size,
      streak,
      dueToday,
      dueTomorrow,
      right,
      days,
      active,
      packWords,
      byFacet,
      hard,
      answered: answers.length,
      statusCounts,
      newThisWeek,
      daysThisWeek,
    };
  }, [reviews, cards, assessment, queue, senses, packs, settings.activePackIds]);

  if (!ready) return <Loading />;

  if (data.answered === 0 && data.learned === 0 && Object.values(data.statusCounts).every((n) => n === 0))
    return (
      <div className="flex flex-col gap-5 pop">
        <PageHero label="Your words" title={<Marker>Progress</Marker>} art={<ProgressArt className="w-full" />}>
        How many words you know and how your packs are going.
      </PageHero>
        <section className="card flex flex-col gap-3 p-5">
          <p className="font-semibold">Nothing here yet.</p>
          <p className="text-[15px] text-mute">
            Once you learn your first words, you&apos;ll see here how many you know, how many days in a row you&apos;ve studied and how far along your packs are.
          </p>
          <Link href="/study" className="btn btn-primary self-start">Start learning</Link>
        </section>
      </div>
    );

  const c = data.statusCounts;
  const wordTotal = c.new + c.learning + c.review + c.known;
  const maxDay = Math.max(1, ...data.days.map((d) => d.n));

  return (
    <div className="flex flex-col gap-4 pop">
      <PageHero label="Your words" title={<Marker>Progress</Marker>} art={<ProgressArt className="w-full" />}>
        How many words you know and how your packs are going.
      </PageHero>

      <section data-tour="pr-known" className="rounded-2xl bg-co p-5 text-white dark:text-paper">
        <p className="text-[15px] opacity-90">Words you know</p>
        <p className="mt-1 font-serif text-[64px] font-bold leading-none tabular-nums">{c.known}</p>
        <p className="mt-2 text-[15px] opacity-90">
          {c.known > 0
            ? "You got them right on different days, so they count as learned for good."
            : "A word comes here once you get it right a few times on different days."}
        </p>
        {wordTotal > 0 && (
          <div
            className="mt-4 flex h-3 overflow-hidden rounded-full bg-white/20 dark:bg-paper/20"
            role="img"
            aria-label={STATES.map((st) => `${ASSESSMENT_STATUS_LABEL[st.id]} ${c[st.id]}`).join(", ")}
          >
            {STATES.filter((st) => st.id !== "new").map((st) => (
              <div key={st.id} className={`h-full ${st.bar}`} style={{ width: `${(c[st.id] / wordTotal) * 100}%` }} />
            ))}
          </div>
        )}
      </section>

      <section data-tour="pr-where" className="card p-5">
        <h2 className="font-semibold">Where your words are</h2>
        <ul className="mt-3 flex flex-col divide-y divide-line">
          {STATES.map((st) => (
            <li key={st.id} className="flex items-center gap-3 py-3">
              <span className={`h-3 w-3 shrink-0 rounded-full ${st.dot}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{ASSESSMENT_STATUS_LABEL[st.id]}</p>
                <p className="text-[13px] leading-snug text-mute">{st.hint}</p>
              </div>
              <span className="headword text-[24px] tabular-nums">{c[st.id]}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid grid-cols-3 gap-3">
        <div className="card p-4">
          <p className="headword text-[30px] leading-none tabular-nums">{data.streak}</p>
          <p className="mt-1 text-[13px] leading-snug text-mute">days in a row</p>
        </div>
        <div className="card p-4">
          <p className="headword text-[30px] leading-none tabular-nums">{data.dueToday}</p>
          <p className="mt-1 text-[13px] leading-snug text-mute">reviews today</p>
        </div>
        <div className="card p-4">
          <p className="headword text-[30px] leading-none tabular-nums">{data.right === null ? "–" : `${data.right}%`}</p>
          <p className="mt-1 text-[13px] leading-snug text-mute">right, last 30 days</p>
        </div>
      </div>
      <WeekGoal newWords={data.newThisWeek} goal={settings.dailyNew * 5} days={data.daysThisWeek} />
      <LastCheck />
      {data.dueToday === 0 && data.dueTomorrow > 0 && (
        <p className="-mt-1 px-1 text-[14px] text-mute">{data.dueTomorrow} {data.dueTomorrow === 1 ? "word is" : "words are"} due for review tomorrow.</p>
      )}

      <section data-tour="pr-days" className="card p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-semibold">Last 14 days</h2>
          <span className="text-[13px] text-mute">questions answered each day</span>
        </div>
        <div className="mt-4 flex h-28 items-end gap-1" role="img" aria-label={data.days.map((d) => `${d.label} ${d.n}`).join(", ")}>
          {data.days.map((d) => (
            <div key={d.key} className="flex h-full flex-1 flex-col items-center justify-end">
              <div
                className={`w-full rounded-t ${d.n ? (d.isToday ? "bg-hl" : "bg-co") : "bg-soft"}`}
                style={{ height: d.n ? `${Math.max(6, (d.n / maxDay) * 100)}%` : 4 }}
              />
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-1">
          {data.days.map((d) => (
            <span key={d.key} className={`flex-1 text-center text-[11px] ${d.isToday ? "font-semibold text-ink" : "text-mute"}`}>
              {d.label}
            </span>
          ))}
        </div>
      </section>

      {data.active.length > 0 && (
        <section className="card p-5">
          <h2 className="font-semibold">Your packs</h2>
          <ul className="mt-3 flex flex-col gap-3">
            {data.active.map((p) => {
              const pct = p.total ? Math.round((p.started / p.total) * 100) : 0;
              return (
                <li key={p.id}>
                  <Link href={`/packs/${encodeURIComponent(p.id)}`} className="tap block rounded-lg">
                    <div className="flex items-baseline justify-between gap-3 text-[15px]">
                      <span className="font-medium">{p.title}</span>
                      <span className="shrink-0 tabular-nums text-mute">{p.started} / {p.total} words</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-soft">
                      <div className="h-full rounded-full bg-co" style={{ width: `${pct}%` }} />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {data.hard.length > 0 && (
        <section className="card p-5">
          <h2 className="font-semibold">Words you find hard</h2>
          <p className="mt-1 text-[14px] text-mute">You&apos;ve forgotten these a few times. Quick review asks them first.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {data.hard.map((l) => (
              <Link key={l} href={`/w/${encodeURIComponent(l)}`} className="chip tap min-h-[36px] px-3">{l}</Link>
            ))}
          </div>
          <Link href={quickReviewHref()} className="btn btn-ghost mt-4 w-full">
            <Icon name="bolt" size={18} className="text-co" /> Quick review
          </Link>
        </section>
      )}

      {data.byFacet.length > 0 && (
        <section className="card p-5">
          <h2 className="font-semibold">Right answers by question type</h2>
          <div className="mt-3 flex flex-col gap-3">
            {data.byFacet.map((r) => (
              <div key={r.f}>
                <div className="flex justify-between gap-3 text-[15px]">
                  <span>{FACET_LABEL[r.f]}</span>
                  <span className="shrink-0 tabular-nums text-mute">{r.pct}%</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-soft">
                  <div className={`h-full rounded-full ${r.pct < 75 ? "bg-warn" : "bg-co"}`} style={{ width: `${r.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/** This week against a simple goal: the daily new words on five days, and five days of study. */
function WeekGoal({ newWords, goal, days }: { newWords: number; goal: number; days: number }) {
  const pct = Math.min(100, Math.round((newWords / Math.max(1, goal)) * 100));
  return (
    <section className="card p-5" aria-labelledby="week-h">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="week-h" className="font-semibold">
          This week
        </h2>
        <span className="text-[13px] text-mute">goal: {goal} new meanings on 5 days</span>
      </div>
      <p className="mt-2 text-[15px]">
        <span className="headword text-[26px] tabular-nums">{newWords}</span> <span className="text-mute">new meanings · studied on</span>{" "}
        <span className="font-semibold tabular-nums">{Math.min(days, 7)}</span> <span className="text-mute">of the last 7 days</span>
      </p>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-soft" role="progressbar" aria-label="Week goal" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <div className={`h-full rounded-full ${pct >= 100 ? "bg-ok" : "bg-co"}`} style={{ width: `${pct}%` }} />
      </div>
    </section>
  );
}

/** The last monthly check, or a way to take the first one. */
function LastCheck() {
  const [last, setLast] = useState<CheckResult | null | undefined>(undefined);
  useEffect(() => setLast(readChecks().at(-1) ?? null), []);
  if (last === undefined) return null;
  return (
    <section className="card flex items-center gap-4 p-5" aria-labelledby="check-h">
      <div className="min-w-0 flex-1">
        <h2 id="check-h" className="font-semibold">
          Monthly check
        </h2>
        <p className="mt-1 text-[14px] leading-snug text-mute">
          {last
            ? `${last.right} of ${last.asked} written right on ${new Date(last.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}. MIMO expected about ${Math.round(last.predicted * 100)}%.`
            : "Thirty words you have studied, written from Turkish. It shows how many you really know and never changes your reviews."}
        </p>
      </div>
      <Link href="/check" className="btn btn-primary shrink-0 px-4">
        {last ? "Again" : "Start"}
      </Link>
    </section>
  );
}
