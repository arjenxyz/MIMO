"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { readChecks, type CheckResult } from "@/lib/store/checks";
import { senseLevel } from "@/lib/engine/facets";
import { FACETS } from "@/lib/engine/types";
import { isScreeningReview, type AssessmentStatus } from "@/lib/engine/assessment";
import { useLearner } from "@/lib/store/LearnerProvider";
import { oxford, packTitle, quickReviewHref } from "../drill/source";
import { Icon } from "../ui/Icon";
import { Loading } from "../ui/Loading";
import { Art, At, Bubbles, Weed, Pad } from "@/app/ui/pond/bits";
import { PondPage, POND_H2 } from "@/app/ui/pond/PondPage";
import { isDark } from "@/app/ui/pond/useSky";
import { drawFish, drawRidge, POND } from "@/lib/pond";
import { CHEST } from "@/lib/pondSpots";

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

/** From the surface down: the further a word sinks, the better you know it. */
const LAYERS: { id: AssessmentStatus; name: string; hint: string }[] = [
  { id: "new", name: "New", hint: "Waiting in your packs" },
  { id: "learning", name: "Learning", hint: "You started these words" },
  { id: "review", name: "To check", hint: "You said you know them" },
];
/** Colour, size, layer, head start in seconds. */
const FISH = [
  ["lime", 0.5, 0.5, 6],
  ["coral", 0.75, 1.5, 26],
  ["white", 0.65, 2.5, 38],
] as const;
/** Across in %, height, dark. */
const WEEDS: [number, number, boolean][] = [
  [96.5, 120, false],
  [44, 96, true],
  [47, 66, false],
  [92, 84, true],
];
const GO = "press inline-flex min-h-[52px] items-center gap-2 rounded-2xl bg-hl px-6 font-show text-[18px] font-bold text-[#15171e] hover:bg-[#dcf53f]";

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

    // Words waiting for review by the end of today, and tomorrow. Words of a pack that was removed
    // rest until it comes back: they can't be studied, so they don't count.
    const endToday = new Date(now);
    endToday.setHours(23, 59, 59, 999);
    const dueWords = (until: number, from = -Infinity) => {
      const s = new Set<string>();
      for (const c of cards.values()) {
        if (!senses.has(c.senseId)) continue;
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

  const c = data.statusCounts;
  const maxDay = Math.max(1, ...data.days.map((d) => d.n));
  const empty = data.answered === 0 && data.learned === 0 && Object.values(c).every((n) => n === 0);
  const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

  return (
    <PondPage
      title="Progress"
      note="Go deeper with every word."
      line={(wide) => (wide ? 168 : 196)}
      height={(wide) => (wide ? 716 : 740)}
      scene={({ x, wide, side, w, sky }) => {
        const top = wide ? 236 : 262;
        const step = wide ? 74 : 84;
        const H = wide ? 716 : 740;
        const edge = wide ? 44 : 22;
        const floor = H - 26;
        return (
          <>
            <svg className="absolute left-0" style={{ top: H - 250 }} width={w} height={250} aria-hidden="true">
              <path d={drawRidge(w, 250, 60, 14, 0.8, 150)} fill={POND[sky].deep} />
              <path d={drawRidge(w, 250, 196, 7, 2.2, 130)} fill={POND[sky].sand} />
            </svg>
            {/* The fish stay in the middle, between the names and the numbers. */}
            {wide && !isDark(sky) && (
              <div className="absolute inset-y-0 right-0" style={{ left: side }} aria-hidden="true">
                {FISH.map(([colour, s, row, late]) => (
                  <div key={colour} className="pond-lane absolute inset-x-0" style={{ top: top + step * row - 22 * s }}>
                    <div className="pond-lake w-max" style={{ animationDelay: `-${late}s` }}>
                      <Art art={drawFish(colour)} box={[-60, -22, 100, 44]} s={s} />
                    </div>
                  </div>
                ))}
              </div>
            )}
            <dl data-tour="pr-where" className="absolute" style={{ left: side + edge, right: edge, top }}>
              {LAYERS.map((l) => (
                <div key={l.id} className="flex items-center gap-4 border-t border-white/25" style={{ height: step }}>
                  <dt className="min-w-0 flex-1">
                    <b className="block font-show text-[21px] leading-tight">{l.name}</b>
                    <span className="text-[15px] text-[#e0eaff]">{l.hint}</span>
                  </dt>
                  <dd className="font-show text-[34px] font-extrabold leading-none tracking-[-0.03em] tabular-nums">{c[l.id]}</dd>
                </div>
              ))}
              <div className="border-t border-white/25" />
            </dl>
            <p data-tour="pr-known" className="absolute" style={{ left: side + edge, top: top + step * 3 + 20 }}>
              <b className={`block font-show font-extrabold leading-[0.85] tracking-[-0.04em] text-hl tabular-nums ${wide ? "text-[104px]" : "text-[80px]"}`}>{c.known}</b>
              <b className="mt-2.5 block font-show text-[24px] leading-tight">{c.known === 1 ? "word you know" : "words you know"}</b>
              {wide && <span className="mt-1 block text-[16px]">You got them right on different days.</span>}
            </p>
            {(wide ? WEEDS : WEEDS.slice(0, 1)).map(([p, h, d], i) => (
              <At key={p} x={x(p) - 30} y={floor - 14 - h}>
                <Weed h={h} dark={d} late={i} />
              </At>
            ))}
            <At x={wide ? x(74) - 60 : w - (w < 360 ? 112 : 154)} y={w < 360 ? floor - 88 : floor - 118}>
              <Art art={CHEST} box={[-60, -84, 120, 94]} s={wide ? 1.25 : w < 360 ? 0.8 : 1.05} />
            </At>
            <Bubbles x={x(wide ? 76 : 74)} y={floor - 100} n={4} rise={150} />
            {/* On a small phone the sand may be under the screen: then Mimo waits up here, not over the numbers. */}
            {!wide && (
              <>
                <At x={w - 128} y={196}>
                  <Pad s={0.72} late={1} />
                </At>
                <span data-perch className="absolute block h-px" style={{ left: w - 118, width: 70, top: 220 }} />
              </>
            )}
            <span data-perch="pad" className="absolute block h-px" style={{ left: x(wide ? 60 : 32), width: 90, top: floor - 20 }} />
          </>
        );
      }}
    >
      {empty ? (
        <section>
          <h2 className={POND_H2}>Nothing here yet</h2>
          <p className="mt-1 max-w-[520px] text-[17px] leading-relaxed text-mute">Learn your first words. Then you see them here, and they sink down to your treasure.</p>
          <Link href="/study" className={`${GO} mt-5`}>
            Start learning <Icon name="arrow" size={20} />
          </Link>
        </section>
      ) : (
        <>
          <dl className="grid grid-cols-3 gap-4 sm:max-w-[760px]">
            {[
              { n: data.streak, t: data.streak === 1 ? "day in a row" : "days in a row" },
              { n: data.dueToday, t: data.dueToday === 1 ? "review today" : "reviews today" },
              { n: data.right === null ? "–" : `${data.right}%`, t: "right this month" },
            ].map((d) => (
              <div key={d.t} className="flex flex-col-reverse justify-end">
                <dt className="mt-1 text-[15px] leading-snug text-mute">{d.t}</dt>
                <dd className="font-show text-[clamp(32px,9vw,44px)] font-extrabold leading-none tracking-[-0.03em] tabular-nums">{d.n}</dd>
              </div>
            ))}
          </dl>
          {data.dueToday === 0 && data.dueTomorrow > 0 && <p className="mt-4 text-[16px] text-mute">{plural(data.dueTomorrow, "word")} to review tomorrow.</p>}

          <div className="mt-10 grid gap-x-12 gap-y-10 lg:grid-cols-2">
            <section data-tour="pr-days" aria-labelledby="days-h">
              <h2 id="days-h" className={POND_H2}>
                Last 14 days
              </h2>
              <p className="mt-0.5 text-[15px] text-mute">Questions each day</p>
              <div data-perch className="mt-4 flex h-[120px] items-end gap-1 sm:gap-1.5" role="img" aria-label={data.days.map((d) => `${d.label} ${d.n}`).join(", ")}>
                {data.days.map((d) => (
                  <span key={d.key} title={`${d.label}: ${d.n}`} className={`flex-1 rounded-t-lg ${d.n ? (d.isToday ? "bg-hl" : "bg-co") : "bg-line"}`} style={{ height: d.n ? `${Math.max(7, (d.n / maxDay) * 100)}%` : 4 }} />
                ))}
              </div>
              <div className="mt-1.5 flex gap-1 sm:gap-1.5" aria-hidden="true">
                {data.days.map((d) => (
                  <span key={d.key} className={`min-w-0 flex-1 overflow-hidden text-center text-[11.5px] sm:text-[13px] ${d.isToday ? "font-bold text-ink" : "text-mute"}`}>
                    {d.label}
                  </span>
                ))}
              </div>
            </section>
            <div>
              <WeekGoal newWords={data.newThisWeek} goal={settings.dailyNew * 5} days={data.daysThisWeek} />
              <LastCheck />
            </div>
          </div>

          {data.active.length > 0 && (
            <section className="mt-10" aria-labelledby="packs-h">
              <h2 id="packs-h" className={POND_H2}>
                Your packs
              </h2>
              <p className="mt-0.5 text-[15px] text-mute">Words you started</p>
              <ul data-perch className="mt-3 grid gap-x-12 lg:grid-cols-2">
                {data.active.map((p) => {
                  const pct = p.total ? Math.round((p.started / p.total) * 100) : 0;
                  return (
                    <li key={p.id} className="border-t border-line">
                      <Link href={`/packs/${encodeURIComponent(p.id)}`} className="tap group flex min-h-[64px] items-center gap-4 rounded-xl">
                        <b className="min-w-0 flex-1 truncate font-show text-[18px] group-hover:underline">{p.title}</b>
                        <span className="h-2.5 w-[92px] shrink-0 overflow-hidden rounded-full bg-line sm:w-[120px]">
                          <span className="block h-full rounded-full bg-co" style={{ width: `${pct}%` }} />
                        </span>
                        <span className="w-[68px] shrink-0 text-right text-[15px] tabular-nums text-mute">
                          {p.started}/{p.total}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {data.hard.length > 0 && (
            <section className="mt-10" aria-labelledby="hard-h">
              <h2 id="hard-h" className={POND_H2}>
                Hard words
              </h2>
              <p className="mt-0.5 text-[16px] text-mute">You forgot these a few times. Quick review asks them first.</p>
              <div data-perch className="mt-4 flex flex-wrap gap-2">
                {data.hard.map((l) => (
                  <Link key={l} href={`/w/${encodeURIComponent(l)}`} className="tap inline-flex min-h-[44px] items-center rounded-xl bg-soft px-4 font-show text-[17px] font-bold hover:bg-line">
                    {l}
                  </Link>
                ))}
              </div>
              <Link href={quickReviewHref()} className={`${GO} mt-4`}>
                <Icon name="bolt" size={18} /> Quick review
              </Link>
            </section>
          )}

          {data.byFacet.length > 0 && (
            <section className="mt-10" aria-labelledby="facet-h">
              <h2 id="facet-h" className={POND_H2}>
                Right answers by question
              </h2>
              <ul className="mt-3 grid gap-x-12 lg:grid-cols-2">
                {data.byFacet.map((r) => (
                  <li key={r.f} className="border-t border-line py-3.5">
                    <span className="flex justify-between gap-3 text-[16px]">
                      <span>{FACET_LABEL[r.f]}</span>
                      <b className="shrink-0 font-show tabular-nums">{r.pct}%</b>
                    </span>
                    <span className="mt-2 block h-2.5 overflow-hidden rounded-full bg-line">
                      <span className={`block h-full rounded-full ${r.pct < 75 ? "bg-[#ff8a70]" : "bg-co"}`} style={{ width: `${r.pct}%` }} />
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </PondPage>
  );
}

/** This week against a simple goal: the daily new words on five days, and five days of study. */
function WeekGoal({ newWords, goal, days }: { newWords: number; goal: number; days: number }) {
  const pct = Math.min(100, Math.round((newWords / Math.max(1, goal)) * 100));
  return (
    <section aria-labelledby="week-h">
      <h2 id="week-h" className={POND_H2}>
        This week
      </h2>
      <p className="mt-0.5 text-[15px] text-mute">
        {newWords} of {goal} new meanings. You studied on {Math.min(days, 7)} of 7 days.
      </p>
      <div className="mt-4 h-3.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-label="Week goal" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <div className={`h-full rounded-full ${pct >= 100 ? "bg-[#a5bc2a]" : "bg-co"}`} style={{ width: `${pct}%` }} />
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
    <Link href="/check" className="tap group mt-6 flex min-h-[76px] items-center gap-4 border-y border-line py-3">
      <span className="min-w-0 flex-1">
        <b className="block font-show text-[19px] leading-snug group-hover:underline">Monthly check</b>
        <span className="block text-[15px] leading-snug text-mute">
          {last
            ? `${last.right} of ${last.asked} right on ${new Date(last.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}. MIMO expected about ${Math.round(last.predicted * 100)}%.`
            : "Write 30 words you studied. It never changes your reviews."}
        </span>
      </span>
      <Icon name="arrow" size={22} className="shrink-0 text-co transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
