import { describe, expect, it } from "vitest";
import { drawDay, drawMeadow, skyAt } from "./meadow";

const at = (o: Partial<Parameters<typeof drawMeadow>[0]> = {}) =>
  drawMeadow({ width: 390, height: 600, horizon: 240, big: 190, sky: "evening", bloom: 0, fading: 0, sprouts: 0, ...o });

describe("meadow", () => {
  it("picks the sky by the hour", () => {
    expect([4, 5, 11, 12, 17, 18, 20, 21, 0].map(skyAt)).toEqual(["night", "morning", "morning", "day", "day", "evening", "evening", "night", "night"]);
  });

  it("draws the same picture for the same input", () => {
    expect(at({ bloom: 12, fading: 2, sprouts: 5 })).toEqual(at({ bloom: 12, fading: 2, sprouts: 5 }));
  });

  it("grows one flower for each word until the meadow is full", () => {
    for (const width of [320, 390, 700, 1126]) {
      expect(at({ width }).bloom).toBe(0);
      expect(at({ width, bloom: 7 }).bloom).toBe(7);
      const full = at({ width, bloom: 5000 }).bloom;
      expect(full).toBeGreaterThan(15);
      expect(at({ width, bloom: full }).bloom).toBe(full);
    }
  });

  it("keeps the names of fading words inside the picture and apart", () => {
    for (const width of [320, 390, 560, 700, 899, 900, 1126]) {
      const { tags } = at({ width, fading: 9 });
      expect(tags).toHaveLength(3);
      const named = tags.slice(0, width >= 560 ? 3 : 2).sort((a, b) => a.x - b.x);
      for (const t of named) {
        expect(t.x).toBeGreaterThan(66);
        expect(t.x).toBeLessThan(width - 66);
      }
      for (let i = 1; i < named.length; i++) expect(named[i].x - named[i - 1].x).toBeGreaterThan(132);
    }
  });

  it("never writes a broken number", () => {
    for (const sky of ["morning", "day", "evening", "night"] as const) {
      const m = at({ sky, bloom: 80, fading: 3, sprouts: 8, width: 1126 });
      expect(m.back + m.front).not.toMatch(/NaN|undefined|Infinity/);
    }
    expect((["done", "missed", "ahead"] as const).map((s) => drawDay(s, 4)).join("")).not.toMatch(/NaN|undefined/);
  });
});
