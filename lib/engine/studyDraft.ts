import type { GradeResult } from "./grade";
import type { SessionItem } from "./session";

// A study round in progress, as one browser tab keeps it (see lib/store/draft.ts).

export const STUDY_DRAFT = "study";

export type Outcome = GradeResult & { input: string; picked?: string };
/** missed: senses answered wrong at least once in this round, for the list at the end. */
export type Stats = { answered: number; correct: number; fresh: number; missed?: string[] };

export type StudyDraft = {
  day: string;
  items: SessionItem[];
  index: number;
  outcome: Outcome | null;
  retryNote: string | null;
  usedRetry: boolean;
  input: string;
  stats: Stats;
  attempts: [string, number][];
};

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const isInt = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0;
const isStr = (x: unknown): x is string => typeof x === "string";
const FACET_SET = new Set(["recognize", "recall", "context", "listen"]);
const VERDICTS = new Set(["correct", "typo", "wrong_form", "synonym", "wrong"]);

function isItem(x: unknown): x is SessionItem {
  if (!isObj(x) || !isStr(x.senseId) || !x.senseId) return false;
  if (x.kind === "intro") return true;
  if (x.kind === "question")
    return isStr(x.facet) && FACET_SET.has(x.facet) && typeof x.isNew === "boolean" && (x.recap === undefined || typeof x.recap === "boolean");
  if (x.kind === "verification") return isInt(x.confirmation);
  return false;
}

function isOutcome(x: unknown): x is Outcome {
  return (
    isObj(x) &&
    isStr(x.verdict) &&
    VERDICTS.has(x.verdict) &&
    typeof x.correct === "boolean" &&
    isStr(x.expected) &&
    isStr(x.input) &&
    (x.grade === null || (isInt(x.grade) && x.grade >= 1 && x.grade <= 4)) &&
    (x.picked === undefined || isStr(x.picked))
  );
}

/** A saved round in the shape this version expects; anything else is not used. */
export function isStudyDraft(x: unknown): x is StudyDraft {
  if (!isObj(x)) return false;
  const st = x.stats;
  return (
    isStr(x.day) &&
    Array.isArray(x.items) &&
    x.items.length > 0 &&
    x.items.length < 2000 &&
    x.items.every(isItem) &&
    isInt(x.index) &&
    x.index < x.items.length &&
    (x.outcome === null || isOutcome(x.outcome)) &&
    (x.retryNote === null || isStr(x.retryNote)) &&
    typeof x.usedRetry === "boolean" &&
    isStr(x.input) &&
    x.input.length <= 500 &&
    isObj(st) &&
    isInt(st.answered) &&
    isInt(st.correct) &&
    isInt(st.fresh) &&
    Array.isArray(x.attempts) &&
    x.attempts.every((a) => Array.isArray(a) && a.length === 2 && isStr(a[0]) && isInt(a[1]))
  );
}

/** The card an item answers, if it asks something. */
export function itemKey(item: SessionItem): string | null {
  if (item.kind === "question") return `${item.senseId}::${item.facet}`;
  if (item.kind === "verification") return `${item.senseId}::recognize`;
  return null;
}

type Answered = { senseId: string; facet: string; correct: boolean; reviewedAt: string };

/**
 * Puts a saved round back, checked against the answers on the device now. An
 * answer saved after the draft (the page went away between the answer and the
 * next screen, or another tab answered that card) is never asked again.
 */
export function resumeStudy(draft: StudyDraft, savedAt: number, reviews: Answered[]): StudyDraft {
  const later = new Map<string, boolean>();
  for (const r of reviews) if (Date.parse(r.reviewedAt) >= savedAt) later.set(`${r.senseId}::${r.facet}`, r.correct);
  let { index, stats, outcome, input, retryNote, usedRetry } = draft;
  const attempts = new Map(draft.attempts);
  const current = draft.items[index];
  const key = current && !outcome ? itemKey(current) : null;
  if (current && key && later.has(key)) {
    const correct = later.get(key)!;
    stats = {
      answered: stats.answered + 1,
      correct: stats.correct + (correct ? 1 : 0),
      fresh: stats.fresh + (current.kind === "question" && current.isNew ? 1 : 0),
    };
    attempts.set(key, (attempts.get(key) ?? 0) + 1);
    index += 1;
    outcome = null;
    input = "";
    retryNote = null;
    usedRetry = false;
  }
  // Questions further on that were answered elsewhere since are left out.
  const items = draft.items.filter((it, i) => {
    if (i <= index) return true;
    const k = itemKey(it);
    return !k || !later.has(k);
  });
  return { ...draft, items, index, stats, outcome, input, retryNote, usedRetry, attempts: [...attempts] };
}
