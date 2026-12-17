import { describe, expect, it } from "vitest";
import { isStudyDraft, resumeStudy, type StudyDraft } from "./studyDraft";

const draft: StudyDraft = {
  day: "2026-12-17",
  items: [
    { kind: "intro", senseId: "a" },
    { kind: "question", senseId: "a", facet: "recognize", isNew: true },
    { kind: "question", senseId: "b", facet: "recall", isNew: false },
    { kind: "verification", senseId: "c", confirmation: 2 },
  ],
  index: 1,
  outcome: null,
  retryNote: null,
  usedRetry: false,
  input: "",
  stats: { answered: 0, correct: 0, fresh: 0 },
  attempts: [],
};
const SAVED = Date.parse("2026-12-17T08:00:00Z");
const at = (ms: number) => new Date(SAVED + ms).toISOString();

describe("resumeStudy", () => {
  it("puts the learner back on the same question when nothing was answered since", () => {
    const r = resumeStudy({ ...draft, input: "aban" }, SAVED, [{ senseId: "a", facet: "recognize", correct: true, reviewedAt: at(-60_000) }]);
    expect(r.index).toBe(1);
    expect(r.input).toBe("aban");
    expect(r.items).toHaveLength(4);
  });

  it("does not ask again a question whose answer was saved just before the reload", () => {
    const r = resumeStudy(draft, SAVED, [{ senseId: "a", facet: "recognize", correct: true, reviewedAt: at(500) }]);
    expect(r.index).toBe(2);
    expect(r.stats).toEqual({ answered: 1, correct: 1, fresh: 1 });
    expect(r.attempts).toEqual([["a::recognize", 1]]);
  });

  it("keeps a shown result as it is, so the answer is not counted twice", () => {
    const shown: StudyDraft = { ...draft, outcome: { verdict: "correct", grade: 3, correct: true, expected: "x", input: "", picked: "x" }, stats: { answered: 1, correct: 1, fresh: 1 } };
    const r = resumeStudy(shown, SAVED, [{ senseId: "a", facet: "recognize", correct: true, reviewedAt: at(-10) }]);
    expect(r.index).toBe(1);
    expect(r.outcome?.correct).toBe(true);
    expect(r.stats.answered).toBe(1);
  });

  it("leaves out later questions another tab answered meanwhile", () => {
    const r = resumeStudy(draft, SAVED, [
      { senseId: "b", facet: "recall", correct: false, reviewedAt: at(2000) },
      { senseId: "c", facet: "recognize", correct: true, reviewedAt: at(3000) },
    ]);
    expect(r.index).toBe(1);
    expect(r.items.map((i) => i.senseId)).toEqual(["a", "a"]);
  });
});

describe("isStudyDraft", () => {
  it("takes this version's shape only", () => {
    expect(isStudyDraft(draft)).toBe(true);
    expect(isStudyDraft({ ...draft, index: 4 })).toBe(false);
    expect(isStudyDraft({ ...draft, items: [{ kind: "lesson", senseId: "a" }] })).toBe(false);
    expect(isStudyDraft({ ...draft, outcome: { correct: true } })).toBe(false);
    expect(isStudyDraft({ ...draft, stats: { answered: -1, correct: 0, fresh: 0 } })).toBe(false);
    expect(isStudyDraft(null)).toBe(false);
  });
});
