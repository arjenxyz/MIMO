import { describe, expect, it } from "vitest";
import { GEAR_H, GEAR_W, gearFrame, type Gear } from "./palGear";
import { palTheme } from "./palTheme";
import { speedOf, tossOf } from "./palToss";
import { PAL_COLORS } from "./pixelPal";
import { SPECIAL_DAYS, specialDayById } from "./specialDays";

describe("what a throw means", () => {
  it("knows up, down, side and a soft drop", () => {
    expect(tossOf(100, -1500)).toBe("up");
    expect(tossOf(-200, 1400)).toBe("down");
    expect(tossOf(1500, -300)).toBe("side");
    expect(tossOf(120, 60)).toBe("drop");
  });
  it("measures the last moment only", () => {
    const run = [0, 20, 40, 60].map((t) => ({ x: 0, y: -t * 2, t }));
    expect(speedOf(run, 60).y).toBeCloseTo(-2000);
    // The hand stopped before it let go.
    expect(speedOf(run, 400)).toEqual({ x: 0, y: 0 });
    expect(speedOf(run, 60, 900).y).toBe(-900);
  });
});

describe("the things around Mimo", () => {
  it("always draws a full grid with known colours", () => {
    const all: Omit<Gear, "tick">[] = [{}, { chute: true }, { chute: true, silk: "flag", hand: "flag" }, { chute: true, silk: "candy" }, { rocket: 1 }, { rocket: 2 }, { dizzy: true }, { hand: "flag", left: true }, { hand: "carnation" }];
    for (const g of all)
      for (let tick = 0; tick < 30; tick++) {
        const f = gearFrame({ ...g, tick });
        expect(f).toHaveLength(GEAR_H);
        expect(f.every((row) => row.length === GEAR_W)).toBe(true);
        expect([...new Set(f.join(""))].filter((c) => c !== "." && !(c in PAL_COLORS))).toEqual([]);
      }
  });
});

describe("the clothes of the day", () => {
  it("has clothes for every special day, and quiet ones for remembrance", () => {
    for (const d of SPECIAL_DAYS) {
      const t = palTheme(d, d);
      expect(t).not.toBeNull();
      expect(!!t!.calm).toBe(d.kind === "remember");
      if (t!.calm) expect(t!.hat || t!.snow || t!.fireworks || t!.silk).toBeFalsy();
    }
  });
  it("is winter from 15 December to 5 January", () => {
    const on = (month: number, day: number) => palTheme({ month, day }, null)?.id ?? null;
    expect([on(12, 14), on(12, 15), on(12, 31), on(1, 5), on(1, 6), on(7, 1)]).toEqual([null, "winter", "winter", "winter", null, null]);
    expect(palTheme({ month: 1, day: 1 }, specialDayById("yilbasi"))?.fireworks).toBe(true);
  });
});
