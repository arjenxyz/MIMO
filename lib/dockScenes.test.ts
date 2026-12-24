import { describe, expect, it } from "vitest";
import { DOCK_PICTURES, dockPicture } from "./dockPictures";
import { paintBack, pen, SCENES } from "./dockScenes";
import { HILL_H } from "./pixelHill";

describe("dock scenes", () => {
  it("has a drawing for every name, and the first colour is right", () => {
    expect(DOCK_PICTURES.slice(2).map((p) => [p.id, p.top])).toEqual(SCENES.map((s) => [s.id, s.sky[0]]));
    expect(new Set(DOCK_PICTURES.map((p) => p.name)).size).toBe(DOCK_PICTURES.length);
    expect(dockPicture("not there").id).toBe("hill");
  });
  it.each(SCENES.map((s) => [s.id, s] as const))("%s: whole pixels in known colours on every width, also after hours", (_, s) => {
    for (const w of [100, 132, 215]) {
      let filled = 0;
      let colour = "";
      const wrong: unknown[] = [];
      const c = {
        set fillStyle(v: string) {
          colour = String(v);
        },
        fillRect(x: number, y: number, a: number, b: number) {
          if (x === 0 && a === w && b === 1) filled++;
          if (![x, y, a, b].every(Number.isInteger) || a < 0 || b < 0 || !/^(#[0-9a-f]{6}|rgba\([\d.,]+\))$/.test(colour)) wrong.push([x, y, a, b, colour]);
        },
      } as unknown as CanvasRenderingContext2D;
      paintBack(c, s, w);
      expect(filled).toBeGreaterThanOrEqual(HILL_H);
      for (const t of [1, 12, 63, 200_000]) s.live(pen(c, w), t);
      expect(wrong.slice(0, 5)).toEqual([]);
    }
  });
});
