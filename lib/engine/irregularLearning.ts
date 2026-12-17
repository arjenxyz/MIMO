export const IRREGULAR_STAGES = ["discover", "understand", "recognize", "recall", "apply", "master"] as const;
export type IrregularStage = (typeof IRREGULAR_STAGES)[number];
export type VerbForm = "v1" | "v2" | "v3";
export const VERB_FORMS: VerbForm[] = ["v1", "v2", "v3"];
export const STAGE_THRESHOLDS: Record<IrregularStage, number> = {
  discover: 1,
  understand: 1,
  recognize: 0.85,
  recall: 0.9,
  apply: 0.85,
  master: 0.9,
};

export type FormStageResult = { attempts: number; correct: number; bestScore: number; passed: boolean; completedAt?: string };
export type IrregularFormProgress = {
  id: string;
  verb: string;
  form: VerbForm;
  stages: Partial<Record<IrregularStage, FormStageResult>>;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  dueAt: string | null;
  lastReviewedAt: string | null;
  updatedAt: string;
  synced?: boolean;
};
export type IrregularAttempt = {
  id: string;
  sessionId: string;
  verb: string;
  stage: IrregularStage;
  form: VerbForm;
  exerciseType: string;
  answer: string;
  expected: string;
  correct: boolean;
  hintUsed: boolean;
  ms: number;
  at: string;
  synced?: boolean;
};
export type IrregularSession = {
  id: string;
  stage: IrregularStage;
  verbIds: string[];
  startedAt: string;
  finishedAt: string | null;
  correct: number;
  total: number;
  synced?: boolean;
};
export type IrregularAnswer = { form: VerbForm; correct: boolean };

const DAY = 86_400_000;
const INTERVALS = [1, 3, 7, 14, 30];

export function createFormProgress(verb: string, form: VerbForm, now = new Date()): IrregularFormProgress {
  return {
    id: `${verb}:${form}`,
    verb,
    form,
    stages: {},
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    dueAt: null,
    lastReviewedAt: null,
    updatedAt: now.toISOString(),
  };
}

export function stageIsUnlocked(progress: IrregularFormProgress[], stage: IrregularStage) {
  const index = IRREGULAR_STAGES.indexOf(stage);
  if (index === 0) return true;
  return VERB_FORMS.every((form) => {
    const row = progress.find((item) => item.form === form);
    return Boolean(row?.stages[IRREGULAR_STAGES[index - 1]]?.passed);
  });
}

export function isVerbStagePassed(progress: IrregularFormProgress[], stage: IrregularStage) {
  return VERB_FORMS.every((form) => progress.find((row) => row.form === form)?.stages[stage]?.passed === true);
}

/** A stage test is scored separately for each form; a strong V1 cannot hide a weak V3. */
export function stageBatchPasses(answers: IrregularAnswer[], stage: IrregularStage) {
  return VERB_FORMS.every((form) => {
    const rows = answers.filter((answer) => answer.form === form);
    return rows.length > 0 && rows.filter((answer) => answer.correct).length / rows.length >= STAGE_THRESHOLDS[stage];
  });
}

export function applyStageResults(
  existing: IrregularFormProgress[],
  stage: IrregularStage,
  answers: IrregularAnswer[],
  now = new Date()
): IrregularFormProgress[] {
  const at = now.toISOString();
  return VERB_FORMS.map((form) => {
    const old = existing.find((row) => row.form === form) ?? createFormProgress(existing[0]?.verb ?? "", form, now);
    const rows = answers.filter((answer) => answer.form === form);
    if (!rows.length) return old;
    const ratio = rows.filter((answer) => answer.correct).length / rows.length;
    const previous = old.stages[stage];
    const totalAttempts = (previous?.attempts ?? 0) + rows.length;
    const totalCorrect = (previous?.correct ?? 0) + rows.filter((answer) => answer.correct).length;
    const stageResult: FormStageResult = {
      attempts: totalAttempts,
      correct: totalCorrect,
      bestScore: Math.max(previous?.bestScore ?? 0, ratio),
      passed: Boolean(previous?.passed || totalCorrect / totalAttempts >= STAGE_THRESHOLDS[stage]),
      ...(previous?.passed || totalCorrect / totalAttempts < STAGE_THRESHOLDS[stage] ? previous?.completedAt ? { completedAt: previous.completedAt } : {} : { completedAt: at }),
    };
    const successfulRecall = stage === "recall" && rows.every((answer) => answer.correct);
    const reviewWasDue = old.dueAt === null || new Date(old.dueAt).getTime() <= now.getTime();
    const scheduledSuccess = successfulRecall && reviewWasDue;
    const intervalDays = scheduledSuccess ? INTERVALS[Math.min(old.repetitions, INTERVALS.length - 1)] : stage === "recall" && !successfulRecall ? 0 : old.intervalDays;
    const dueAt = stage !== "recall" ? old.dueAt
      : !successfulRecall ? new Date(now.getTime() + 10 * 60_000).toISOString()
      : scheduledSuccess ? new Date(now.getTime() + intervalDays * DAY).toISOString()
      : old.dueAt;
    return {
      ...old,
      stages: { ...old.stages, [stage]: stageResult },
      repetitions: scheduledSuccess ? old.repetitions + 1 : stage === "recall" && !successfulRecall ? 0 : old.repetitions,
      lapses: old.lapses + (stage === "recall" && !rows.every((answer) => answer.correct) ? 1 : 0),
      intervalDays,
      dueAt,
      lastReviewedAt: stage === "recall" ? at : old.lastReviewedAt,
      updatedAt: at,
    };
  });
}

export function reviewDue(progress: IrregularFormProgress[], now = new Date()) {
  return progress.filter((row) => row.dueAt && new Date(row.dueAt).getTime() <= now.getTime());
}

/** Randomized interleaving of overdue verbs and not-yet-started verbs. */
export function selectVerbBatch<T extends { base: string }>(
  verbs: T[],
  progress: IrregularFormProgress[],
  size: number,
  now = new Date(),
  random = Math.random
) {
  const byVerb = new Map<string, IrregularFormProgress[]>();
  for (const row of progress) byVerb.set(row.verb, [...(byVerb.get(row.verb) ?? []), row]);
  const due = new Set(reviewDue(progress, now).map((row) => row.verb));
  const overdue = verbs.filter((verb) => due.has(verb.base));
  const fresh = verbs.filter((verb) => !byVerb.has(verb.base));
  const other = verbs.filter((verb) => byVerb.has(verb.base) && !due.has(verb.base) && !isVerbStagePassed(byVerb.get(verb.base)!, "master"));
  const shuffled = <U,>(items: U[]) => {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };
  const buckets = [shuffled(overdue), shuffled(other), shuffled(fresh)];
  const mixed: T[] = [];
  while (mixed.length < size && buckets.some((bucket) => bucket.length)) {
    for (const bucket of buckets) {
      if (bucket.length && mixed.length < size) mixed.push(bucket.shift()!);
    }
  }
  return mixed;
}

export function normalizeVerbAnswer(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z]/g, "");
}

export function answerMatches(value: string, accepted: string[]) {
  const answer = normalizeVerbAnswer(value);
  return accepted.some((form) => normalizeVerbAnswer(form) === answer);
}

export function patternOf(base: string, past: string, participle: string): "AAA" | "ABB" | "ABA" | "ABC" {
  if (base === past && past === participle) return "AAA";
  if (past === participle) return "ABB";
  if (base === participle) return "ABA";
  return "ABC";
}
