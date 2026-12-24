import { describe, expect, it } from "vitest";
import { LENGTH, SHOTS, cuesBetween, lineAt, shotAt } from "./episode1";

describe("SPROUT episode 1", () => {
  it("is between two and a half and three and a half minutes", () => {
    expect(LENGTH).toBeGreaterThan(150);
    expect(LENGTH).toBeLessThan(210);
  });
  it("keeps every line and sound inside its shot, one line at a time, with time to read it", () => {
    expect(new Set(SHOTS.map((s) => s.id)).size).toBe(SHOTS.length);
    for (const s of SHOTS) {
      let last = 0;
      for (const l of s.lines) {
        expect(l.at, l.en).toBeGreaterThanOrEqual(last);
        expect(l.to, l.en).toBeLessThanOrEqual(s.len);
        expect(Math.max(l.en.length, l.tr.length) / (l.to - l.at), l.en).toBeLessThan(18);
        last = l.to;
      }
      for (const c of s.cues) expect(c.at).toBeLessThan(s.len);
    }
  });
  it("finds the shot, the line and the sounds of a moment", () => {
    expect(shotAt(0).shot.id).toBe("morning");
    expect(shotAt(SHOTS[0].len).shot.id).toBe(SHOTS[1].id);
    expect(shotAt(9999)).toMatchObject({ index: SHOTS.length - 1, t: SHOTS[SHOTS.length - 1].len });
    expect(lineAt(SHOTS[0], 4.5)?.who).toBe("MIMO");
    expect(lineAt(SHOTS[0], 0)).toBeNull();
    expect(cuesBetween(-1, LENGTH)).toHaveLength(SHOTS.reduce((n, s) => n + s.cues.length, 0));
    expect(cuesBetween(4, 4)).toEqual([]);
  });
});
