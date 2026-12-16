import { describe, expect, it } from "vitest";
import { applyJudge, baseForms, checkDraft, checkPassage, checkSentence, onList, recallFlags, wordForm } from "./validate";

const draft = {
  lemma: "derive",
  pos: "verb",
  ipa: "/dɪˈraɪv/",
  cefr: "B2",
  family: ["derivation", "derivative", "Not a word!"],
  forms: ["derive", "derives", "derived", "deriving"],
  senses: [
    {
      tr: "türetmek, elde etmek",
      en: "to get something from a source",
      collocations: ["derive benefit from", "unrelated phrase"],
      synonyms: ["obtain", "derive"],
      examples: [
        { en: "Many English words are derived from Latin.", tr: "Birçok İngilizce kelime Latinceden türetilmiştir.", form: "derived" },
        { en: "Too short.", tr: "", form: "derive" },
        { en: "This sentence does not contain the word at all.", tr: "", form: "derive" },
      ],
    },
    { tr: "kaynaklanmak", en: "to come from", collocations: [], synonyms: [], examples: [] },
  ],
};

describe("checkDraft", () => {
  it("keeps only usable parts", () => {
    const r = checkDraft(draft, "derive");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.entry.senses).toHaveLength(1);
    expect(r.entry.senses[0].examples).toHaveLength(1);
    expect(r.entry.senses[0].collocations).toEqual(["derive benefit from"]);
    expect(r.entry.senses[0].synonyms).toEqual(["obtain"]);
    expect(r.entry.family).toEqual(["derivation", "derivative"]);
  });

  it("refuses a different lemma or no senses", () => {
    expect(checkDraft(draft, "drive").ok).toBe(false);
    expect(checkDraft({ ...draft, senses: [] }, "derive").ok).toBe(false);
    expect(checkDraft("nope", "derive").ok).toBe(false);
  });

  it("caps senses at three", () => {
    const s = draft.senses[0];
    const r = checkDraft({ ...draft, senses: [s, s, s, s] }, "derive");
    expect(r.ok && r.entry.senses.length).toBe(3);
  });
});

describe("applyJudge", () => {
  it("drops anything not marked ok and flags review", () => {
    const r = checkDraft({ ...draft, senses: [draft.senses[0], draft.senses[0]] }, "derive");
    if (!r.ok) throw new Error("draft refused");
    const { entry, needsReview } = applyJudge(r.entry, {
      senses: [
        { meaning: "ok", examples: ["ok"], collocations: ["doubtful"], synonyms: ["ok"] },
        { meaning: "wrong", examples: ["ok"], collocations: [], synonyms: [] },
      ],
      family: ["ok", "wrong"],
    });
    expect(entry.senses).toHaveLength(1);
    expect(entry.senses[0].collocations).toEqual([]);
    expect(entry.family).toEqual(["derivation"]);
    expect(needsReview).toBe(true);
  });

  it("passes a fully approved entry", () => {
    const r = checkDraft(draft, "derive");
    if (!r.ok) throw new Error("draft refused");
    const { needsReview } = applyJudge(r.entry, {
      senses: [{ meaning: "ok", examples: ["ok"], collocations: ["ok"], synonyms: ["ok"] }],
      family: ["ok", "ok"],
    });
    expect(needsReview).toBe(false);
  });

  it("survives a malformed report", () => {
    const r = checkDraft(draft, "derive");
    if (!r.ok) throw new Error("draft refused");
    const { entry, needsReview } = applyJudge(r.entry, {} as never);
    expect(entry.senses).toHaveLength(0);
    expect(needsReview).toBe(true);
  });
});

describe("recallFlags", () => {
  it("turns off recall when Turkish overlaps an earlier sense", () => {
    expect(recallFlags([{ tr: "kanıt, delil" }, { tr: "iz" }, { tr: "delil" }])).toEqual([true, true, false]);
  });
});

describe("wordForm", () => {
  it("matches whole words only", () => {
    expect(wordForm("Data were derived from surveys.", "derived")).toBe(true);
    expect(wordForm("Underived forms are rare.", "derived")).toBe(false);
  });
});

describe("checkPassage", () => {
  const body =
    "Sleep [[pla:3]] an important role in learning. During [[deep:2]] sleep, the brain [[repla:2]] what it learned during the day. " +
    "Students who [[sleep:2]] well usually remember more [[information:4]] than those who stay up late before an exam.";
  it("accepts a well formed passage", () => {
    const r = checkPassage(body.replace("[[pla:3]]", "[[plays:3]]").replace("[[repla:2]]", "[[replays:2]]"));
    expect(r.ok).toBe(true);
    expect(r.answers).toEqual(["plays", "deep", "replays", "sleep", "information"]);
  });
  it("accepts and normalizes the full Turkish alphabet in answer markers", () => {
    const upper = "ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ";
    const lower = "abcçdefgğhıijklmnoöprsştuüvyz";
    const r = checkPassage(body.replace("[[pla:3]]", `[[${upper}:1]]`));
    expect(r.ok).toBe(true);
    expect(r.answers[0]).toBe(lower);
  });
  it("refuses too few gaps or a full reveal", () => {
    expect(checkPassage("Short text with one [[gap:1]] only.").ok).toBe(false);
    expect(checkPassage(body.replace("[[deep:2]]", "[[deep:4]]")).ok).toBe(false);
  });
});

describe("checkSentence", () => {
  it("accepts a plain sentence and refuses digits or fragments", () => {
    expect(checkSentence("The library stays open late during the exam period.")).toBe(true);
    expect(checkSentence("Room 204 is closed today for cleaning work.")).toBe(false);
    expect(checkSentence("Too short.")).toBe(false);
  });
});

describe("Oxford word checks", () => {
  it("finds dictionary forms", () => {
    expect(baseForms("studied")).toContain("study");
    expect(baseForms("plays")).toContain("play");
    expect(baseForms("bigger")).toContain("big");
    expect(baseForms("making")).toContain("make");
    expect(baseForms("children")).toContain("child");
    expect(onList("Researchers", new Set(["researcher"]))).toBe(true);
    expect(onList("quantum", new Set(["research"]))).toBe(false);
  });
  const body =
    "Sleep [[plays:3]] an important role in learning. During [[deep:2]] sleep, the brain [[replays:2]] what it learned during the day. " +
    "Students who [[sleep:2]] well usually remember more [[information:4]] than those who stay up late before an exam.";
  const oxford = new Set(["play", "deep", "sleep", "information", "role", "learn"]);
  it("needs gaps from the target words", () => {
    const r = checkPassage(body, { oxford, targets: new Set(["play", "deep", "information"]) });
    expect(r.ok).toBe(true);
    expect(r.targets).toEqual(["plays", "deep", "information"]);
    expect(checkPassage(body, { oxford, targets: new Set(["play"]) }).ok).toBe(false);
  });
  it("needs most gaps to be Oxford words", () => {
    const few = new Set(["play", "deep", "information"]);
    expect(checkPassage(body, { oxford: few, targets: few }).ok).toBe(false);
    expect(checkPassage(body, { oxford: few, targets: few, oxfordShare: 0.6 }).ok).toBe(true);
  });
});
