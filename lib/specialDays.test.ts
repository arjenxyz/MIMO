import { describe, expect, it } from "vitest";
import { isNineOFive, istanbulDate, SPECIAL_DAYS, specialDayOn, yearsSince } from "./specialDays";

describe("special days", () => {
  it("has the 11 days, each once", () => {
    expect(SPECIAL_DAYS).toHaveLength(11);
    expect(new Set(SPECIAL_DAYS.map((d) => `${d.month}-${d.day}`)).size).toBe(11);
    expect(SPECIAL_DAYS.filter((d) => d.kind === "remember").map((d) => d.id)).toEqual(["12-mart", "18-mart", "15-temmuz", "10-kasim"]);
  });
  it("counts the years", () => {
    expect(yearsSince(specialDayOn(10, 29)!, 2026)).toBe(103);
    expect(yearsSince(specialDayOn(4, 23)!, 2027)).toBe(107);
    expect(yearsSince(specialDayOn(1, 1)!, 2027)).toBeNull();
  });
  it("uses Türkiye's date, not the device's", () => {
    // 21:30 UTC on 28 October is already 29 October in Istanbul.
    const t = istanbulDate(new Date(Date.UTC(2026, 9, 28, 21, 30)));
    expect([t.month, t.day, t.hour]).toEqual([10, 29, 0]);
  });
  it("knows 09.05 on 10 Kasım", () => {
    expect(isNineOFive({ month: 11, day: 10, hour: 9, minute: 5 })).toBe(true);
    expect(isNineOFive({ month: 11, day: 10, hour: 9, minute: 6 })).toBe(false);
    expect(isNineOFive({ month: 11, day: 11, hour: 9, minute: 5 })).toBe(false);
  });
  it("keeps the top bar short", () => {
    for (const d of SPECIAL_DAYS) expect(d.bar.length).toBeLessThanOrEqual(16);
    for (const d of SPECIAL_DAYS) expect(d.title).toContain(d.mark);
  });
});
