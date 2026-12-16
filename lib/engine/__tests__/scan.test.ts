import { describe, expect, it } from "vitest";
import type { Pack } from "@/lib/content/types";
import { countAnswers, wordsToScan } from "@/app/ui/scan/shared";
import { cardKey, type CardState } from "@/lib/engine/types";
import type { AssessmentState } from "@/lib/engine/assessment";

const sense = (id: string) => ({ id, position: 1, tr: id, en: id, hasRecall: true, examples: [] });
const pack = {
  id: "ox3000-a1-1",
  name: "A1",
  description: "",
  color: "#000",
  kind: "official",
  version: 1,
  count: 4,
  senseIds: ["b1", "a1", "a2", "c1"],
  entries: [
    { id: "a", lemma: "apple", pos: "noun", senses: [sense("a1"), sense("a2")] },
    { id: "b", lemma: "bed", pos: "noun", senses: [sense("b1")] },
    { id: "c", lemma: "cat", pos: "noun", senses: [sense("c1")] },
  ],
} as unknown as Pack;

describe("wordsToScan", () => {
  it("asks once per word, in the pack's order", () => {
    expect(wordsToScan(pack).map((w) => [w.entry.lemma, w.senseId])).toEqual([
      ["bed", "b1"],
      ["apple", "a1"],
      ["cat", "c1"],
    ]);
  });

  it("skips words already studied or already answered", () => {
    const cards = new Map([[cardKey("a2", "recognize"), {} as CardState]]);
    const assessment = new Map([["c1", {} as AssessmentState]]);
    expect(wordsToScan(pack, cards, assessment).map((w) => w.entry.lemma)).toEqual(["bed"]);
  });

  it("counts answers", () => {
    expect(countAnswers({ a: "know", b: "know", c: "unsure" })).toEqual({ know: 2, unsure: 1, unknown: 0 });
  });
});
