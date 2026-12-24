import { describe, expect, it } from "vitest";
import { channelSlug, copyName, groupChannels, layoutOf, placeChannel, stepCategory, stepChannel, waitText } from "./dock";

const cats = [{ id: 2, name: "Study", position: 2 }, { id: 1, name: "Community", position: 1 }];
const ch = (id: string, position: number, category_id: number | null) => ({ id, position, category_id });
const g = groupChannels([ch("b", 2, 1), ch("a", 1, 1), ch("c", 3, 2), ch("loose", 9, null), ch("lost", 10, 77)], cats);
const flat = (x: typeof g) => x.map((y) => `${y.cat?.id ?? "-"}:${y.channels.map((c) => c.id).join("")}`).join(" ");

describe("channels in categories", () => {
  it("puts loose channels first and sorts the rest", () => expect(flat(g)).toBe("-:looselost 1:ab 2:c"));
  it("moves a channel in its category and into the next one", () => {
    expect(flat(stepChannel(g, "a", 1))).toBe("-:looselost 1:ba 2:c");
    expect(flat(stepChannel(g, "b", -1))).toBe("-:looselost 1:ba 2:c");
    expect(flat(stepChannel(g, "b", 1))).toBe("-:looselost 1:a 2:bc");
    expect(flat(stepChannel(g, "a", -1))).toBe("-:looselosta 1:b 2:c");
    expect(stepChannel(g, "c", 1)).toBe(g);
    expect(stepChannel(g, "loose", -1)).toBe(g);
  });
  it("drops a channel before or after a row", () => {
    expect(flat(placeChannel(g, "a", 1, 2))).toBe("-:looselost 1:ba 2:c");
    expect(flat(placeChannel(g, "a", 1, 1))).toBe("-:looselost 1:ab 2:c");
    expect(flat(placeChannel(g, "c", 1, 1))).toBe("-:looselost 1:acb 2:");
  });
  it("moves a category, never above the loose channels", () => {
    expect(flat(stepCategory(g, 2, -1))).toBe("-:looselost 2:c 1:ab");
    expect(stepCategory(g, 1, -1)).toBe(g);
    expect(layoutOf(stepCategory(g, 2, -1))).toEqual({ categories: [2, 1], channels: [{ id: "loose", category: null }, { id: "lost", category: null }, { id: "c", category: 2 }, { id: "a", category: 1 }, { id: "b", category: 1 }] });
  });
  it("makes names", () => {
    expect(channelSlug("Kitap  Kulübü & IŞIK")).toBe("kitap-kulubu-isik");
    expect(copyName("book-club-2", ["book-club", "book-club-2", "book-club-3"])).toBe("book-club-4");
    expect([1, 59, 61, 3600, 21600].map(waitText)).toEqual(["1 second", "59 seconds", "2 minutes", "1 hour", "6 hours"]);
  });
});
