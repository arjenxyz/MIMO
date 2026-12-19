import { describe, expect, it } from "vitest";
import { SAMPLE_PACK } from "@/lib/content/sample";
import { buildLiveQuestions, spellAlike } from "./questions";

describe("buildLiveQuestions", () => {
  it("makes questions with four different options and the right answer among them", () => {
    const qs = buildLiveQuestions(SAMPLE_PACK, 5);
    expect(qs.length).toBe(5);
    for (const q of qs) {
      expect(q.o.length).toBe(4);
      expect(new Set(q.o).size).toBe(4);
      const entry = SAMPLE_PACK.entries.find((e) => e.lemma === q.p)!;
      expect(q.o[q.a]).toBe(entry.senses[0].tr.slice(0, 80));
    }
    expect(new Set(qs.map((q) => q.p)).size).toBe(5);
  });
});

describe("buildLiveQuestions with several packs", () => {
  const half = (n: number) => ({
    ...SAMPLE_PACK,
    id: `p${n}`,
    entries: SAMPLE_PACK.entries.filter((_, i) => i % 2 === n),
  });

  it("shares the questions between the packs and keeps four options", () => {
    const a = half(0);
    const b = half(1);
    const qs = buildLiveQuestions([a, b], 6);
    expect(qs.length).toBe(6);
    const fromA = qs.filter((q) => a.entries.some((e) => e.lemma === q.p)).length;
    expect(fromA).toBe(3);
    for (const q of qs) expect(new Set(q.o).size).toBe(4);
  });

  it("never asks for more questions than there are words", () => {
    const qs = buildLiveQuestions([SAMPLE_PACK, SAMPLE_PACK], 500);
    expect(qs.length).toBe(new Set(SAMPLE_PACK.entries.filter((e) => e.senses[0]?.tr).map((e) => e.lemma.toLowerCase())).size);
  });
});

describe("hard options and recent words", () => {
  it("puts words asked lately at the end", () => {
    const all = SAMPLE_PACK.entries.filter((e) => e.senses[0]?.tr).map((e) => e.lemma);
    const recent = all.slice(0, all.length - 3);
    const qs = buildLiveQuestions(SAMPLE_PACK, 3, { recent });
    expect(qs.map((q) => q.p).sort()).toEqual(all.slice(-3).sort());
  });

  it("gives four different options of the same word type when it can", () => {
    const qs = buildLiveQuestions(SAMPLE_PACK, 8, { level: "hard" });
    expect(qs.length).toBe(8);
    for (const q of qs) {
      expect(new Set(q.o).size).toBe(4);
      const entry = SAMPLE_PACK.entries.find((e) => e.lemma === q.p)!;
      expect(q.o[q.a]).toBe(entry.senses[0].tr.slice(0, 80));
    }
  });

  it("scores spellings", () => {
    expect(spellAlike("afford", "affair")).toBeGreaterThan(0.4);
    expect(spellAlike("dog", "elephant")).toBeLessThan(0.2);
  });
});
