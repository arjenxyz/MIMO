import { describe, expect, it } from "vitest";
import { GRID, IDEAS, KEY, REPAIRS, SHEET, STYLES, designPrompt, motionPrompt, moveRepairs } from "./designPrompt";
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
  it.each(KINDS)("%s: has its own prompts for a moving picture", (kind) => {
    for (const { id: style } of STYLES) {
      const sheet = designPrompt(kind, { idea: "a boat", style, way: "sheet", moves: "the waves" });
      expect(sheet).toContain(`${SHEET[kind].w} × ${SHEET[kind].h} pixels`);
      expect(sheet).toContain(`${SHEET[kind].cols * SHEET[kind].rows} places`);
      expect(sheet).toContain("WHAT MOVES\nthe waves\n");
      expect(sheet).toContain("don’t make a GIF");
      // Only the sheet has a size to give back: the size of one finished thing would confuse the tool.
      expect(sheet).not.toContain(`exactly ${SPEC[kind].w} × ${SPEC[kind].h}`);
      const video = designPrompt(kind, { idea: "a boat", style, way: "video", moves: "the waves" });
      expect(video).toContain("A video tool will make it move");
      expect(video).not.toContain("the waves");
      const motion = motionPrompt(kind, { style, moves: "" });
      expect(motion).toContain("The camera is locked");
      expect(motion).toContain("No flashing");
      for (const p of [sheet, video, motion]) {
        expect(p).not.toMatch(/undefined|NaN|\$\{|\[object/);
        expect(p.length).toBeLessThan(8000);
      }
    }
    for (const way of ["video", "sheet"] as const) expect(moveRepairs(kind, way)).toHaveLength(3);
  });
  it("never asks for transparency where a video or a sheet can’t have it", () => {
    for (const way of ["video", "sheet"] as const) {
      const p = designPrompt("frame", { idea: "x", style: "pixel", way });
      expect(p).toContain(KEY);
      expect(p).not.toContain("real transparency");
    }
    expect(motionPrompt("frame", { style: "pixel" })).toContain(KEY);
    expect(motionPrompt("card", { style: "pixel" })).not.toContain(KEY);
  });
});
