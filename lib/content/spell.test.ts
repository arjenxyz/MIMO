import { describe, expect, it } from "vitest";
import { spell } from "./spell";

describe("spell", () => {
  it("gives months, days and short names their capitals", () => {
    expect(["april", "monday", "i", "tv", "ok"].map((w) => spell(w))).toEqual(["April", "Monday", "I", "TV", "OK"]);
  });
  it("leaves other words alone", () => expect(["april fool", "house", "internet"].map((w) => spell(w))).toEqual(["april fool", "house", "internet"]));
  it("tells the month May from the verb may", () => {
    expect(spell("may", "mayıs (ay)")).toBe("May");
    expect(spell("may", "-ebilmek")).toBe("may");
    expect(spell("may")).toBe("may");
  });
});
