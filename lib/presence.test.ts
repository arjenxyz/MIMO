import { describe, expect, it } from "vitest";
import { daysSince, guestName } from "./presence";
import { members } from "../app/announcements/Members";

describe("member list", () => {
  it("puts the developer first, then Mimo and its friends, then signed-in people, then guests", () => {
    const list = members(
      [
        { k: "g-zz", n: "Guest ZZ", a: null, v: false, d: false, j: null },
        { k: "u2", n: "Zeynep", a: null, v: true, d: false, j: null },
        { k: "u1", n: "Ali", a: null, v: true, d: false, j: null },
        { k: "dev", n: "Arjen", a: null, v: true, d: true, j: "2026-01-01T00:00:00Z" },
      ],
      "u1",
    );
    expect(list.map((m) => `${m.role}:${m.name}`)).toEqual(["developer:Arjen", "bot:MIMO", "bot:JUSTO", "bot:LENTO", "bot:HOPO", "bot:DUKO", "verified:Ali", "verified:Zeynep", "guest:Guest ZZ"]);
    expect(list[0].online).toBe(true);
    expect(list.find((m) => m.name === "Ali")?.you).toBe(true);
  });
  it("puts away accounts last and never twice", () => {
    const list = members(
      [{ k: "u1", n: "Ali", a: null, v: true, d: false, j: null }],
      null,
      [
        { id: "u1", name: "Ali", avatar: null, joined: null, developer: false },
        { id: "u3", name: "Can", avatar: null, joined: "2026-12-01T00:00:00Z", developer: false },
        { id: "dev", name: "Arjen", avatar: "https://x/a.png", joined: "2026-11-01T00:00:00Z", developer: true },
      ],
    );
    expect(list.map((m) => `${m.name}:${m.online}`)).toEqual(["Arjen:false", "MIMO:true", "JUSTO:true", "LENTO:true", "HOPO:true", "DUKO:true", "Ali:true", "Can:false"]);
    expect(list[0].pic).toBe("https://x/a.png");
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
