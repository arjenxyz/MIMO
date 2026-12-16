import { describe, expect, it } from "vitest";
import { isClozeAnswerCorrect, normalizeClozeAnswer, normalizeClozeLetter, parseClozePassage, extractGaps } from "./detCloze";

describe("Turkish cloze casing", () => {
  const lower = "abcçdefgğhıijklmnoöprsştuüvyz";
  const upper = "ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ";

  it("accepts every Turkish letter and normalizes its uppercase form", () => {
    expect(Array.from(upper).every((letter) => normalizeClozeLetter(letter) !== "")).toBe(true);
    expect(Array.from(lower).every((letter) => normalizeClozeLetter(letter) !== "")).toBe(true);
    expect(["I", "İ", "ı", "i"].map(normalizeClozeLetter)).toEqual(["I", "İ", "ı", "i"]);
    expect(normalizeClozeAnswer(upper)).toBe(lower);
    expect(isClozeAnswerCorrect(upper, lower)).toBe(true);
  });

  it("handles dotted and dotless I across Turkish and English casing", () => {
    expect(isClozeAnswerCorrect("İ", "i")).toBe(true);
    expect(isClozeAnswerCorrect("I", "ı")).toBe(true);
    expect(isClozeAnswerCorrect("I", "i")).toBe(true);
    expect(isClozeAnswerCorrect("ı", "i")).toBe(false);
    expect(isClozeAnswerCorrect("çğıöşü", "ÇĞIÖŞÜ")).toBe(true);
  });

  it("keeps English uppercase I case-insensitive", () => {
    expect(isClozeAnswerCorrect("INFORMATION", "information")).toBe(true);
  });

  it("keeps punctuation handling and rejects non-letter input", () => {
    expect(normalizeClozeLetter("1")).toBe("");
    expect(normalizeClozeLetter("!")).toBe("");
    expect(normalizeClozeLetter("A-")).toBe("-");
  });

  it("normalizes uppercase Turkish passage answers", () => {
    const [gap] = extractGaps(parseClozePassage(`[[${upper}:1]]`));
    expect(gap.answer).toBe(lower);
    expect(gap.missing).toBe(lower.slice(1));
  });
});

describe("English answers keep English casing", () => {
  it("does not turn a capital I into a dotless ı", () => {
    const [gap] = extractGaps(parseClozePassage("We flew to [[India:2]] last year."));
    expect(gap.answer).toBe("india");
    expect(gap.missing).toBe("dia");
    expect(isClozeAnswerCorrect("dia", gap.missing)).toBe(true);
    expect(isClozeAnswerCorrect("DİA", gap.missing)).toBe(true);
  });
});
