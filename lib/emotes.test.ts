import { describe, expect, it } from "vitest";
import { previewText, richParts } from "./chat";
import { INK, SIZE } from "./emoteArt";
import { EMOTE_NAMES, boxParts, emoteIn, emoteLabel, emoteParts, emoteSize, emoteWords, findEmotes, fromBox, putEmoji, toBox, withoutEmotes } from "./emoteNames";
import { EMOTES } from "./emotes";

describe("the pictures", () => {
  it("has one for every name, in the same order", () => {
    expect(EMOTES.map((e) => e.code)).toEqual(EMOTE_NAMES.map((e) => e.code));
    expect(new Set(EMOTE_NAMES.map((e) => e.name)).size).toBe(EMOTE_NAMES.length);
  });
  it("are whole, in known colours, and really move", () => {
    for (const e of EMOTES) {
      const frames = Array.from({ length: e.frames }, (_, t) => e.draw(t).rows());
      for (const rows of frames) {
        expect(rows).toHaveLength(SIZE);
        for (const row of rows) {
          expect(row).toHaveLength(SIZE);
          for (const c of row) if (c !== ".") expect(INK[c], `${e.code} ${c}`).toBeTruthy();
        }
        // Never an empty picture between two others.
        expect(rows.join("").replace(/\./g, "").length, e.code).toBeGreaterThan(150);
      }
      expect(new Set(frames.map((f) => f.join())).size, e.code).toBeGreaterThan(2);
      // Drawn again, it is the same.
      expect(e.draw(1).rows()).toEqual(frames[1]);
    }
  });
});

describe("in a message", () => {
  it("finds the codes and leaves other text alone", () => {
    expect(emoteParts("hi :mimo-hi:!").map((p) => p.emote?.name ?? p.text)).toEqual(["hi ", "hello", "!"]);
    expect(emoteParts(":mimo-nothing: 10:30:20")).toEqual([{ text: ":mimo-nothing: 10:30:20" }]);
    expect(emoteIn(":frog-yum:")?.name).toBe("hungry");
    expect(emoteIn("😀")).toBeUndefined();
    expect(emoteLabel(emoteIn(":duck-run:")!)).toBe("Duck: in a hurry");
  });
  it("works inside marks, but not in code or in a link", () => {
    expect(richParts("**:mimo-yes:**")).toMatchObject([{ kind: "bold", parts: [{ kind: "emote" }] }]);
    expect(richParts("`:mimo-yes:`")).toEqual([{ kind: "code", text: ":mimo-yes:" }]);
    expect(richParts("https://a.co/:mimo-yes:x").some((p) => p.kind === "emote")).toBe(false);
    expect(previewText("||:mimo-yes:|| :mimo-no:")).toBe("[hidden] :mimo-no:");
  });
  it("is big alone and small next to words", () => {
    expect(emoteSize(":mimo-hi: :mimo-hi:")).toBe(96);
    expect(emoteSize(":mimo-hi:".repeat(5))).toBe(64);
    expect(emoteSize(":mimo-hi:".repeat(9))).toBe(32);
    expect(emoteSize("hi :mimo-hi:")).toBe(32);
    expect(emoteSize("hi")).toBe(32);
  });
  it("is one letter in the box, and the code again when it is sent", () => {
    const all = EMOTE_NAMES.map((e) => `:${e.code}:`).join("");
    expect(toBox(all)).toHaveLength(EMOTE_NAMES.length);
    expect(fromBox(toBox(all))).toBe(all);
    expect(fromBox(toBox("a :mimo-hi: b :mimo-x: 😀"))).toBe("a :mimo-hi: b :mimo-x: 😀");
    expect(boxParts(toBox("a:frog-yum:b")).map((p) => p.emote?.code ?? p.text)).toEqual(["a", "frog-yum", "b"]);
  });
  it("goes exactly where the caret is", () => {
    const next = putEmoji("Good morning", 4, 4, ":mimo-hi:");
    expect(fromBox(next.text)).toBe("Good:mimo-hi: morning");
    expect(next.caret).toBe(5);
    expect(fromBox(putEmoji("https://a.co", 12, 12, ":mimo-hi:").text)).toBe("https://a.co :mimo-hi:");
    expect(putEmoji("ab", 1, 1, "😀")).toEqual({ text: "a😀b", caret: 3 });
  });
  it("has words for places without pictures", () => {
    expect(emoteWords("ok :mimo-love:")).toBe("ok (Mimo: in love)");
    expect(withoutEmotes(":mimo-love: :duck-run:")).toBe("");
  });
  it("finds by the English word or the friend", () => {
    expect(findEmotes("love")[0].code).toBe("mimo-love");
    expect(findEmotes("hungry")[0].code).toBe("frog-yum");
    expect(findEmotes("mimo-co").map((e) => e.code)).toEqual(["mimo-cool", "mimo-coffee"]);
    expect(findEmotes("frog")).toHaveLength(4);
    expect(findEmotes("zzz")).toEqual([]);
  });
});
