import { describe, expect, it } from "vitest";
import { BANNER_TOPS, type MarketItem, type MarketSet } from "./market";
import { CARD_IDS } from "./marketArt";
import { FRAME_IDS } from "./marketFrames";
import { arrange, inWindow, shelf, themeOf, THEMES } from "./marketShop";

const item = (id: string, price: number, name = id): MarketItem => ({ id, kind: "frame", name, price, image: null, dark: false, on_sale: true });
const many = Array.from({ length: 10 }, (_, i) => item(`f${i}`, 100 + i * 10));

describe("the shop", () => {
  it("has a theme for every drawing that is sold alone, and none is empty", () => {
    const alone = [...FRAME_IDS, ...CARD_IDS, ...Object.keys(BANNER_TOPS)].filter((id) => !/-(set|art)-/.test(id));
    expect(alone.filter((id) => !themeOf(id))).toEqual([]);
    expect(THEMES.filter((t) => !alone.some((id) => themeOf(id) === t.id))).toEqual([]);
    expect(themeOf("frame-from-the-developer")).toBeUndefined();
  });
  it("puts what a member has at the end, in every order", () => {
    expect(arrange(many.slice(0, 4), "low", ["f0"]).map((x) => x.id)).toEqual(["f1", "f2", "f3", "f0"]);
    expect(arrange(many.slice(0, 4), "high", ["f3"]).map((x) => x.id)).toEqual(["f2", "f1", "f0", "f3"]);
    expect(arrange([item("a", 9, "Zebra"), item("b", 1, "Ant")], "name", []).map((x) => x.name)).toEqual(["Ant", "Zebra"]);
    expect(arrange([item("frame-cat", 1), item("frame-pizza", 1)], "low", [], "food").map((x) => x.id)).toEqual(["frame-pizza"]);
  });
  it("shows four different things from cheap to dear, and others the next day", () => {
    for (let day = 0; day < 30; day++) {
      const s = shelf(many, ["f4"], day);
      expect(new Set(s.map((x) => x.id)).size).toBe(4);
      expect(s.map((x) => x.price)).toEqual([...s.map((x) => x.price)].sort((a, b) => a - b));
      expect(s.some((x) => x.id === "f4")).toBe(false);
    }
    expect(shelf(many, [], 1)).not.toEqual(shelf(many, [], 2));
    // Nearly everything is theirs: the shelf stays full.
    expect(shelf(many, many.slice(1).map((x) => x.id), 3)).toHaveLength(4);
    expect(shelf(many.slice(0, 2), [], 3)).toHaveLength(2);
  });
  it("puts a set in the window that the member doesn't have", () => {
    const set = (id: string): MarketSet => ({ id, kind: "set", name: id, price: 1, on_sale: true, parts: [] });
    const sets = ["a", "b", "c"].map(set);
    expect([0, 1, 2, 3].map((d) => inWindow(sets, ["b"], d)!.id)).toEqual(["a", "c", "a", "c"]);
    expect(inWindow(sets, ["a", "b", "c"], 4)!.id).toBe("b");
    expect(inWindow([], [], 4)).toBeNull();
  });
});
