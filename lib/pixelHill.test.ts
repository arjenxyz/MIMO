import { describe, expect, it } from "vitest";
import { HILL_H, HILL_SKY, paintHill } from "./pixelHill";

const SKIES = ["morning", "day", "evening", "night"] as const;
describe("pixel hill", () => {
  it("covers every width with known colours, at every hour", () => {
    for (const sky of SKIES)
      for (const [w, tick] of [[116, 1], [160, 12], [132, 62]]) {
        const seen = new Set<string>();
        let filled = 0;
        let colour = "";
        const c = {
          set fillStyle(v: string) {
            colour = v;
          },
          fillRect(x: number, y: number, a: number, b: number) {
            seen.add(String(colour));
            if (x === 0 && a === w && b === 1) filled++;
            if ([x, y, a, b].some((n) => !Number.isInteger(n))) throw new Error("half a pixel");
          },
        } as unknown as CanvasRenderingContext2D;
        paintHill(c, { w, sky, tick, hat: "santa" });
        expect(filled).toBe(HILL_H);
        expect([...seen].filter((x) => !/^(#[0-9a-f]{6}|rgba\(.+\))$/.test(x))).toEqual([]);
        expect(HILL_SKY[sky]).toMatch(/^#/);
      }
  });
});
