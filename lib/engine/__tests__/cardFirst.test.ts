import { describe, expect, it } from "vitest";
import { planSession, requeueAfterMiss, teachAfterCheckMiss, type SessionItem } from "../session";
import { replay } from "../replay";
import { assessmentStates, makeAssessmentReview, screeningAnswer, verificationAnswer } from "../assessment";
import type { CardKey, CardState, ReviewEntry } from "../types";
import { cardKey } from "../types";

/** Every question about a word the learner has no cards for yet must come after that word's card. */
function questionBeforeCard(items: SessionItem[], cards: Map<CardKey, CardState>): string[] {
  const bad: string[] = [];
  const shown = new Set<string>();
  const known = new Set([...cards.values()].map((c) => c.senseId));
  items.forEach((it, i) => {
    if (it.kind === "intro") shown.add(it.senseId);
    if (it.kind !== "question") return;
    if ((it.isNew || !known.has(it.senseId)) && !shown.has(it.senseId)) bad.push(`${i}:${it.senseId}`);
  });
  return bad;
}

describe("a word's card always comes before its first question", () => {
  it("holds over three weeks, with scan answers, misses, failed checks and extra rounds", () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const queue = Array.from({ length: 400 }, (_, i) => ({ senseId: `w${i}`, hasRecall: i % 5 !== 0 }));
    const start = new Date("2027-02-01T08:00:00Z");
    const log: ReviewEntry[] = [];
    // The scan: some words "I know it", some "not sure", some "no".
    for (let i = 0; i < 90; i++) {
      const choice = i % 3 === 0 ? "know" : i % 3 === 1 ? "unsure" : "unknown";
      log.push(makeAssessmentReview(`w${i}`, "recognize", screeningAnswer(choice), "d", new Date(start.getTime() - 3600e3)));
    }
    let settings = { dailyNew: 12, reviewCap: 120, catchUpActive: false };
    let n = 0;
    const problems: string[] = [];
    for (let day = 0; day < 21; day++) {
      for (let round = 0; round < 2; round++) {
        const now = new Date(start.getTime() + day * 864e5 + round * 3600e3);
        const cards = replay(log);
        const today = { newDone: round ? 12 : 0, reviewsDone: 0 };
        const plan = planSession({ cards, queue, now, settings: { ...settings, extraNew: round ? 6 : 0 }, today, assessment: assessmentStates(log) });
        settings = { ...settings, catchUpActive: plan.catchUpActive };
        let items = plan.items;
        for (let i = 0; i < items.length; i++) {
          const it = items[i];
          const at = new Date(now.getTime() + i * 9000);
          if (it.kind === "intro") continue;
          const ok = rnd() < 0.72;
          if (it.kind === "verification") {
            log.push(makeAssessmentReview(it.senseId, "recognize", verificationAnswer(ok), "d", at));
            if (!ok) items = teachAfterCheckMiss(items, i);
            continue;
          }
          log.push({ id: `r${n++}`, senseId: it.senseId, facet: it.facet, grade: ok ? 3 : 1, correct: ok, ms: 5000, reviewedAt: at.toISOString(), deviceId: "d" });
          if (!ok) items = requeueAfterMiss(items, i);
        }
        for (const b of questionBeforeCard(items, cards)) problems.push(`day ${day + 1} round ${round + 1} item ${b}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("teaches a word right after it misses its check, then asks it as a new word", () => {
    const items: SessionItem[] = [
      { kind: "verification", senseId: "k", confirmation: 1 },
      ...[0, 1, 2, 3, 4].map((i) => ({ kind: "question" as const, senseId: `s${i}`, facet: "recognize" as const, isNew: false })),
    ];
    const next = teachAfterCheckMiss(items, 0);
    expect(next[1]).toEqual({ kind: "intro", senseId: "k", fromCheck: true });
    const q = next.findIndex((x) => x.kind === "question" && x.senseId === "k");
    expect(q).toBeGreaterThan(2);
    expect(next[q]).toMatchObject({ isNew: true, facet: "recognize" });
    expect(cardKey("k", "recognize")).toBe("k::recognize");
  });
});
