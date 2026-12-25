import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readMarket } from "./market";
import { cardMoves, cardStyle } from "./marketArt";
import { PAINTED, PAINTED_IDS, fileOf, paintPiece, stageOf } from "./painted";

const SETS = ["sky", "aurora", "deep", "lantern"];
/** A canvas that only writes down where pictures go. */
function book(width: number, height: number) {
  const calls: number[][] = [];
  const state = { globalAlpha: 1 };
  const c = Object.assign(state, {
    canvas: { width, height },
    drawImage: (_: unknown, ...n: number[]) => calls.push([...n, state.globalAlpha]),
    getTransform: () => ({ a: width / 960 }),
    ...Object.fromEntries(["save", "restore", "setTransform", "clearRect", "translate", "rotate"].map((f) => [f, () => {}])),
  }) as unknown as CanvasRenderingContext2D;
  return { c, calls };
}
const art = (id: string) => PAINTED[id].layers.map((l) => ({ width: Math.max(1, Math.round(l.w * 0.8)), height: Math.max(1, Math.round(l.h * 0.8)) }) as HTMLImageElement);

describe("the painted sets", () => {
  it("are sold as the database says, each with its three pieces", () => {
    const sql = readFileSync("supabase/migrations/20261227000000_painted_sets.sql", "utf8");
    const rows = [...sql.matchAll(/\('([a-z-]+)', '(\w+)', '([^']+)', (\d+), (true|false), (?:null|array\[([^\]]+)\])\)/g)].map(([, id, kind, name, price, sale, parts]) => ({ id, kind, name, price: Number(price), on_sale: sale === "true", ...(parts && { parts: parts.replace(/[' ]/g, "").split(",") }) }));
    expect(rows.filter((r) => r.kind !== "set").map((r) => r.id).sort()).toEqual([...PAINTED_IDS].sort());
    const { sets } = readMarket({ mimos: 0, items: rows })!;
    expect(sets.map((s) => s.id)).toEqual(SETS.map((s) => `set-art-${s}`));
    for (const s of sets) expect(s.parts.map((p) => p.kind)).toEqual(["frame", "card", "banner"]);
    for (const r of rows) expect(r.name.length).toBeLessThanOrEqual(30);
  });
  it.each(PAINTED_IDS)("%s has all its pictures, and they are light", (id) => {
    const files = [...PAINTED[id].layers.map((l) => fileOf(id, l.file)), ...(id.startsWith("card-") ? [] : [fileOf(id, "still")])].map((f) => `public${f}`);
    expect(files.filter((f) => !existsSync(f))).toEqual([]);
    expect(files.reduce((n, f) => n + statSync(f).size, 0)).toBeLessThan(200 * 1024);
  });
  it.each(PAINTED_IDS)("%s moves, and draws only real places at every moment and size", (id) => {
    for (const [w, h] of id.startsWith("card-") ? [[640, 900], [300, 120], [576, 1400]] : id.startsWith("frame-") ? [[214, 214], [52, 52]] : [[640, 240], [300, 200], [180, 60]]) {
      const all = [0.01, 7.3, 31, 100_000.5].map((t) => {
        const { c, calls } = book(w, h);
        paintPiece(c, id, art(id), t);
        expect(calls.length).toBeGreaterThan(0);
        expect(calls.flat().every(Number.isFinite)).toBe(true);
        expect(calls.every((n) => n[n.length - 1] >= 0 && n[n.length - 1] <= 1)).toBe(true);
        return JSON.stringify(calls);
      });
      expect(new Set(all).size).toBe(all.length);
    }
  });
  it("fits a banner into every box without a gap", () => {
    for (const [w, h] of [[640, 240], [300, 200], [900, 200]]) {
      const s = stageOf("banner-art-sky", w, h);
      expect(s.x).toBeLessThanOrEqual(0);
      expect(s.y).toBeLessThanOrEqual(0);
      expect(s.k * s.W).toBeGreaterThanOrEqual(w - 1);
      expect(s.k * s.H).toBeGreaterThanOrEqual(h - 1);
    }
  });
  it("has a card with its own colours for every set", () => {
    for (const s of SETS) {
      expect(cardMoves(`card-art-${s}`)).toBe(true);
      expect(cardStyle(`card-art-${s}`, null, false)!.backgroundImage).toContain("linear-gradient");
    }
    expect(cardMoves("card-mint")).toBe(false);
  });
});
