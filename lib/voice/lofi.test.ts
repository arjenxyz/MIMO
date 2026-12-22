import { describe, expect, it } from "vitest";
import { LOFI_LOCAL, localPosition } from "./lofi";

describe("localPosition", () => {
  const total = LOFI_LOCAL.reduce((s, t) => s + t.sec, 0);
  it("starts at the first track", () => {
    expect(localPosition(0)).toEqual({ i: 0, offset: 0 });
  });
  it("moves to the next track after the first one ends", () => {
    const p = localPosition(LOFI_LOCAL[0].sec + 5);
    expect(p.i).toBe(1);
    expect(p.offset).toBeCloseTo(5);
  });
  it("goes round again after the last track", () => {
    const p = localPosition(total * 3 + 1);
    expect(p.i).toBe(0);
    expect(p.offset).toBeCloseTo(1);
  });
  it("gives the same place to everybody at the same second", () => {
    expect(localPosition(1797915901)).toEqual(localPosition(1797915901));
  });
});
