import { describe, expect, it } from "vitest";
import { mergeHere, openMeta, readHere, type Person } from "./here";

const ada: Person = { k: "account-1", n: "Ada", a: "https://x/a.png", v: true, d: false, j: "2026-01-01" };
const guest: Person = { k: "g-1", n: "Guest AB12", a: null, v: false, d: false, j: "2026-02-02" };

describe("who is here", () => {
  it("never puts a member's name, picture, id or date on the open list", () => {
    expect(openMeta(ada)).toEqual({ v: true, d: false });
    expect(readHere({ x: [openMeta(ada)], "g-1": [openMeta(guest)] }, true)).toEqual([{ k: "x", n: "Member", a: null, v: true, d: false, j: null }, guest]);
  });
  it("shows no name even when an entry of a member brings one", () => {
    expect(readHere({ x: [{ ...ada }] }, true)[0]).toMatchObject({ n: "Member", a: null, j: null });
  });
  it("gives members the names, and the guests once", () => {
    const open = readHere({ x: [openMeta(ada)], "g-1": [openMeta(guest)] }, true);
    const inside = readHere({ "account-1": [{ ...ada }] }, false);
    expect(mergeHere(open, inside, true)).toEqual([ada, guest]);
    expect(mergeHere(open, [], false)).toEqual(open);
  });
  it("drops nonsense", () => expect(readHere({ a: [], b: [{ n: 5 }], c: [{ n: "X", a: "javascript:1" }] }, false)).toEqual([{ k: "c", n: "X", a: null, v: false, d: false, j: null }]));
});
