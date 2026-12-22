import { describe, expect, it } from "vitest";
import {
  applyChanges,
  clampGuide,
  decodeBoard,
  EMPTY,
  filled,
  guideDamage,
  guideAt,
  guideFromPixels,
  guideLeft,
  nearestPaint,
  nextGuideSquare,
  packGuide,
  PALETTE,
  SIZE,
  unpackGuide,
} from "./shared";

describe("pixel wall", () => {
  it("reads the wall text", () => {
    const b = decodeBoard("0f." + ".".repeat(SIZE * SIZE - 3));
    expect(b[0]).toBe(0);
    expect(b[1]).toBe(15);
    expect(b[2]).toBe(EMPTY);
    expect(filled(b)).toBe(2);
    expect(filled(decodeBoard(null))).toBe(0);
  });

  it("finds the nearest colour", () => {
    expect(PALETTE[nearestPaint(250, 250, 250)].name).toBe("white");
    expect(PALETTE[nearestPaint(2, 2, 2)].name).toBe("black");
    expect(PALETTE[nearestPaint(220, 20, 20)].name).toBe("red");
    expect(PALETTE[nearestPaint(40, 140, 230)].name).toBe("blue");
  });

  it("turns a small image into a guide in the middle", () => {
    // 2 x 1: red, then see-through
    const g = guideFromPixels([230, 0, 0, 255, 0, 0, 0, 0], 2, 1);
    expect(PALETTE[g.cells[0]].name).toBe("red");
    expect(g.cells[1]).toBe(-1);
    expect(g.x).toBe(127);
    expect(guideAt(g, 127, 127)).toBe(g.cells[0]);
    expect(guideAt(g, 128, 127)).toBe(-1);
    expect(guideAt(g, 0, 0)).toBe(-1);
  });

  it("counts and finds the squares still to do", () => {
    const g = clampGuide({ w: 2, h: 1, x: 999, y: 0, cells: [3, 4] });
    expect(g.x).toBe(SIZE - 2);
    const b = decodeBoard(null);
    expect(guideLeft(g, b)).toBe(2);
    b[SIZE - 2] = 3;
    expect(guideLeft(g, b)).toBe(1);
    expect(nextGuideSquare(g, b, null)).toEqual({ x: SIZE - 1, y: 0 });
  });

  it("marks squares that were right and then changed", () => {
    const g = { w: 2, h: 1, x: 0, y: 0, cells: [3, 4] };
    const b = decodeBoard(null);
    const done = new Set<number>();
    b[0] = 5; // was never right: not damaged
    expect(guideDamage(g, b, done).size).toBe(0);
    b[1] = 4;
    expect(guideDamage(g, b, done).size).toBe(0);
    b[1] = 9; // was right, now changed
    expect([...guideDamage(g, b, done)]).toEqual([1]);
  });

  it("reads changes in order, with cleared squares", () => {
    const b = decodeBoard(null);
    expect(applyChanges(b, "1.2.63,1.2.,3.4.5,999.0.1,5.5.64")).toBe(3);
    expect(b[2 * SIZE + 1]).toBe(EMPTY);
    expect(b[4 * SIZE + 3]).toBe(5);
    expect(PALETTE.length).toBe(64);
  });

  it("keeps a guide on the device and reads it back", () => {
    const g = { w: 2, h: 2, x: 3, y: 4, cells: [0, -1, 15, 7] };
    expect(unpackGuide(packGuide(g))).toEqual(g);
    expect(unpackGuide("nonsense")).toBeNull();
    expect(unpackGuide(JSON.stringify({ w: 2, h: 2, x: 0, y: 0, c: "0" }))).toBeNull();
  });
});
