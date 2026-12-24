import { describe, expect, it } from "vitest";
import { moved, muteReason } from "@/app/announcements/settings/data";

const l = [
  { id: "a", position: 1 },
  { id: "b", position: 1 },
  { id: "c", position: 20 },
];
describe("the order in the settings of The Dock", () => {
  it("swaps two rows and gives every row its own number", () => {
    expect(moved(l, "b", -1)).toEqual([{ id: "a", position: 2 }, { id: "c", position: 3 }]);
    expect(moved(l, "b", 1)).toEqual([{ id: "c", position: 2 }, { id: "b", position: 3 }]);
  });
  it("does nothing at the ends", () => {
    for (const [id, by] of [["a", -1], ["c", 1], ["x", 1]] as const) expect(moved(l, id, by)).toEqual([]);
  });
  it("says who muted someone", () => {
    expect(muteReason("ARJENSAN: words")).toBe("ARJENSAN, rude words");
    expect(muteReason("MIMO bot: words")).toBe("MIMO bot, rude words");
    expect(muteReason("Spam")).toBe("Spam");
    expect(muteReason(null)).toBe("");
  });
});
