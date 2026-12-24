import type { SenseInfo } from "./store/LearnerProvider";
import type { Pack } from "./content/types";
import { isScreeningReview } from "./engine/assessment";
import type { CardKey, CardState, ReviewEntry } from "./engine/types";

/** What a learner has done so far, counted from the answers on the device: the numbers and badges of the Account page. */
export type Journey = {
  /** Days in a row, today or up to yesterday. The same rule as the home page. */
  streak: number;
  bestStreak: number;
  /** The first day with an answer. */
  since: Date | null;
  /** Different days with an answer. */
  days: number;
  answers: number;
  /** Words with at least one card, as on the home page. */
  words: number;
  /** The week (from Monday) with the most answers. */
  bestWeek: { from: Date; answers: number } | null;
  /** Answers per day; keys from `dayOf`. */
  perDay: Map<string, number>;
  badges: Badge[];
};

export type BadgeId = "word-1" | "word-100" | "word-500" | "word-1000" | "days-3" | "days-7" | "days-30" | "answers-1000" | "right-20" | "pack-1" | "strong-10" | "early";
export type Badge = { id: BadgeId; now: number; goal: number; /** When it was won, if the answers tell. */ on: Date | null; won: boolean };

export const BADGE_TEXT: Record<BadgeId, { name: string; how: string }> = {
  "word-1": { name: "First word", how: "Learn your first word." },
  "days-3": { name: "Three days", how: "Study 3 days in a row." },
  early: { name: "Early duck", how: "Study before 8 in the morning." },
  "right-20": { name: "Fast swimmer", how: "Give 20 right answers in a row." },
  "days-7": { name: "One week", how: "Study 7 days in a row." },
  "strong-10": { name: "Good memory", how: "Know 10 words again after three weeks." },
  "word-100": { name: "100 words", how: "Learn 100 words." },
  "pack-1": { name: "Whole pack", how: "Start every word in one pack." },
  "answers-1000": { name: "1,000 answers", how: "Answer 1,000 questions." },
  "days-30": { name: "One month", how: "Study 30 days in a row." },
  "word-500": { name: "500 words", how: "Learn 500 words." },
  "word-1000": { name: "1,000 words", how: "Learn 1,000 words." },
};
/** From easy to hard. */
export const BADGES = Object.keys(BADGE_TEXT) as BadgeId[];

/** The leaf grows into a pond as the words grow. */
export const RANKS = [
  { name: "Seed", from: 0 },
  { name: "Leaf", from: 10 },
  { name: "Bud", from: 50 },
  { name: "Flower", from: 150 },
  { name: "Garden", from: 400 },
  { name: "Pond", from: 1000 },
  { name: "Lake", from: 2000 },
] as const;
export function rankOf(words: number) {
  let i = 0;
  while (i + 1 < RANKS.length && words >= RANKS[i + 1].from) i++;
  const next = RANKS[i + 1] ?? null;
  return { index: i, name: RANKS[i].name, next, share: next ? (words - RANKS[i].from) / (next.from - RANKS[i].from) : 1 };
}

const two = (n: number) => String(n).padStart(2, "0");
/** The day on this device's calendar, as YYYY-MM-DD. */
export const dayOf = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const step = (d: Date, days: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
const monday = (d: Date) => step(d, -((d.getDay() + 6) % 7));

type Input = { reviews: ReviewEntry[]; cards: Map<CardKey, CardState>; senses: Map<string, SenseInfo>; packs: Pack[] };

export function journey({ reviews, cards, senses, packs }: Input, now = new Date()): Journey {
  const answers = reviews.filter((r) => !isScreeningReview(r)).sort((a, b) => (a.reviewedAt < b.reviewedAt ? -1 : 1));
  const lemma = (id: string) => senses.get(id)?.entry.lemma;

  const started = new Set<string>();
  const startedSenses = new Set<string>();
  for (const { senseId } of cards.values()) {
    const w = lemma(senseId);
    startedSenses.add(senseId);
    if (w) started.add(w);
  }

  // One walk through the answers, from the first to the last, to know when each badge was won.
  const perDay = new Map<string, number>();
  const weeks = new Map<string, { from: Date; answers: number }>();
  const on: Partial<Record<BadgeId, Date>> = {};
  const win = (id: BadgeId, ok: boolean, d: Date) => {
    if (ok) on[id] ??= d;
  };
  // When each word was first answered, and the words answered right three weeks after that.
  const first = new Map<string, number>();
  const kept = new Set<string>();
  let row = 0;
  let bestStreak = 0;
  let last: string | null = null;
  let right = 0;
  let bestRight = 0;
  answers.forEach((r, i) => {
    const d = new Date(r.reviewedAt);
    const day = dayOf(d);
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
    const from = monday(d);
    const week = weeks.get(dayOf(from)) ?? { from, answers: 0 };
    week.answers++;
    weeks.set(dayOf(from), week);
    if (day !== last) {
      row = last === dayOf(step(d, -1)) ? row + 1 : 1;
      last = day;
      bestStreak = Math.max(bestStreak, row);
      win("days-3", row >= 3, d);
      win("days-7", row >= 7, d);
      win("days-30", row >= 30, d);
    }
    const w = lemma(r.senseId);
    if (w && started.has(w)) {
      if (!first.has(w)) first.set(w, d.getTime());
      else if (r.correct && d.getTime() - first.get(w)! >= 21 * 86_400_000) kept.add(w);
    }
    win("word-1", first.size >= 1, d);
    win("word-100", first.size >= 100, d);
    win("word-500", first.size >= 500, d);
    win("word-1000", first.size >= 1000, d);
    win("strong-10", kept.size >= 10, d);
    right = r.correct ? right + 1 : 0;
    bestRight = Math.max(bestRight, right);
    win("right-20", right >= 20, d);
    win("answers-1000", i + 1 >= 1000, d);
    win("early", d.getHours() >= 4 && d.getHours() < 8, d);
  });

  let streak = 0;
  let day = step(now, 0);
  if (!perDay.has(dayOf(day))) day = step(day, -1);
  while (perDay.has(dayOf(day))) {
    streak++;
    day = step(day, -1);
  }

  // The official pack that is closest to having all its words started.
  let pack = { now: 0, goal: 100 };
  for (const p of packs) {
    if (p.kind !== "official" || !p.entries.length) continue;
    const all = new Set(p.entries.map((e) => e.lemma));
    const have = new Set(p.entries.filter((e) => e.senses.some((s) => startedSenses.has(s.id))).map((e) => e.lemma));
    if (have.size / all.size >= pack.now / pack.goal) pack = { now: have.size, goal: all.size };
  }

  const words = started.size;
  const counts: Record<BadgeId, [now: number, goal: number]> = {
    "word-1": [words, 1],
    "word-100": [words, 100],
    "word-500": [words, 500],
    "word-1000": [words, 1000],
    "days-3": [bestStreak, 3],
    "days-7": [bestStreak, 7],
    "days-30": [bestStreak, 30],
    "answers-1000": [answers.length, 1000],
    "right-20": [bestRight, 20],
    "pack-1": [pack.now, pack.goal],
    "strong-10": [kept.size, 10],
    early: [on.early ? 1 : 0, 1],
  };
  const bestWeek = [...weeks.values()].reduce<Journey["bestWeek"]>((a, b) => (!a || b.answers > a.answers ? b : a), null);
  return {
    streak,
    bestStreak,
    since: answers.length ? new Date(answers[0].reviewedAt) : null,
    days: perDay.size,
    answers: answers.length,
    words,
    bestWeek,
    perDay,
    badges: BADGES.map((id) => {
      const [n, goal] = counts[id];
      const won = n >= goal;
      return { id, now: Math.min(n, goal), goal, won, on: won ? (on[id] ?? null) : null };
    }),
  };
}

/** The last `weeks` weeks for the calendar, each from Monday; days that are still to come are null. */
export function calendar(perDay: Map<string, number>, weeks: number, now = new Date()): ({ date: Date; n: number } | null)[][] {
  const first = step(monday(now), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = step(first, w * 7 + d);
      return date > now ? null : { date, n: perDay.get(dayOf(date)) ?? 0 };
    }),
  );
}
