import { describe, expect, it } from "vitest";
import { M_LEVELS, makeMystery, mysteryFromTitle, mysteryQuestions, mysteryTitle, proofOf, solutions, teamOf } from "./mystery";

describe("detective mysteries", () => {
  const seeds = Array.from({ length: 60 }, (_, i) => 10000 + i * 1373);

  it("always has exactly one answer, from the clues alone", () => {
    for (const level of M_LEVELS)
      for (const seed of seeds) {
        const m = makeMystery(seed, level, 3);
        const left = solutions(m.clues);
        expect(left).toHaveLength(1);
        expect(left[0]).toEqual(m.solution);
      }
  });

  it("gives every team at least two clues", () => {
    for (const teams of [1, 2, 3, 4])
      for (const seed of seeds.slice(0, 20)) {
        const m = makeMystery(seed, "B1", teams);
        for (let t = 0; t < teams; t++) expect(m.clues.filter((c) => c.team === t).length).toBeGreaterThanOrEqual(2);
      }
  });

  it("makes questions the live game accepts", () => {
    for (const level of M_LEVELS)
      for (const seed of seeds) {
        const m = makeMystery(seed, level, 2);
        const qs = mysteryQuestions(m);
        expect(qs.length).toBeGreaterThanOrEqual(6);
        for (const q of qs) {
          expect(q.p.length).toBeLessThanOrEqual(80);
          expect(q.o.length).toBe(4);
          expect(new Set(q.o).size).toBe(4);
          for (const o of q.o) expect(o.length).toBeLessThanOrEqual(80);
          expect(q.a).toBeGreaterThanOrEqual(0);
          expect(q.a).toBeLessThan(4);
        }
      }
  });

  it("can prove every answer it asks for", () => {
    for (const seed of seeds.slice(0, 15)) {
      const m = makeMystery(seed, "B1", 3);
      for (const q of m.questions) if (q.fact) expect(proofOf(m, q.fact).length).toBeGreaterThan(0);
    }
  });

  it("is the same mystery on every screen", () => {
    const t = mysteryTitle(48213, "A2", 3);
    expect(t.length).toBeLessThanOrEqual(80);
    const a = mysteryFromTitle(t)!;
    const b = makeMystery(48213, "A2", 3);
    expect(a.clues.map((c) => c.text)).toEqual(b.clues.map((c) => c.text));
    expect(mysteryQuestions(a)).toEqual(mysteryQuestions(b));
    expect(mysteryFromTitle("A1 · Parts 1, 2")).toBeNull();
  });

  it("splits players into teams the same way everywhere", () => {
    const ids = Array.from({ length: 40 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`);
    const counts = [0, 0, 0, 0];
    for (const id of ids) counts[teamOf(id, 4)]++;
    expect(Math.min(...counts)).toBeGreaterThan(3);
  });
});
