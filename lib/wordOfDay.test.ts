import { describe, expect, it } from "vitest";
import { questionPost, pickWord, readWordEmbed, turkeyNow, wordPost } from "./wordOfDay";
import { readQuestion } from "./chat";

describe("word of the day", () => {
  it("never picks a word that was posted", () => {
    const words = ["a", "b", "c"].map((id) => ({ id }));
    for (let i = 0; i < 20; i++) expect(pickWord(words, (w) => w.id, new Set(["a", "c"]))?.id).toBe("b");
    expect(pickWord(words, (w) => w.id, new Set(["a", "b", "c"]))).toBeNull();
  });
  it("picks at random among the rest", () => {
    const words = ["a", "b", "c", "d"].map((id) => ({ id }));
    expect(pickWord(words, (w) => w.id, new Set(), () => 0)?.id).toBe("a");
    expect(pickWord(words, (w) => w.id, new Set(), () => 0.99)?.id).toBe("d");
  });
  it("uses Turkey time", () => {
    expect(turkeyNow(new Date("2026-12-20T05:59:00Z"))).toEqual({ day: "2026-12-20", hour: 8 });
    expect(turkeyNow(new Date("2026-12-20T06:00:00Z"))).toEqual({ day: "2026-12-20", hour: 9 });
    expect(turkeyNow(new Date("2026-12-20T21:30:00Z"))).toEqual({ day: "2026-12-21", hour: 0 });
  });
  it("builds a bot post the page can read back", () => {
    const p = wordPost({ word: "break", pos: "verb", ipa: "/breɪk/", cefr: "A1", meaning: "to separate into pieces", meaning_tr: "kırmak", example: "I broke the screen.", example_tr: "Ekranı kırdım.", collocations: ["break a glass"], forms: ["break", "broke", "broken"], synonyms: ["smash"], day: "2026-12-20" });
    expect(p).toMatchObject({ channel: "word-of-the-day", author_kind: "bot", author_name: "LENTO" });
    const e = readWordEmbed(p.embed);
    expect(e?.word).toBe("break");
    expect(e?.forms).toEqual(["broke", "broken"]);
    expect(readWordEmbed({ title: "x" })).toBeNull();
  });
  it("asks one question a day that the chat can read", () => {
    const e = readWordEmbed({ kind: "word", word: "develop", meaning: "to grow", day: "2026-12-23" })!;
    const p = questionPost(e, "general");
    expect(p).toEqual(questionPost(e, "general"));
    expect(readQuestion(p.embed)?.prompt).toContain("develop");
    expect(questionPost({ ...e, day: "2026-12-24" }, "general").embed.prompt).not.toBe(p.embed.prompt);
    expect(p.author_id).toBeNull();
    expect(p.author_name).toBe("HOPO");
  });
});
