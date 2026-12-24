import { describe, expect, it } from "vitest";
import { ARJENSAN, ARJENSAN_COLORS } from "./arjensan";
import { botNote, readBlocked } from "./bot";

const b = (x: object) => readBlocked({ blocked: "words", count: 1, warns: true, until: null, ...x })!;
describe("the bot's answer", () => {
  it("knows a sent message from a stopped one", () => {
    for (const x of [null, undefined, 7, { id: 4 }, { blocked: "other" }]) expect(readBlocked(x)).toBeNull();
    expect(b({}).blocked).toBe("words");
  });
  it("says why, warns before a mute and says how long it is", () => {
    const now = Date.parse("2026-12-24T10:00:00Z");
    const spam = (x: object) => b({ blocked: "repeat", count: 0, ...x });
    expect(botNote(spam({}))).toBe("You sent this message already. I stopped your message. This is your only warning.");
    expect(botNote(spam({ warns: false }))).not.toMatch(/warning/);
    expect(botNote(b({ until: "2026-12-24T10:10:00.3Z" }), now)).toBe("Rude words are not allowed here. I stopped your message. You can’t write for 10 minutes now. You can still read.");
    expect(botNote(b({ count: 2, until: "2026-12-24T11:00:00Z" }), now)).toMatch(/for an hour now/);
    expect(botNote(b({ count: 3, until: "2026-12-25T10:00:00Z" }), now)).toMatch(/for a day now/);
    expect(botNote(b({ count: 4, until: "2026-12-27T10:00:00Z" }), now)).toMatch(/for 3 days now/);
  });
});

describe("its face", () => {
  it("is a full picture in known colours, the same on both sides", () => {
    for (const row of ARJENSAN) {
      expect(row).toHaveLength(ARJENSAN[0].length);
      for (const c of row) expect(c === "." || c in ARJENSAN_COLORS, c).toBe(true);
      // Only the light on the red stone is on one side.
      const plain = row.replace(/r/g, "R");
      expect([...plain].reverse().join("")).toBe(plain);
    }
  });
});
