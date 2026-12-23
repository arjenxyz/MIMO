import { describe, expect, it } from "vitest";
import { drawBurrow } from "./burrow";

describe("Mimo's room", () => {
  it("draws at every width with real numbers, and Mimo stays inside", () => {
    for (const sky of ["morning", "day", "evening", "night"] as const)
      for (const width of [320, 390, 620, 820, 1064, 1190]) {
        const height = width >= 900 ? 282 : 236;
        const a = drawBurrow({ width, height, sky });
        expect(a.svg).not.toMatch(/NaN|undefined|Infinity/);
        for (const p of [a.stand, a.bed]) {
          expect(p.x).toBeGreaterThan(40);
          expect(p.x).toBeLessThan(width - 40);
          expect(p.y).toBeLessThan(height);
        }
        expect(drawBurrow({ width, height, sky })).toEqual(a);
      }
  });
});
