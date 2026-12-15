import { describe, expect, it } from "vitest";
import { extractGaps, parseClozePassage } from "@/lib/detCloze";
import { EXAMPLE_PASSAGES } from "../examples";

describe("example passages", () => {
  it("are A1-A2 passages with five to seven fair gaps", () => {
    expect(EXAMPLE_PASSAGES.length).toBeGreaterThanOrEqual(7);
    for (const p of EXAMPLE_PASSAGES) {
      expect(["A1", "A2"]).toContain(p.cefr);
      const gaps = extractGaps(parseClozePassage(p.body));
      expect(gaps.length).toBeGreaterThanOrEqual(5);
      expect(gaps.length).toBeLessThanOrEqual(7);
      for (const g of gaps) expect(g.missing.length).toBeGreaterThan(0);
    }
  });
});
