import { describe, expect, it } from "vitest";
import { GRID, IDEAS, REPAIRS, STYLES, designPrompt } from "./designPrompt";
import { SPEC } from "./designSpec";
import type { ItemKind } from "./market";

const KINDS: ItemKind[] = ["frame", "card", "banner"];

describe("prompts for the Market", () => {
  it.each(KINDS)("%s: says the real size, the idea, the limits and nothing unfinished", (kind) => {
    for (const { id: style } of STYLES) for (const dark of [false, true]) {
      const p = designPrompt(kind, { idea: "  two\nfoxes ", style, dark });
      expect(p).toContain(`${SPEC[kind].w} × ${SPEC[kind].h}`);
      expect(p).toContain("MY IDEA\ntwo foxes\n");
      for (const head of ["WHAT IT IS", "CANVAS AND SHAPE", "STYLE", "NEVER", "CHECK IT BEFORE YOU SHOW IT", "THE FILE"]) expect(p, head).toContain(head);
      expect(p).toContain("2 MB");
      expect(p).not.toMatch(/undefined|NaN|\$\{|\[object/);
      expect(p.split(/\s+/).length).toBeGreaterThan(550);
      // It can still be pasted into tools with a limit.
      expect(p.length).toBeLessThan(7000);
    }
    expect(designPrompt(kind, { idea: "", style: "pixel" })).toContain(`For example: ${IDEAS[kind].en}`);
    expect(REPAIRS[kind].length).toBeGreaterThan(2);
  });
  it("is different for every kind and style", () => {
    const all = KINDS.flatMap((k) => STYLES.map((s) => designPrompt(k, { idea: "x", style: s.id })));
    expect(new Set(all).size).toBe(9);
    expect(designPrompt("card", { idea: "x", style: "pixel", dark: true })).toContain("DARK card");
    expect(designPrompt("card", { idea: "x", style: "pixel" })).toContain("LIGHT card");
  });
  it("asks for whole pixels: the small grid fits the size", () => {
    for (const k of KINDS) {
      const [a, b] = GRID[k].split(" × ").map(Number);
      expect(SPEC[k].w / a).toBe(SPEC[k].h / b);
      expect(Number.isInteger(SPEC[k].w / a)).toBe(true);
    }
  });
});
