import { describe, expect, it } from "vitest";
import { SAMPLE_PACK } from "@/lib/content/sample";
import { buildLiveQuestions } from "./questions";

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
