import { describe, expect, it } from "vitest";
import { COVER, clearFlat, cutMiddle, flatColours, planRing, ringOf, thinner, type Pixels } from "./designFit";

type Paint = (x: number, y: number, r: number) => number[];
const N = 200;
function paint(f: Paint): Pixels {
  const data = new Uint8ClampedArray(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) data.set([...f(x, y, Math.hypot(x + 0.5 - N / 2, y + 0.5 - N / 2)), 255].slice(0, 4), (y * N + x) * 4);
  return { data, w: N, h: N };
}
const alpha = (p: Pixels, x: number, y: number) => p.data[(y * N + x) * 4 + 3];
const ring = (back: Paint): Paint => (x, y, r) => (r > 70 && r < 95 ? [40, 120, 60] : back(x, y, r));

describe("making a picture fit", () => {
  it.each([
    ["magenta", () => [255, 0, 255]],
    ["white", () => [255, 255, 255]],
    ["a painted checkerboard", (x: number, y: number) => ((x >> 3) + (y >> 3)) % 2 ? [204, 204, 204] : [255, 255, 255]],
    ["a magenta that isn't quite flat", (x: number, y: number) => [250 - ((x * 7 + y) % 9), (x + y) % 8, 252 - (y % 9)]],
  ] as [string, Paint][])("takes out %s, in the middle and outside", (_, back) => {
    const p = paint(ring(back));
    expect(clearFlat(p)).toBe(true);
    expect([alpha(p, 100, 100), alpha(p, 60, 100), alpha(p, 1, 1), alpha(p, 198, 100)]).toEqual([0, 0, 0, 0]);
    expect(alpha(p, 100, 18)).toBe(255);
    expect(ringOf(p).hole).toBeCloseTo(0.7, 1);
    expect(ringOf(p).edge).toBeCloseTo(0.95, 1);
  });
  it("keeps the same colour inside the drawing", () => {
    // A white petal in the ring on a white background.
    const p = paint((x, y, r) => (Math.hypot(x - 100, y - 17) < 5 ? [255, 255, 255] : ring(() => [255, 255, 255])(x, y, r)));
    clearFlat(p);
    expect(alpha(p, 100, 17)).toBe(255);
    expect(alpha(p, 100, 100)).toBe(0);
  });
  it("leaves no pink line where the drawing meets the flat colour", () => {
    // One mixed pixel between the green and the magenta, as every picture tool makes.
    const p = paint((_, __, r) => (r > 71 && r < 95 ? [40, 120, 60] : r > 70 && r <= 71 ? [148, 60, 158] : [255, 0, 255]));
    clearFlat(p);
    let pink = 0;
    for (let i = 0; i < p.data.length; i += 4) if (p.data[i + 3] > 60 && p.data[i] > 170 && p.data[i + 1] < 60 && p.data[i + 2] > 170) pink++;
    expect(pink).toBe(0);
  });
  it("doesn't touch a picture with a drawing in the middle", () => {
    const p = paint((x, y) => [(x * 5) % 256, (y * 7) % 256, (x * y) % 256]);
    expect(flatColours(p)).toEqual([]);
    expect(clearFlat(p)).toBe(false);
    expect(alpha(p, 100, 100)).toBe(255);
  });
  it("cuts a round middle with a soft edge", () => {
    const p = paint(() => [10, 20, 30]);
    cutMiddle(p, 60);
    expect([alpha(p, 100, 100), alpha(p, 41, 100), alpha(p, 38, 100)]).toEqual([0, 0, 255]);
  });
  it("never makes a ring so big that its outside is cut off", () => {
    const face = 320 / 416;
    for (const [hole, edge] of [[0.77, 0.98], [0.58, 0.89], [0.45, 0.95], [0.85, 0.95], [0.6, 0.7], [0.35, 0.99]]) {
      const plan = planRing({ hole, edge }, face);
      const [inner, outer] = plan.band ? plan.band.to : [hole * plan.k, edge * plan.k];
      expect(outer, `${hole} ${edge}`).toBeLessThanOrEqual(0.986);
      // It touches the face, or covers only the edge of it.
      expect(inner).toBeLessThanOrEqual(face);
      expect(inner).toBeGreaterThanOrEqual(face * COVER - 1e-9);
    }
    // The first real picture from an AI: a little too thick, but it needs no other shape.
    expect(planRing({ hole: 0.58, edge: 0.89 }, face).band).toBeUndefined();
  });
  it("makes a band thinner and keeps it whole", () => {
    const p = paint((_, __, r) => (r > 40 && r < 95 ? [40, 120, 60] : [255, 0, 255]));
    clearFlat(p);
    const plan = planRing(ringOf(p), 320 / 416);
    expect(plan.band).toBeDefined();
    const after = ringOf(thinner(p, plan.band!));
    expect(after.hole).toBeCloseTo((320 / 416) * COVER, 1);
    expect(after.edge).toBeCloseTo(0.985, 1);
  });
  it("cleans the purple line that a JPG leaves", () => {
    // Three pixels go softly from green to magenta.
    const mix = (k: number) => [40 + 215 * k, 120 - 120 * k, 60 + 195 * k];
    const p = paint((_, __, r) => mix(r > 72 && r < 93 ? 0 : r > 69 && r <= 72 ? (72 - r) / 3 : 1));
    clearFlat(p);
    let odd = 0;
    for (let i = 0; i < p.data.length; i += 4) if (p.data[i + 3] > 128 && p.data[i] > 90) odd++;
    expect(odd).toBe(0);
  });
});
