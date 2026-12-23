import { describe, expect, it } from "vitest";
import { drawDay, skyAt } from "./meadow";

describe("the hour and the week", () => {
  it("picks the sky by the hour", () => {
    expect([4, 5, 11, 12, 17, 18, 20, 21, 0].map(skyAt)).toEqual(["night", "morning", "morning", "day", "day", "evening", "evening", "night", "night"]);
  });

  it("draws a day the same way every time, without a broken number", () => {
    for (const state of ["done", "missed", "ahead"] as const)
      for (let i = 0; i < 7; i++) {
        expect(drawDay(state, i)).toBe(drawDay(state, i));
        expect(drawDay(state, i)).not.toMatch(/NaN|undefined|Infinity/);
      }
  });
});
