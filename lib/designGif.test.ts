import { describe, expect, it } from "vitest";
import { alike, calm, closes, gif, greys, places, sheetShape, slip, thereAndBack } from "./designGif";
import { SHEET } from "./designPrompt";
import { SPEC } from "./designSpec";
import type { ItemKind } from "./market";

const KINDS: ItemKind[] = ["frame", "card", "banner"];
const paint = (w: number, h: number, f: (x: number, y: number) => number[]) => {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(f(x, y), (y * w + x) * 4);
  return { data, w, h };
};
const hill = (dx = 0, dy = 0) => greys(paint(60, 60, (x, y) => (Math.hypot(x + dx - 30, y + dy - 34) < 16 ? [200, 60, 40, 255] : [20, (y + dy) * 3, 120, 255])));

describe("moving pictures", () => {
  it("has places in the shape of the thing itself, in both sizes picture tools make", () => {
    for (const k of KINDS) {
      const all = places(k, SHEET[k].w, SHEET[k].h);
      expect(all).toHaveLength(SHEET[k].cols * SHEET[k].rows);
      for (const p of all) expect(p.w / p.h).toBeCloseTo(SPEC[k].w / SPEC[k].h, 2);
      expect([[1536, 1024], [1024, 1536]]).toContainEqual([SHEET[k].w, SHEET[k].h]);
      expect(sheetShape(k, 1200, (1200 * SHEET[k].h) / SHEET[k].w)).toBe(true);
    }
    expect(sheetShape("frame", 1024, 1024)).toBe(false);
    expect(sheetShape("banner", 1536, 1024)).toBe(false);
  });
  it("knows a sheet from a normal picture", () => {
    expect(alike([hill(), hill(1), hill(0, 1)], 60, 60)).toBe(true);
    const sky = greys(paint(60, 60, () => [150, 200, 250, 255]));
    expect(alike([hill(), sky], 60, 60)).toBe(false);
  });
  it("finds how far a place has slipped", () => {
    expect(slip(hill(), hill(3, -2), 60, 60, 5)).toEqual({ x: -3, y: 2 });
    expect(slip(hill(), hill(), 60, 60, 5)).toEqual({ x: 0, y: 0 });
  });
  it("goes there and back, and lets a closed video go round", () => {
    expect(thereAndBack(4)).toEqual([0, 1, 2, 3, 2, 1]);
    expect(thereAndBack(2)).toEqual([0, 1]);
    expect(closes([0, 3, 6, 3, 1].map((x) => hill(x)), 60, 60)).toBe(true);
    expect(closes([0, 2, 4, 6, 8].map((x) => hill(x)), 60, 60)).toBe(false);
  });
  it("keeps still parts still", () => {
    const a = paint(2, 1, () => [100, 100, 100, 255]).data;
    const b = paint(2, 1, (x) => (x ? [200, 100, 100, 255] : [104, 98, 101, 255])).data;
    calm(a, b, 24);
    expect([...b.slice(0, 3), b[4]]).toEqual([100, 100, 100, 200]);
  });
  it("writes a GIF that repeats, and only what changed when nothing is empty", () => {
    const step = (at: number) => paint(80, 40, (x, y) => (Math.abs(x - at) < 6 && y > 20 ? [250, 200, 40, 255] : [x * 3, y * 5, 90, 255])).data;
    const all = [20, 24, 28, 32].map(step);
    const small = gif(all, 80, 40, 200, 64, false);
    const text = String.fromCharCode(...small.slice(0, 6));
    expect(text).toBe("GIF89a");
    expect(String.fromCharCode(...small)).toContain("NETSCAPE2.0");
    expect(small.at(-1)).toBe(0x3b);
    expect([small[6], small[8]]).toEqual([80, 40]);
    expect(small.length).toBeLessThan(gif(all, 80, 40, 200, 64, true).length * 0.6);
  });
});
