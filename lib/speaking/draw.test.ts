import { describe, expect, it } from "vitest";
import { drawFor, fairIndex } from "./draw";
import { SPEAKING_QUESTIONS, SPEAKING_TOPICS } from "./questions";

describe("speaking questions", () => {
  it("has the 110 questions, each in a known topic", () => {
    expect(SPEAKING_QUESTIONS).toHaveLength(110);
    expect(SPEAKING_QUESTIONS.map((q) => q.n)).toEqual(Array.from({ length: 110 }, (_, i) => i + 1));
    const keys = new Set(SPEAKING_TOPICS.map((t) => t.key));
    for (const q of SPEAKING_QUESTIONS) expect(keys.has(q.t)).toBe(true);
  });
});

describe("fair draw", () => {
  it("never gives a speaker the same question twice", () => {
    const pool = SPEAKING_QUESTIONS.map((q) => q.n);
    const had: number[] = [];
    for (let i = 0; i < 110; i++) {
      const n = drawFor(pool, had)!;
      expect(had).not.toContain(n);
      had.push(n);
    }
    expect(drawFor(pool, had)).toBeNull();
  });

  it("lets another speaker get a question someone else had", () => {
    const pool = [1, 2];
    expect([1, 2]).toContain(drawFor(pool, [])!);
    expect(drawFor(pool, [1])).toBe(2);
  });

  it("throws away numbers that would make some questions more likely", () => {
    const seq = [2 ** 32 - 1, 5];
    let i = 0;
    const fake = (b: Uint32Array) => ((b[0] = seq[i++]), b);
    expect(fairIndex(3, fake)).toBe(5 % 3);
    expect(i).toBe(2);
  });

  it("gives every question about the same chance", () => {
    const counts = new Array(5).fill(0);
    for (let i = 0; i < 20000; i++) counts[fairIndex(5)]++;
    for (const c of counts) expect(Math.abs(c - 4000)).toBeLessThan(400);
  });
});
