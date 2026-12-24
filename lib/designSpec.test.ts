import { describe, expect, it } from "vitest";
import { SPEC, checkDesign, type Design } from "./designSpec";
import { FRAME_SCALE } from "./marketFrames";

const d = (x: Partial<Design>) => ({ type: "image/png", bytes: 1000, w: 416, h: 416, middle: 0, gap: 0, ...x });
const bad = (n: ReturnType<typeof checkDesign>) => n.filter((x) => x.bad).length;

describe("designs for the Market", () => {
  it("says the sizes the site really uses", () => {
    expect(SPEC.frame.w / SPEC.frame.face).toBeCloseTo(FRAME_SCALE);
    // The banner is 320 × 120 on a card.
    expect(SPEC.banner.w / SPEC.banner.h).toBeCloseTo(320 / 120);
    expect(SPEC.changes.at(-1)!.version).toBe(SPEC.version);
  });
  it("finds nothing in a design of the right size", () => {
    for (const k of ["frame", "card", "banner"] as const) expect(checkDesign(k, d({ w: SPEC[k].w, h: SPEC[k].h }))).toEqual([]);
  });
  it("stops what can't work", () => {
    expect(bad(checkDesign("frame", d({ h: 300 })))).toBe(1);
    expect(bad(checkDesign("frame", d({ middle: 0.5 })))).toBe(1);
    expect(bad(checkDesign("frame", d({ type: "image/jpeg", middle: 1 })))).toBe(1);
    expect(bad(checkDesign("frame", d({ type: "image/svg+xml", bytes: 3e6 })))).toBe(2);
    expect(bad(checkDesign("card", d({ w: 960, h: 640 })))).toBe(1);
    expect(bad(checkDesign("banner", d({ w: 100, h: 38 })))).toBe(1);
  });
  it("only gives a tip for small things", () => {
    expect(checkDesign("banner", d({ w: 960, h: 420 })).map((n) => n.bad)).toEqual([false]);
    expect(checkDesign("frame", d({ w: 300, h: 300, gap: 0.6 })).map((n) => n.bad)).toEqual([false, false]);
  });
});
