import { describe, expect, it } from "vitest";
import { POND, TALL_FADING, TALL_SKY, WIDE_FADING, WIDE_SKY, drawBalloon, drawFish, drawPad, drawReeds, drawRidge, drawWave, drawWeed } from "./pond";

/** How light a colour is, 0–1 (WCAG). */
function light(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe("pond", () => {
  it("keeps the writing readable at every hour", () => {
    for (const look of Object.values(POND)) {
      expect(contrast("#ffffff", look.sky[0])).toBeGreaterThan(4.5);
      expect(contrast("#e0eaff", look.water[0])).toBeGreaterThan(4);
      for (const c of look.water.slice(1)) expect(contrast("#d3deff", c)).toBeGreaterThan(4.5);
      expect(contrast("#b9c6ff", look.floor)).toBeGreaterThan(7);
    }
  });

  it("hangs every balloon inside the sky", () => {
    for (const b of [...WIDE_SKY, ...TALL_SKY]) {
      expect(b.x).toBeGreaterThan(0);
      expect(b.x).toBeLessThan(100);
      expect(b.y).toBeGreaterThan(25);
      expect(b.y).toBeLessThan(85);
    }
  });

  it("keeps the named balloons of fading words apart", () => {
    const apart = (list: number[], width: number) => list.sort((a, b) => a - b).every((v, i) => !i || ((v - list[i - 1]) / 100) * width > 100);
    expect(apart([...WIDE_FADING], 700)).toBe(true);
    expect(apart(TALL_FADING.slice(0, 2), 320)).toBe(true);
  });

  it("slides its waves without a seam", () => {
    // The wave repeats every 120, so the same two curves come back.
    expect(drawWave(480, 40, 7).startsWith("M0 40V7Q30 0 60 7Q90 14 120 7Q150 0 180 7")).toBe(true);
  });

  it("never writes a broken number", () => {
    const all = [
      ...(["coral", "white", "lime", "lilac", "pink"] as const).map(drawBalloon),
      ...(["coral", "lime", "white", "pink"] as const).map(drawFish),
      drawPad(),
      drawPad("pink", true),
      drawReeds([110, 150, 96]),
      drawWeed(96),
      drawWave(0, 10, 4),
      drawRidge(390, 250, 60, 14, 0.8, 150),
    ].join("");
    expect(all).not.toMatch(/NaN|undefined|Infinity/);
  });
});
