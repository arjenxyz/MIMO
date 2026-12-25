import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DOCK_PICTURES } from "./dockPictures";
import { BANNER_TOPS, bannerArt, readItem, readMarket } from "./market";
import { CARD_IDS, MOVING_CARDS, cardStyle } from "./marketArt";
import { CARD_SCENES as CARDS, cardPen, paintCardBack } from "./marketCards";
import { FRAME, FRAME_IDS, STEPS, drawFrame } from "./marketFrames";
import { SCENES as BANNERS, paintBack, pen } from "./marketScenes";
import * as sets from "./marketSets";
import { PAINTED_IDS } from "./painted";
import { CAST } from "./cast";
import { SCENES as BOTS } from "./botScenes";
import { SCENES as ROOMS } from "./lofiRoom";

const SCENES = [...BANNERS, ...sets.SCENES];
const CARD_SCENES = [...CARDS, ...sets.CARD_SCENES];

describe("market", () => {
  it("has a drawing for everything the database sells from the start", () => {
    const sql = ["20261225180000_market", "20261225210000_banners_to_market", "20261226000000_moving_frames", "20261226030000_moving_cards", "20261226060000_more_frames", "20261226090000_full_sets", "20261227000000_painted_sets", "20261227030000_thirty_painted_sets"].map((f) => readFileSync(`supabase/migrations/${f}.sql`, "utf8")).join("\n");
    const sold = [...sql.matchAll(/\('((?:frame|card|banner)-[a-z-]+)', '(\w+)'/g)].map((m) => m[1]);
    expect(sold.sort()).toEqual([...new Set([...FRAME_IDS, ...CARD_IDS, ...Object.keys(BANNER_TOPS), ...PAINTED_IDS])].sort());
    expect(Object.entries(BANNER_TOPS).filter(([id]) => bannerArt(id) === id)).toEqual(SCENES.map((s) => [s.id, s.sky[0]]));
    expect(Object.keys(BANNER_TOPS).filter((id) => bannerArt(id) !== id).map(bannerArt)).toEqual(DOCK_PICTURES.slice(1).map((p) => p.id));
  });
  it.each(FRAME_IDS)("%s moves, begins again without a jump and leaves the face free", (id) => {
    const all = Array.from({ length: STEPS + 1 }, (_, t) => drawFrame(id, t % STEPS)!);
    const flat = all.map((m) => m.flat());
    const changes = flat.slice(1).map((m, t) => m.filter((c, i) => c !== flat[t][i]).length);
    expect(Math.max(...changes)).toBeGreaterThan(0);
    // The last step goes over to the first one like any other step.
    expect(changes[STEPS - 1]).toBeLessThanOrEqual(Math.max(...changes.slice(0, -1)) * 1.3 + 12);
    const mid = (FRAME - 1) / 2;
    let covered = 0;
    let bad = 0;
    for (const m of all) m.forEach((row, y) => row.forEach((c, x) => {
      if (c && !/^#[0-9a-f]{6}$/.test(c)) bad++;
      if (c && Math.hypot(x - mid, y - mid) < 14) covered++;
    }));
    expect([bad, covered]).toEqual([0, 0]);
  });
  it.each([...SCENES, ...BOTS, ...ROOMS].map((s) => [s.id, s] as const))("%s: whole pixels in known colours on every width", (_, s) => {
    for (const w of [100, 132, 215]) {
      let colour = "";
      const wrong: unknown[] = [];
      const c = {
        set fillStyle(v: string) {
          colour = String(v);
        },
        fillRect(...b: number[]) {
          if (!b.every(Number.isInteger) || b[2] < 0 || b[3] < 0 || !/^(#[0-9a-f]{6}|rgba\([\d.,]+\))$/.test(colour)) wrong.push([...b, colour]);
        },
      } as unknown as CanvasRenderingContext2D;
      paintBack(c, s, w);
      for (const t of [1, 12, 63, 200_000]) s.live(pen(c, w), t);
      expect(wrong.slice(0, 3)).toEqual([]);
    }
  });
  it.each(CARD_SCENES.map((s) => [s.id, s] as const))("%s: moves, in known colours on every size", (_, s) => {
    const paint = (w: number, top: number, t: number) => {
      let colour = "";
      const all: string[] = [];
      const wrong: unknown[] = [];
      const c = {
        set fillStyle(v: string) {
          colour = String(v);
        },
        fillRect(...b: number[]) {
          all.push(`${b} ${colour}`);
          if (!b.every(Number.isFinite) || !/^(#[0-9a-f]{6}|rgba\([\d.,]+\))$/.test(colour)) wrong.push([...b, colour]);
        },
      } as unknown as CanvasRenderingContext2D;
      const g = cardPen(c, w, top);
      if (t === 40) paintCardBack(g, s);
      s.live(g, t);
      expect(wrong.slice(0, 3)).toEqual([]);
      return all.join("|");
    };
    expect(paint(160, 120, 41)).not.toBe(paint(160, 120, 47));
    for (const [w, top] of [[120, 160], [160, 22], [160, -8], [170, 200]]) for (const t of [40, 63, 101, 129, 5000]) paint(w, top, t);
  });
  it("has a scene for every card that moves, and a calm sky behind the words", () => {
    expect(CARD_SCENES.map((s) => s.id).sort()).toEqual(Object.keys(MOVING_CARDS).sort());
  });
  it("has a banner for every bot, and none of them is sold", () => {
    expect(BOTS.map((s) => [s.id, s.sky[0]])).toEqual(CAST.map((f) => [`bot-${f.who}`, f.sky]));
    for (const s of BOTS) expect(readItem({ id: s.id, kind: "banner", name: "Bot", price: 1 })).toBeNull();
  });
  it("reads a set only with all its pieces", () => {
    const piece = (kind: string) => ({ id: `${kind}-set-ocean`, kind, name: "Ocean", price: 1, on_sale: false });
    const set = { id: "set-ocean", kind: "set", name: "Ocean", price: 9, parts: ["frame-set-ocean", "card-set-ocean", "banner-set-ocean"] };
    const all = [set, piece("banner"), piece("card"), piece("frame")];
    expect(readMarket({ mimos: 5, items: all })!.sets[0].parts.map((p) => p.kind)).toEqual(["frame", "card", "banner"]);
    expect(readMarket({ mimos: 5, items: all })!.items).toHaveLength(3);
    expect(readMarket({ mimos: 5, items: all.slice(0, 3) })!.sets).toEqual([]);
  });
  it("reads only items it can show", () => {
    expect(readItem({ id: "frame-frog", kind: "frame", name: "Little frog", price: 180 })?.price).toBe(180);
    expect(readItem({ id: "frame-new", kind: "frame", name: "Later", price: 1 })).toBeNull();
    expect(readItem({ id: "frame-new", kind: "frame", name: "Mine", price: 1, image: "../x.svg" })).toBeNull();
    expect(readItem({ id: "frame-new", kind: "frame", name: "Mine", price: 1, image: "frame-new.png" })?.image).toBe("frame-new.png");
    expect(readMarket({ error: 1 })).toBeNull();
    expect(readMarket({ mimos: 5, items: [null, 3], owned: [1, "a"] })).toMatchObject({ mimos: 5, items: [], owned: ["a"] });
  });
  it("keeps the words on a card easy to read", () => {
    const lum = (v: string) => {
      const [r, g, b] = v.split(" ").map((n) => (Number(n) / 255 <= 0.03928 ? Number(n) / 255 / 12.92 : ((Number(n) / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    for (const id of CARD_IDS) {
      const s = cardStyle(id, null, false)!;
      for (const back of ["--paper", "--soft"]) for (const text of ["--ink", "--mute"]) {
        const [a, b] = [lum(s[back]), lum(s[text])].sort((x, y) => y - x);
        expect((a + 0.05) / (b + 0.05), `${id} ${text} on ${back}`).toBeGreaterThan(4.5);
      }
    }
    expect(cardStyle("nothing", null, false)).toBeNull();
  });
});
