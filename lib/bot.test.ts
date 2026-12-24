import { describe, expect, it } from "vitest";
import { botNote, readBlocked } from "./bot";

const b = (x: object) => readBlocked({ blocked: "words", count: 1, warns: true, until: null, ...x })!;
describe("the bot's answer", () => {
  it("knows a sent message from a stopped one", () => {
    for (const x of [null, undefined, 7, { id: 4 }, { blocked: "other" }]) expect(readBlocked(x)).toBeNull();
    expect(b({}).blocked).toBe("words");
  });
  it("says why, warns before a mute and says how long it is", () => {
    const now = Date.parse("2026-12-24T10:00:00Z");
    expect(botNote(b({}))).toBe("Please use kind words. I didn’t send it.");
    expect(botNote(b({ count: 2 }))).toMatch(/One more/);
    expect(botNote(b({ count: 2, warns: false }))).not.toMatch(/One more/);
    expect(botNote(b({ count: 3, until: "2026-12-24T10:10:00.3Z" }), now)).toMatch(/for 10 minutes now/);
    expect(botNote(b({ count: 5, until: "2026-12-24T11:00:00Z" }), now)).toMatch(/for an hour now/);
    expect(botNote(b({ count: 7, until: "2026-12-25T10:00:00Z" }), now)).toMatch(/for a day now/);
  });
});
