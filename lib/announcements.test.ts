import { describe, expect, it } from "vitest";
import { linkParts } from "./announcements";

describe("linkParts", () => {
  it("makes web links clickable and keeps the rest as text", () => {
    expect(linkParts("See https://mimobeta.vercel.app/about. Thanks")).toEqual([
      { text: "See " },
      { text: "https://mimobeta.vercel.app/about", href: "https://mimobeta.vercel.app/about" },
      { text: ". Thanks" },
    ]);
    expect(linkParts("no links here")).toEqual([{ text: "no links here" }]);
  });
  it("never turns other schemes into links", () => {
    expect(linkParts("javascript:alert(1)").every((p) => !p.href)).toBe(true);
  });
});
