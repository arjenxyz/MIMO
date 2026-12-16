import { describe, expect, it } from "vitest";
import { assessmentStates, isAssessmentReview, LEGACY_LEVEL_CHECK, screeningAnswer, verificationAnswer } from "../assessment";
import { replay } from "../replay";
import { planSession } from "../session";
import { cardKey, type ReviewEntry } from "../types";

const start = Date.parse("2026-12-01T09:00:00.000Z");

function event(id: string, senseId: string, answer: string, at: number): ReviewEntry {
  const correct = answer === screeningAnswer("know") || answer === verificationAnswer(true);
  return {
    id,
    senseId,
    facet: "recognize",
    grade: correct ? 4 : 1,
    correct,
    answer,
    ms: 0,
    reviewedAt: new Date(at).toISOString(),
    deviceId: "device",
  };
}

describe("vocabulary assessment", () => {
  it("maps all three screening choices to their intended states", () => {
    expect(assessmentStates([event("know", "know", screeningAnswer("know"), start)]).get("know")).toMatchObject({
      status: "review",
      confirmations: 0,
      dueAt: new Date(start + 10 * 60_000).toISOString(),
    });
    expect(assessmentStates([event("unsure", "unsure", screeningAnswer("unsure"), start)]).get("unsure")).toMatchObject({
      status: "learning",
      confirmations: 0,
      dueAt: null,
    });
    expect(assessmentStates([event("unknown", "unknown", screeningAnswer("unknown"), start)]).get("unknown")).toMatchObject({
      status: "new",
      confirmations: 0,
      dueAt: null,
    });
  });

  it("keeps a self-reported known word provisional and out of FSRS", () => {
    const scan = event("scan", "sense", screeningAnswer("know"), start);
    const state = assessmentStates([scan]).get("sense")!;
    expect(state.status).toBe("review");
    expect(state.confirmations).toBe(0);
    expect(replay([scan]).size).toBe(0);
    expect(isAssessmentReview(scan)).toBe(true);
  });

  it("preserves historical level-check reviews as their original FSRS cards", () => {
    const legacy = { ...event("legacy", "sense", LEGACY_LEVEL_CHECK, start), grade: 4 as const, correct: true };
    const originalReview = { ...legacy, answer: undefined };
    const legacyCards = replay([legacy]);
    const originalCards = replay([originalReview]);
    const key = cardKey("sense", "recognize");

    expect(isAssessmentReview(legacy)).toBe(false);
    expect(legacyCards.get(key)?.card.due.toISOString()).toBe(originalCards.get(key)?.card.due.toISOString());
    expect(legacyCards.get(key)?.card.reps).toBe(originalCards.get(key)?.card.reps);
    expect(assessmentStates([legacy]).has("sense")).toBe(false);
  });

  it("schedules every verification from the preceding correct answer", () => {
    const firstDue = start + 10 * 60_000;
    const secondDue = firstDue + 24 * 60 * 60_000;
    const thirdDue = secondDue + 3 * 24 * 60 * 60_000;
    const fourthDue = thirdDue + 7 * 24 * 60 * 60_000;
    const log = [event("scan", "sense", screeningAnswer("know"), start)];

    expect(assessmentStates(log).get("sense")?.dueAt).toBe(new Date(firstDue).toISOString());
    for (const [i, at] of [firstDue, secondDue, thirdDue].entries()) {
      log.push(event(`correct-${i + 1}`, "sense", verificationAnswer(true), at));
      const state = assessmentStates(log).get("sense")!;
      expect(state.status).toBe("review");
      expect(state.confirmations).toBe(i + 1);
      expect(state.dueAt).toBe(new Date([secondDue, thirdDue, fourthDue][i]).toISOString());
    }

    log.push(event("correct-4", "sense", verificationAnswer(true), fourthDue));
    expect(assessmentStates(log).get("sense")).toEqual({ status: "known", confirmations: 4, dueAt: null });
  });

  it("returns an incorrect verification to learning and resets its sequence", () => {
    const due = start + 10 * 60_000;
    const state = assessmentStates([
      event("scan", "sense", screeningAnswer("know"), start),
      event("wrong", "sense", verificationAnswer(false), due),
    ]).get("sense");
    expect(state).toEqual({ status: "learning", confirmations: 0, dueAt: null });
  });

  it("queues a due meaning check in the normal study plan", () => {
    const log = [event("scan", "sense", screeningAnswer("know"), start)];
    const assessment = assessmentStates(log);
    const queue = [{ senseId: "sense", hasRecall: true }];
    const settings = { dailyNew: 10, reviewCap: 120, catchUpActive: false };
    const today = { newDone: 0, reviewsDone: 0 };

    const before = planSession({
      cards: new Map(),
      queue,
      now: new Date(start + 10 * 60_000 - 1),
      settings,
      today,
      assessment,
    });
    expect(before.items.some((item) => item.kind === "verification")).toBe(false);

    const due = planSession({
      cards: new Map(),
      queue,
      now: new Date(start + 10 * 60_000),
      settings,
      today,
      assessment,
    });
    expect(due.items).toContainEqual({ kind: "verification", senseId: "sense", confirmation: 1 });
  });
});

describe("scan answers in the session plan", () => {
  it("teaches unsure words first, with a teaching card, inside the daily new limit", () => {
    const log = [event("u1", "unsure", screeningAnswer("unsure"), start)];
    const plan = planSession({
      cards: new Map(),
      queue: [
        { senseId: "plain-1", hasRecall: true },
        { senseId: "plain-2", hasRecall: true },
        { senseId: "unsure", hasRecall: true },
      ],
      now: new Date(start + 60_000),
      settings: { dailyNew: 2, reviewCap: 120, catchUpActive: false },
      today: { newDone: 0, reviewsDone: 0 },
      assessment: assessmentStates(log),
    });
    expect(plan.items[0]).toEqual({ kind: "intro", senseId: "unsure" });
    expect(plan.items.filter((i) => i.kind === "intro").map((i) => i.senseId)).toEqual(["unsure", "plain-1"]);
    expect(plan.newToday).toBe(2);
  });
});
