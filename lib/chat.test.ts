import { describe, expect, it } from "vitest";
import { hasAll, hasWords, countVotes, lookupKeys, pollOver, readPoll, timeLeft, readCorrection, readQuestion, wordDiff, wordTokens, chatError, chatParts, countReactions, countUnread, mentionedIds, previewText, richParts, typingLine, typingMention, wrapSelection } from "./chat";

describe("chat", () => {
  it("counts reactions in the emoji order and marks mine", () => {
    const m = countReactions(
      [
        { message_id: 1, user_id: "a", emoji: "😂" },
        { message_id: 1, user_id: "b", emoji: "👍" },
        { message_id: 1, user_id: "a", emoji: "👍" },
      ],
      "a",
    );
    expect(m.get(1)).toEqual([
      { emoji: "👍", count: 2, mine: true },
      { emoji: "😂", count: 1, mine: true },
    ]);
  });
  it("finds the members named with @", () => {
    const picked = [
      { id: "1", name: "Ayla" },
      { id: "2", name: "Bora" },
    ];
    expect(mentionedIds("hi @Ayla, how are you?", picked)).toEqual(["1"]);
    expect(mentionedIds("@Aylan hi", picked)).toEqual([]);
    expect(mentionedIds("mail@Bora", picked)).toEqual([]);
  });
  it("sees the @word being typed", () => {
    expect(typingMention("hello @ay", 9)).toEqual({ start: 6, query: "ay" });
    expect(typingMention("hello @", 7)).toEqual({ start: 6, query: "" });
    expect(typingMention("mail@x", 6)).toBeNull();
  });
  it("splits text into mentions and links", () => {
    expect(chatParts("hi @Ayla see https://example.com.").map((p) => p.kind)).toEqual(["text", "mention", "text", "link", "text"]);
  });
  it("explains a refused message", () => {
    expect(chatError("kind words")).toMatch(/kind words/);
    expect(chatError("muted")).toMatch(/for a while/);
  });
  it("reads bold, italic, crossed out, code and hidden text", () => {
    expect(richParts("**a** *b* ~~c~~ `d` ||e||").filter((p) => p.kind !== "text").map((p) => p.kind)).toEqual(["bold", "italic", "strike", "code", "spoiler"]);
    expect(richParts("**hi @Ayla**")).toEqual([{ kind: "bold", parts: [{ kind: "text", text: "hi " }, { kind: "mention", text: "@Ayla" }] }]);
    expect(richParts("`**a**`")).toEqual([{ kind: "code", text: "**a**" }]);
  });
  it("leaves ordinary stars, bars and links alone", () => {
    for (const t of ["2*3*4", "a * b * c", "**", "a || b", "||||", "~~ ~~", "***"]) expect(richParts(t).every((p) => p.kind === "text")).toBe(true);
    expect(richParts("https://a.com/x_*y*_z")).toEqual([{ kind: "link", text: "https://a.com/x_*y*_z" }]);
    expect(richParts("**https://a.com**")).toEqual([{ kind: "bold", parts: [{ kind: "link", text: "https://a.com" }] }]);
  });
  it("keeps hidden text hidden in previews", () => {
    expect(previewText("the answer is **||went||**, ok?")).toBe("the answer is [hidden], ok?");
  });
  it("adds and takes off a mark", () => {
    const on = wrapSelection("say hi now", 4, 6, "**");
    expect(on).toEqual({ text: "say **hi** now", from: 6, to: 8 });
    expect(wrapSelection(on.text, on.from, on.to, "**")).toEqual({ text: "say hi now", from: 4, to: 6 });
  });
  it("counts what others wrote since the last visit", () => {
    const at = (s: number) => `2026-12-20T10:00:0${s}+00:00`;
    const rows = [
      { channel: "general", author_id: "b", created_at: at(5) },
      { channel: "general", author_id: "b", created_at: at(1) },
      { channel: "general", author_id: "me", created_at: at(6) },
      { channel: "general", author_id: "x", created_at: at(6) },
      { channel: "new", author_id: "b", created_at: at(6) },
    ];
    expect(countUnread(rows, { general: at(2) }, "me", new Set(["x"]))).toEqual({ general: 1 });
  });
  it("names who is typing", () => {
    expect(typingLine(["Ayla"])).toBe("Ayla is typing…");
    expect(typingLine(["Ayla", "Bora"])).toBe("Ayla and Bora are typing…");
    expect(typingLine(["a", "b", "c", "d"])).toBe("Several people are typing…");
  });
  it("marks the words that changed", () => {
    expect(wordDiff("I goed home yesterday", "I went home yesterday")).toEqual([
      { text: "I", kind: "same" },
      { text: "goed", kind: "gone" },
      { text: "went", kind: "added" },
      { text: "home yesterday", kind: "same" },
    ]);
    expect(wordDiff("he like", "he likes it").filter((p) => p.kind !== "gone").map((p) => p.text).join(" ")).toBe("he likes it");
  });
  it("finds the words to look up", () => {
    expect(lookupKeys("Don’t")).toEqual(["don't", "do"]);
    expect(lookupKeys("can't")).toEqual(["can't", "can"]);
    expect(lookupKeys("Went")).toEqual(["went"]);
    expect(wordTokens("Hi, it’s çay 24x!").filter((t) => t.word).map((t) => t.text)).toEqual(["Hi", "it’s"]);
    expect(wordTokens("a, b  c!").map((t) => t.text).join("")).toBe("a, b  c!");
  });
  it("reads only the cards it knows", () => {
    expect(readCorrection({ kind: "correction", of: 3, from: "a", note: "", thanked: false })?.of).toBe(3);
    expect(readCorrection({ kind: "question", of: 3 })).toBeNull();
    expect(readQuestion({ kind: "question", word: "go", prompt: "Write" })?.word).toBe("go");
    expect(readQuestion({ kind: "question", word: "go" })).toBeNull();
    expect(readQuestion(null)).toBeNull();
  });
  it("reads a poll and counts people, not only votes", () => {
    const e = { kind: "poll", options: ["Tea", "Coffee"], multi: true, closes_at: "2026-12-24T10:00:00Z" };
    expect(readPoll(e)?.options).toEqual(["Tea", "Coffee"]);
    expect(readPoll({ ...e, options: ["Tea"] })).toBeNull();
    expect(readPoll({ ...e, closes_at: "soon" })).toBeNull();
    const v = (user_id: string, choice: number) => ({ message_id: 1, user_id, choice });
    expect(countVotes([v("a", 0), v("a", 1), v("b", 1), v("c", 9)], 2)).toEqual({ counts: [1, 2], people: 3, top: 2 });
    const now = Date.parse("2026-12-24T09:59:30Z");
    expect(pollOver(readPoll(e)!, now)).toBe(false);
    expect(timeLeft(e.closes_at, now)).toBe("1 minute left");
    expect(timeLeft(e.closes_at, now - 24 * 3600_000)).toBe("24 hours left");
    expect(timeLeft(e.closes_at, now - 72 * 3600_000)).toBe("3 days left");
  });
});

describe("@all and corrections", () => {
  it("knows @all, and not a name that starts like it", () => {
    expect(["@all", "hey @ALL!", "(@all)"].every(hasAll)).toBe(true);
    expect(["@allison", "mail@all", "all"].some(hasAll)).toBe(false);
  });
  it("offers a correction only where there is a sentence", () => {
    expect(hasWords("@all he go home")).toBe(true);
    expect(["@all", ":mimo-hi:", "https://a.b/c", "👍 5"].some(hasWords)).toBe(false);
  });
});
