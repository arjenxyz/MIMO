import { describe, expect, it } from "vitest";
import { PAL_COLORS, PAL_H, PAL_W, palFrame, type Pose } from "./pixelPal";

describe("pixel pal", () => {
  const acts: Pose["act"][] = ["stand", "walk", "hop", "fly", "sleep", "held", "glide", "dizzy"];
  const hats: Pose["hat"][] = [undefined, "santa", "cap", "band"];
  it("always draws a full grid with known colours", () => {
    for (const act of acts)
      for (let tick = 0; tick < 60; tick++) {
        const f = palFrame({ act, tick, hat: hats[tick % 4] });
        expect(f).toHaveLength(PAL_H);
        // One look per picture: every row has the full width, every sign has a colour.
        expect(f.filter((row) => row.length !== PAL_W || [...row].some((c) => c !== "." && !(c in PAL_COLORS)))).toEqual([]);
      }
  });
  it("keeps at least one foot on the ground, except in the air", () => {
    for (const act of acts.filter((a) => a !== "hop" && a !== "fly")) for (let tick = 0; tick < 12; tick++) expect(palFrame({ act, tick })[PAL_H - 1]).toMatch(/S/);
  });
});
