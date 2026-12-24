import { describe, expect, it } from "vitest";
import { botNote, readBlocked } from "./bot";
import { CAST, friendOf } from "./cast";
import { pixelFrame } from "./pixelFriends";

const b = (x: object) => readBlocked({ blocked: "words", count: 1, warns: true, until: null, ...x })!;
describe("the bot's answer", () => {
  it("knows a sent message from a stopped one", () => {
    for (const x of [null, undefined, 7, { id: 4 }, { blocked: "other" }]) expect(readBlocked(x)).toBeNull();
    expect(b({}).blocked).toBe("words");
  });
  it("says why, warns before a mute and says how long it is", () => {
    const now = Date.parse("2026-12-24T10:00:00Z");
    expect(botNote(b({}))).toBe("Please use kind words. I didn’t send it. This is a warning. Next time you can’t write for 10 minutes.");
    expect(botNote(b({ warns: false }))).not.toMatch(/warning/);
    expect(botNote(b({ count: 2, until: "2026-12-24T10:10:00.3Z" }), now)).toBe("Please use kind words. I didn’t send it. You can’t write for 10 minutes now. The rule is the same for everyone.");
    expect(botNote(b({ count: 3, until: "2026-12-24T11:00:00Z" }), now)).toMatch(/for an hour now/);
    expect(botNote(b({ count: 4, until: "2026-12-25T10:00:00Z" }), now)).toMatch(/for a day now/);
    expect(botNote(b({ count: 5, until: "2026-12-27T10:00:00Z" }), now)).toMatch(/for 3 days now/);
  });
});

describe("Mimo and its friends", () => {
  it("have a name, a face and a job of their own", () => {
    for (const key of ["name", "who", "job", "back"] as const) expect(new Set(CAST.map((f) => f[key])).size).toBe(CAST.length);
    expect(friendOf("JUSTO").who).toBe("badger");
    expect(friendOf("nobody").name).toBe("MIMO");
  });
  it("are full pictures: every row is as wide as the first, in known colours", () => {
    for (const { who } of CAST)
      for (const act of ["stand", "sleep"] as const) {
        const { rows, colors } = pixelFrame(who, { act, tick: 1 });
        for (const row of rows) {
          expect(row).toHaveLength(rows[0].length);
          expect([...row].every((c) => c === "." || c in colors)).toBe(true);
        }
      }
  });
});
