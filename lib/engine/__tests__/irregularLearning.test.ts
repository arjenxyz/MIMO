import { describe, expect, it } from "vitest";
import {
  applyStageResults,
  answerMatches,
  createFormProgress,
  isVerbStagePassed,
  reviewDue,
  selectVerbBatch,
  stageBatchPasses,
  stageIsUnlocked,
} from "../irregularLearning";
import { IRREGULAR_VERBS } from "@/lib/content/irregularVerbs";
import { buildIrregularQuestions, validateIrregularAnswer } from "../irregularExercises";

const forms = [
  { form: "v1" as const, correct: true },
  { form: "v2" as const, correct: true },
  { form: "v3" as const, correct: true },
];

describe("irregular learning progression", () => {
  it("requires each form to pass the prior stage before moving forward", () => {
    let progress = ["v1", "v2", "v3"].map((form) => createFormProgress("go", form as "v1" | "v2" | "v3"));
    expect(stageIsUnlocked(progress, "discover")).toBe(true);
    expect(stageIsUnlocked(progress, "understand")).toBe(false);
    progress = applyStageResults(progress, "discover", forms);
    expect(stageIsUnlocked(progress, "understand")).toBe(true);
    progress = applyStageResults(progress, "understand", forms);
    expect(stageIsUnlocked(progress, "recognize")).toBe(true);
    expect(stageIsUnlocked(progress, "recall")).toBe(false);
    progress = applyStageResults(progress, "recognize", [
      ...forms, ...forms, ...forms,
    ]);
    expect(isVerbStagePassed(progress, "recognize")).toBe(true);
    expect(stageIsUnlocked(progress, "recall")).toBe(true);
  });

  it("scores each form separately and leaves a weak form locked", () => {
    expect(stageBatchPasses([
      { form: "v1", correct: true }, { form: "v1", correct: true },
      { form: "v2", correct: true }, { form: "v2", correct: true },
      { form: "v3", correct: true }, { form: "v3", correct: false },
    ], "recognize")).toBe(false);
  });

  it("applies the threshold to cumulative form results across focused retries", () => {
    let progress = ["v1", "v2", "v3"].map((form) => createFormProgress("write", form as "v1" | "v2" | "v3"));
    progress = applyStageResults(progress, "recognize", [
      { form: "v1", correct: true }, { form: "v1", correct: false }, { form: "v1", correct: true },
      { form: "v2", correct: true }, { form: "v2", correct: true }, { form: "v2", correct: true },
      { form: "v3", correct: true }, { form: "v3", correct: true }, { form: "v3", correct: true },
    ]);
    expect(progress.find((row) => row.form === "v1")?.stages.recognize?.passed).toBe(false);
    expect(stageIsUnlocked(progress, "recall")).toBe(false);
    progress = applyStageResults(progress, "recognize", [
      { form: "v1", correct: true }, { form: "v1", correct: true },
      { form: "v1", correct: true }, { form: "v1", correct: true },
    ]);
    expect(progress.find((row) => row.form === "v1")?.stages.recognize?.passed).toBe(true);
    expect(stageIsUnlocked(progress, "recall")).toBe(true);
  });

  it("schedules recall at 1, 3, then 7 days and brings misses back soon", () => {
    const now = new Date("2026-01-01T00:00:00.000Z");
    let progress = [createFormProgress("write", "v1", now), createFormProgress("write", "v2", now), createFormProgress("write", "v3", now)];
    progress = applyStageResults(progress, "recall", forms, now);
    expect(progress.map((row) => row.intervalDays)).toEqual([1, 1, 1]);
    expect(reviewDue(progress, new Date("2026-01-01T12:00:00.000Z"))).toHaveLength(0);
    expect(reviewDue(progress, new Date("2026-01-02T00:00:00.000Z"))).toHaveLength(3);
    progress = applyStageResults(progress, "recall", forms, new Date("2026-01-02T00:00:00.000Z"));
    expect(progress.map((row) => row.intervalDays)).toEqual([3, 3, 3]);
    const missed = applyStageResults(progress, "recall", forms.map((row) => ({ ...row, correct: false })), now);
    expect(missed.every((row) => row.dueAt === "2026-01-01T00:10:00.000Z" && row.lapses === 1)).toBe(true);
  });

  it("mixes due and new verbs and randomizes new selections", () => {
    const verbs = IRREGULAR_VERBS.slice(0, 6);
    const progress = [createFormProgress(verbs[0].base, "v1", new Date("2025-12-31T00:00:00Z"))];
    progress[0].dueAt = "2025-12-31T00:00:00.000Z";
    const first = selectVerbBatch(verbs, progress, 4, new Date("2026-01-01T00:00:00Z"), () => 0.1);
    const other = selectVerbBatch(verbs, [], 4, new Date(), () => 0.8);
    expect(first[0].base).toBe(verbs[0].base);
    expect(new Set(first.map((verb) => verb.base)).size).toBe(4);
    expect(first.map((verb) => verb.base)).not.toEqual(other.map((verb) => verb.base));
  });
});

describe("irregular exercises", () => {
  const write = IRREGULAR_VERBS.find((verb) => verb.base === "write")!;

  it("builds shuffled choices and validates accepted variants without leaking the answer in recall", () => {
    const questions = buildIrregularQuestions("recognize", write, IRREGULAR_VERBS, () => 0.3);
    expect(questions).toHaveLength(12);
    expect(questions.every((question) => question.options?.includes(question.answer))).toBe(true);
    const recall = buildIrregularQuestions("recall", write, IRREGULAR_VERBS, () => 0.4);
    expect(recall.some((question) => question.sentence === "V1: ___ · V2: ___ · V3: ___")).toBe(true);
    expect(answerMatches("written", write.participle)).toBe(true);
    expect(answerMatches("writed", write.participle)).toBe(false);
  });

  it("checks only the hidden letters in the master reading challenge", () => {
    const questions = buildIrregularQuestions("master", write, IRREGULAR_VERBS, () => 0.2);
    expect(questions).toHaveLength(3);
    for (const question of questions) expect(question.sentence).toContain("_");
    const v2 = questions.find((question) => question.form === "v2")!;
    expect(validateIrregularAnswer(v2, v2.answer)).toBe(true);
    expect(validateIrregularAnswer(v2, "xx")).toBe(false);
  });

  it("covers every form in recognition, recall, application and the final passage", () => {
    for (const stage of ["recognize", "recall", "apply", "master"] as const) {
      const questions = buildIrregularQuestions(stage, write, IRREGULAR_VERBS, () => 0.52);
      expect(new Set(questions.map((question) => question.form))).toEqual(new Set(["v1", "v2", "v3"]));
    }
  });

  it("includes pronunciation and three form-specific examples for the whole catalogue", () => {
    expect(IRREGULAR_VERBS.length).toBeGreaterThanOrEqual(200);
    for (const verb of IRREGULAR_VERBS) {
      expect(verb.ipa.v1, verb.base).not.toBe("");
      expect(verb.ipa.v2, verb.base).toHaveLength(verb.past.length);
      expect(verb.ipa.v3, verb.base).toHaveLength(verb.participle.length);
      expect(verb.ipa.v2.every(Boolean), verb.base).toBe(true);
      expect(verb.ipa.v3.every(Boolean), verb.base).toBe(true);
      expect(verb.examples.map((example) => example.form)).toEqual(["v1", "v2", "v3"]);
    }
  });
});
