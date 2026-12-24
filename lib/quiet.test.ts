import { describe, expect, it } from "vitest";
import { NO_QUIET, cleanQuiet, endQuiet, nextMorning, quietUntil, type Quiet } from "./quiet";

// 24 December 2026 is a Thursday.
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m);
const night: Quiet = { ...NO_QUIET, on: true };

describe("quiet hours", () => {
  it("runs over midnight and stops on the minute", () => {
    expect(quietUntil(night, at(24, 21, 59))).toBeNull();
    expect(quietUntil(night, at(24, 22))).toBe(at(25, 8).getTime());
    expect(quietUntil(night, at(25, 7, 59))).toBe(at(25, 8).getTime());
    expect(quietUntil(night, at(25, 8))).toBeNull();
    expect(quietUntil({ ...night, on: false }, at(24, 23))).toBeNull();
  });
  it("runs inside one day", () => {
    const study = { ...night, from: 540, to: 720 };
    expect(quietUntil(study, at(24, 10))).toBe(at(24, 12).getTime());
    expect(quietUntil(study, at(24, 13))).toBeNull();
    expect(quietUntil({ ...study, to: 540 }, at(24, 10))).toBeNull();
  });
  it("belongs to the day it starts on", () => {
    const thursday = { ...night, days: [4] };
    expect(quietUntil(thursday, at(25, 3))).toBe(at(25, 8).getTime());
    expect(quietUntil(thursday, at(24, 3))).toBeNull();
    expect(quietUntil(thursday, at(25, 23))).toBeNull();
  });
  it("can be quiet now, and the later end wins", () => {
    expect(quietUntil({ ...NO_QUIET, until: at(24, 15).getTime() }, at(24, 14))).toBe(at(24, 15).getTime());
    expect(quietUntil({ ...NO_QUIET, until: at(24, 15).getTime() }, at(24, 15))).toBeNull();
    expect(quietUntil({ ...night, until: at(24, 23).getTime() }, at(24, 22, 30))).toBe(at(25, 8).getTime());
  });
  it("ends now, and the plan is back the next night", () => {
    const q = endQuiet({ ...night, until: at(25, 1).getTime() }, at(24, 23));
    expect(quietUntil(q, at(24, 23))).toBeNull();
    expect(quietUntil(q, at(25, 5))).toBeNull();
    expect(quietUntil(q, at(25, 22))).toBe(at(26, 8).getTime());
  });
  it("finds the next morning", () => {
    expect(nextMorning(at(24, 23))).toBe(at(25, 8).getTime());
    expect(nextMorning(at(24, 3))).toBe(at(24, 8).getTime());
    expect(nextMorning(at(24, 8))).toBe(at(25, 8).getTime());
  });
  it("repairs broken settings", () => {
    for (const x of [null, 3, "a"]) expect(cleanQuiet(x)).toEqual(NO_QUIET);
    expect(cleanQuiet({ on: "yes", from: 5000, to: 60, days: [9, 3, 3], until: "x", awake: -1 })).toEqual({ on: false, from: 1320, to: 60, days: [3], until: 0, awake: 0 });
  });
});
