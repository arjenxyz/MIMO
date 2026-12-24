import { describe, expect, it } from "vitest";
import { BADGE_ART, RANK_ART } from "./badgeArt";
import { BADGES, RANKS, calendar, dayOf, journey, rankOf } from "./journey";
import type { SenseInfo } from "./store/LearnerProvider";
import type { Pack } from "./content/types";
import type { CardKey, CardState, ReviewEntry } from "./engine/types";

let n = 0;
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);
const rev = (word: string, when: Date, correct = true): ReviewEntry => ({ id: `r${n++}`, senseId: `s-${word}`, facet: "recognize", grade: 3, correct, ms: 1, reviewedAt: when.toISOString(), deviceId: "d" });
function world(reviews: ReviewEntry[], packs: Pack[] = []) {
  const ids = [...new Set(reviews.map((r) => r.senseId))];
  const senses = new Map(ids.map((id) => [id, { entry: { lemma: id.slice(2) }, sense: { hasRecall: true } } as unknown as SenseInfo]));
  const cards = new Map(ids.map((id) => [`${id}::recognize` as CardKey, { senseId: id } as unknown as CardState]));
  return { reviews, senses, cards, packs };
}
const badge = (j: ReturnType<typeof journey>, id: string) => j.badges.find((b) => b.id === id)!;

describe("journey", () => {
  it("is empty and calm for a new learner", () => {
    const j = journey(world([]), at(2026, 12, 24));
    expect(j).toMatchObject({ streak: 0, bestStreak: 0, since: null, words: 0, answers: 0, bestWeek: null });
    expect(j.badges).toHaveLength(BADGES.length);
    expect(j.badges.some((b) => b.won)).toBe(false);
  });

  it("counts days in a row, also over a month's end, and lets today still be open", () => {
    const days = [28, 29, 30].map((d) => rev("a", at(2026, 11, d))).concat([1, 2, 3, 4].map((d) => rev("a", at(2026, 12, d))));
    const j = journey(world(days), at(2026, 12, 5, 9));
    expect(j.streak).toBe(7);
    expect(badge(j, "days-7")).toMatchObject({ won: true, now: 7 });
    expect(dayOf(badge(j, "days-7").on!)).toBe("2026-12-04");
    const later = journey(world(days), at(2026, 12, 9));
    expect(later.streak).toBe(0);
    expect(later.bestStreak).toBe(7);
    expect(badge(later, "days-7").won).toBe(true);
  });

  it("finds the best week, from Monday to Sunday", () => {
    const j = journey(world([rev("a", at(2026, 12, 13)), rev("a", at(2026, 12, 14)), rev("b", at(2026, 12, 20))]), at(2026, 12, 24));
    expect(dayOf(j.bestWeek!.from)).toBe("2026-12-14");
    expect(j.bestWeek!.answers).toBe(2);
  });

  it("gives word, memory and right-answer badges only when they are earned", () => {
    const words = Array.from({ length: 100 }, (_, i) => rev(`w${i}`, at(2026, 11, 2, 10)));
    const before = journey(world([...words, ...words.slice(0, 10).map((r) => rev(r.senseId.slice(2), at(2026, 11, 20)))]), at(2026, 12, 24));
    expect(badge(before, "word-100").won).toBe(true);
    expect(badge(before, "word-500")).toMatchObject({ won: false, now: 100, goal: 500 });
    expect(badge(before, "right-20").won).toBe(true);
    expect(badge(before, "strong-10").now).toBe(0);
    const after = journey(world([...words, ...words.slice(0, 10).map((r) => rev(r.senseId.slice(2), at(2026, 11, 25)))]), at(2026, 12, 24));
    expect(badge(after, "strong-10").won).toBe(true);
    const wrong = journey(world(Array.from({ length: 30 }, (_, i) => rev("a", at(2026, 12, 1), i % 10 !== 9))), at(2026, 12, 24));
    expect(badge(wrong, "right-20")).toMatchObject({ won: false, now: 9 });
  });

  it("shows the pack that is closest to done", () => {
    const pack = (id: string, words: string[]) => ({ id, kind: "official", entries: words.map((w) => ({ lemma: w, senses: [{ id: `s-${w}` }] })) }) as unknown as Pack;
    const w = world([rev("a", at(2026, 12, 1)), rev("b", at(2026, 12, 1))], [pack("p", ["a", "x", "y", "z"]), pack("q", ["a", "b", "c"]), pack("e", ["n"])]);
    expect(badge(journey(w), "pack-1")).toMatchObject({ now: 2, goal: 3, won: false });
    w.packs.push(pack("done", ["a", "b"]));
    expect(badge(journey(w), "pack-1").won).toBe(true);
  });

  it("ranks grow with the words, and every badge and rank has a drawing", () => {
    expect([0, 9, 10, 149, 150, 5000].map((x) => rankOf(x).name)).toEqual(["Seed", "Seed", "Leaf", "Bud", "Flower", "Lake"]);
    expect(rankOf(5000)).toMatchObject({ next: null, share: 1 });
    expect(RANK_ART).toHaveLength(RANKS.length);
    for (const id of BADGES) expect(BADGE_ART[id].art).toContain("<");
    expect(JSON.stringify([BADGE_ART, RANK_ART])).not.toMatch(/NaN|undefined/);
  });

  it("makes a calendar that ends this week and leaves out coming days", () => {
    const c = calendar(new Map([["2026-12-21", 4]]), 16, at(2026, 12, 24));
    expect(c).toHaveLength(16);
    expect(c[15].map((d) => d?.n ?? null)).toEqual([4, 0, 0, 0, null, null, null]);
    expect(dayOf(c[0][0]!.date)).toBe("2026-09-07");
  });
});
