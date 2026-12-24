import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EMOJIS } from "./chat";
import { EMOTE_NAMES } from "./emoteNames";
import { ALL_EMOJI, findEmoji, typingEmoji } from "./emoji";

describe("emoji", () => {
  it("is the same list as the server allows", () => {
    const sql = readFileSync("supabase/migrations/20261224180000_moving_emoji.sql", "utf8");
    const allowed = /emoji = any \(array\[([^\]]+)\]/.exec(sql)![1].split(", ").map((x) => x.slice(1, -1));
    expect([...ALL_EMOJI.map((x) => x.e), ...EMOTE_NAMES.map((x) => `:${x.code}:`)]).toEqual(allowed);
    expect(new Set(allowed).size).toBe(allowed.length);
    for (const e of EMOJIS) expect(allowed).toContain(e);
  });
  it("finds by the English word, best first", () => {
    expect(findEmoji("cat")[0].e).toBe("🐱");
    expect(findEmoji("heart")[0].e).toBe("❤️");
    expect(findEmoji("zzz")).toEqual([]);
  });
  it("sees :word being typed, but not a time or a link", () => {
    expect(typingEmoji("hi :hap", 7)).toEqual({ start: 3, query: "hap" });
    expect(typingEmoji("hi :mimo-lo", 11)).toEqual({ start: 3, query: "mimo-lo" });
    expect(typingEmoji("10:30", 5)).toBeNull();
    expect(typingEmoji("https:ab", 8)).toBeNull();
    expect(typingEmoji(":d", 2)).toBeNull();
  });
});
