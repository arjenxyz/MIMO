import { describe, expect, it } from "vitest";
import { replay } from "../replay";
import { BACKLOG_PAUSE, MIN_NEW_WORDS, RECAP_GAP, planSession, requeueAfterMiss } from "../session";
import { createScheduler } from "../scheduler";
import type { ReviewEntry } from "../types";

const now = new Date("2026-12-11T09:00:00Z");
const queue = Array.from({ length: 300 }, (_, i) => ({ senseId: `s${i}`, hasRecall: true }));
const settings = { dailyNew: 10, reviewCap: 120, catchUpActive: false };

function seenLongAgo(n: number): ReviewEntry[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `r${i}`,
    senseId: `s${i}`,
    facet: "recognize" as const,
    grade: 3 as const,
    correct: true,
    ms: 5000,
    reviewedAt: new Date(now.getTime() - (20 + (i % 10)) * 86400000).toISOString(),
    deviceId: "d",
  }));
}

describe("planSession", () => {
  it("starts a fresh learner with new words, each introduced first", () => {
    const plan = planSession({ cards: new Map(), queue, now, settings, today: { newDone: 0, reviewsDone: 0 } });
    expect(plan.newToday).toBe(10);
    expect(plan.items[0]).toEqual({ kind: "intro", senseId: "s0" });
    // The first question about s0 comes a few places later, answered from memory.
    const first = plan.items.findIndex((i) => i.kind === "question" && i.senseId === "s0");
    expect(first).toBeGreaterThanOrEqual(4);
    expect(plan.items[first]).toMatchObject({ kind: "question", facet: "recognize", isNew: true });
    // Each new word is written once (Turkish to English), some places after its first question,
    // spread through the session rather than all at the end.
    const recaps = plan.items.filter((i) => i.kind === "question" && i.recap);
    expect(recaps.length).toBe(10);
    expect(recaps.every((i) => i.kind === "question" && i.facet === "recall")).toBe(true);
    for (const r of recaps) {
      const q = plan.items.findIndex((i) => i.kind === "question" && i.isNew && i.senseId === r.senseId);
      expect(plan.items.indexOf(r) - q).toBeGreaterThanOrEqual(3);
    }
    expect(plan.items.slice(-10).every((i) => i.kind === "question" && i.recap)).toBe(false);
    expect(RECAP_GAP).toBeGreaterThan(3);
    expect(plan.items.length).toBeLessThanOrEqual(40);
  });

  it("stops at the daily goal without locking, and goes on when asked", () => {
    const today = { newDone: 10, reviewsDone: 0 };
    const atGoal = planSession({ cards: new Map(), queue, now, settings, today });
    expect(atGoal.items).toEqual([]);
    expect(atGoal.limitReached).toBe(true);
    const more = planSession({ cards: new Map(), queue, now, settings: { ...settings, extraNew: 20 }, today });
    expect(more.newToday).toBe(20);
    expect(more.limitReached).toBe(false);
  });

  it("does not report a reached goal when no new words are left", () => {
    const plan = planSession({ cards: new Map(), queue: [], now, settings, today: { newDone: 10, reviewsDone: 0 } });
    expect(plan.limitReached).toBe(false);
  });

  it("pauses new words and plans a catch-up when the backlog is large", () => {
    const cards = replay(seenLongAgo(BACKLOG_PAUSE + 50));
    const plan = planSession({ cards, queue, now, settings, today: { newDone: 0, reviewsDone: 0 } });
    expect(plan.catchUpActive).toBe(true);
    expect(plan.newToday).toBe(0);
    expect(plan.items.every((i) => i.kind === "question" && !i.isNew)).toBe(true);
    expect(plan.daysToClear).toBeGreaterThan(1);
  });

  it("respects the daily review cap", () => {
    const cards = replay(seenLongAgo(60));
    const plan = planSession({ cards, queue, now, settings, today: { newDone: 0, reviewsDone: 110 } });
    expect(plan.items.filter((i) => i.kind === "question" && !i.isNew && !i.recap).length).toBeLessThanOrEqual(10);
  });

  it("leaves out cards whose pack is no longer on the device, keeping them", () => {
    const cards = replay(seenLongAgo(20));
    const plan = planSession({ cards, queue, now, settings, today: { newDone: 0, reviewsDone: 0 }, available: (id) => Number(id.slice(1)) >= 10 });
    const asked = plan.items.filter((i) => i.kind === "question" && !i.isNew && !i.recap).map((i) => i.senseId);
    expect(asked.length).toBe(10);
    expect(asked.every((id) => Number(id.slice(1)) >= 10)).toBe(true);
    // Two facets (recognize and the unlocked recall) for each of the 10 senses still on the device.
    expect(plan.dueTotal).toBe(20);
    expect(cards.size).toBe(20);
  });

  it("teaches one new meaning of a word per session, in order", () => {
    const q = [
      { senseId: "about-1", hasRecall: true },
      { senseId: "about-2", hasRecall: true },
      { senseId: "bank-1", hasRecall: true },
      { senseId: "about-3", hasRecall: true },
    ];
    const wordOf = (id: string) => id.split("-")[0];
    const first = planSession({ cards: new Map(), queue: q, now, settings, today: { newDone: 0, reviewsDone: 0 }, wordOf });
    const intros = (p: typeof first) => p.items.filter((i) => i.kind === "intro").map((i) => i.senseId);
    expect(intros(first)).toEqual(["about-1", "bank-1"]);
    const at = new Date(now.getTime() - 3 * 86400000).toISOString();
    const cards = replay([
      { id: "a", senseId: "about-1", facet: "recognize", grade: 3, correct: true, ms: 0, reviewedAt: at, deviceId: "d" },
      { id: "b", senseId: "bank-1", facet: "recognize", grade: 3, correct: true, ms: 0, reviewedAt: at, deviceId: "d" },
    ]);
    const later = planSession({ cards, queue: q, now, settings, today: { newDone: 0, reviewsDone: 0 }, wordOf });
    expect(intros(later)).toEqual(["about-2"]);
  });

  it("keeps places for a few new words even with many reviews due", () => {
    const cards = replay(seenLongAgo(60));
    const plan = planSession({ cards, queue, now, settings, today: { newDone: 0, reviewsDone: 0 } });
    expect(plan.catchUpActive).toBe(false);
    expect(plan.items.filter((i) => i.kind === "intro").length).toBe(MIN_NEW_WORDS);
    expect(plan.items.length).toBeLessThanOrEqual(40);
  });

  it("asks the weakest reviews first on a normal day", () => {
    const cards = replay(seenLongAgo(60));
    const plan = planSession({ cards, queue, now, settings, today: { newDone: 0, reviewsDone: 0 } });
    const sched = createScheduler();
    const r = (id: string) => sched.get_retrievability(cards.get(`${id}::recognize`)!.card, now, false);
    const asked = plan.items.filter((i) => i.kind === "question" && !i.isNew && !i.recap && i.facet === "recognize").map((i) => i.senseId);
    const left = [...cards.values()].filter((c) => c.facet === "recognize" && !asked.includes(c.senseId)).map((c) => c.senseId);
    expect(left.length).toBeGreaterThan(0);
    expect(Math.max(...asked.map(r))).toBeLessThanOrEqual(Math.min(...left.map(r)) + 1e-9);
  });

  it("shows a word learned today again after a miss, and asks it at most twice", () => {
    const items = [
      { kind: "intro" as const, senseId: "n" },
      ...[0, 1, 2].map((i) => ({ kind: "question" as const, senseId: `s${i}`, facet: "recognize" as const, isNew: false })),
      { kind: "question" as const, senseId: "n", facet: "recognize" as const, isNew: true },
      ...[3, 4, 5, 6, 7].map((i) => ({ kind: "question" as const, senseId: `s${i}`, facet: "recognize" as const, isNew: false })),
    ];
    const once = requeueAfterMiss(items, 4);
    expect(once[5]).toEqual({ kind: "intro", senseId: "n", again: true });
    const retry = once.findIndex((x, i) => i > 5 && x.kind === "question" && x.senseId === "n");
    expect(retry).toBeGreaterThan(5);
    const twice = requeueAfterMiss(once, retry);
    expect(twice).toBe(once);
  });

  it("puts a missed question back a few places later", () => {
    const items = [0, 1, 2, 3, 4, 5].map((i) => ({ kind: "question" as const, senseId: `s${i}`, facet: "recognize" as const, isNew: false }));
    const next = requeueAfterMiss(items, 0);
    expect(next.length).toBe(7);
    expect(next[5]).toMatchObject({ senseId: "s0" });
  });

  it("stops putting a question back after three tries", () => {
    let items = [0, 1, 2, 3, 4, 5].map((i) => ({ kind: "question" as const, senseId: `s${i}`, facet: "recognize" as const, isNew: false })) as ReturnType<typeof requeueAfterMiss>;
    items = requeueAfterMiss(items, 0);
    items = requeueAfterMiss(items, 5);
    const again = requeueAfterMiss(items, 9);
    expect(again.filter((i) => i.senseId === "s0").length).toBe(3);
  });
});

describe("facet unlock", () => {
  it("does not ask a harder facet on the same day the easier one was answered", () => {
    const at = new Date(now.getTime() - 60_000).toISOString();
    const cards = replay([{ id: "k", senseId: "s0", facet: "recognize", grade: 4, correct: true, ms: 0, reviewedAt: at, deviceId: "d" }]);
    const plan = planSession({ cards, queue: queue.slice(0, 1), now, settings, today: { newDone: 0, reviewsDone: 0 } });
    expect(plan.items.some((i) => i.kind === "question" && i.facet === "recall")).toBe(false);
    const later = planSession({ cards, queue: queue.slice(0, 1), now: new Date(now.getTime() + 3 * 86400000), settings, today: { newDone: 0, reviewsDone: 0 } });
    expect(later.items.some((i) => i.kind === "question" && i.facet === "recall")).toBe(true);
  });
});
