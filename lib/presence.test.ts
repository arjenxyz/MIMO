import { describe, expect, it } from "vitest";
import { daysSince, guestName } from "./presence";
import { members } from "../app/announcements/Members";

describe("member list", () => {
  it("puts the developer first, then the bot, then signed-in people, then guests", () => {
    const list = members(
      [
        { k: "g-zz", n: "Guest ZZ", a: null, v: false, d: false, j: null },
        { k: "u2", n: "Zeynep", a: null, v: true, d: false, j: null },
        { k: "u1", n: "Ali", a: null, v: true, d: false, j: null },
        { k: "dev", n: "Arjen", a: null, v: true, d: true, j: "2026-01-01T00:00:00Z" },
      ],
      "u1",
    );
    expect(list.map((m) => `${m.role}:${m.name}`)).toEqual(["developer:Arjen", "bot:MIMO", "verified:Ali", "verified:Zeynep", "guest:Guest ZZ"]);
    expect(list[0].online).toBe(true);
    expect(list.find((m) => m.name === "Ali")?.you).toBe(true);
  });
  it("shows the developer as away when not here", () => {
    expect(members([], null)[0]).toMatchObject({ role: "developer", online: false });
  });
  it("names guests and counts days", () => {
    expect(guestName("g-ab12cd")).toBe("Guest AB12");
    expect(daysSince("2026-12-10T00:00:00Z", Date.parse("2026-12-20T12:00:00Z"))).toBe(10);
    expect(daysSince(null)).toBeNull();
  });
});
