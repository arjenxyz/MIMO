import { describe, expect, it } from "vitest";
import { drawGarden, drawGardenLife, GARDEN_H, type Dot } from "./pixelGarden";

describe("pixel garden", () => {
  it("fills every pixel at every width and hour, with whole numbers", () => {
    for (const sky of ["morning", "day", "evening", "night"] as const)
      for (const w of [107, 130, 225, 288]) {
        const seen = new Uint8Array(w * GARDEN_H);
        const dot: Dot = (x, y, dw, dh, color) => {
          for (const v of [x, y, dw, dh]) if (!Number.isInteger(v)) throw new Error(`${x} ${y} ${dw} ${dh}`);
          expect(color).toBeTruthy();
          for (let j = Math.max(0, y); j < Math.min(GARDEN_H, y + dh); j++) for (let i = Math.max(0, x); i < Math.min(w, x + dw); i++) seen[j * w + i] = 1;
        };
        drawGarden(dot, w, sky);
        expect(seen.includes(0)).toBe(false);
        for (let t = 0; t < 180; t += 7) drawGardenLife(dot, w, sky, t);
      }
  });
});
