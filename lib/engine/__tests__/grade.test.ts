import { describe, expect, it } from "vitest";
import fixtures from "../grade.fixtures.json";
import { editDistance, gradeChoice, gradeTyped, normalize, typoAllowance, type TypedQuestion } from "../grade";

const known = new Set(fixtures.words);
const isKnownWord = (w: string) => known.has(w);

type Case = {
  facet: TypedQuestion["facet"];
  expected: string;
  input: string;
  verdict?: string;
  grade?: number | null;
  synonyms?: string[];
  accepted?: string[];
  forms?: string[];
  synonymFits?: boolean;
  ms?: number;
};

describe("gradeTyped fixtures", () => {
  for (const c of fixtures.cases as Case[]) {
    it(`${c.facet}: "${c.input}" for "${c.expected}" is ${c.verdict}`, () => {
      const r = gradeTyped({ ...c, isKnownWord }, c.input, c.ms ?? 9000);
      expect(r.verdict).toBe(c.verdict);
      if ("grade" in c) expect(r.grade).toBe(c.grade);
    });
  }
  for (const c of fixtures.speed as Case[]) {
    it(`speed ${c.ms}ms gives ${c.grade}`, () => {
      expect(gradeTyped({ ...c, isKnownWord }, c.input, c.ms!).grade).toBe(c.grade);
    });
  }
});

describe("helpers", () => {
  it("normalizes case, spaces and punctuation", () => {
    expect(normalize("  It’s  Fine! ")).toBe("it's fine");
  });
  it("counts a swap as one edit", () => {
    expect(editDistance("recieve", "receive")).toBe(1);
    expect(editDistance("evidance", "evidence")).toBe(1);
  });
  it("scales typo allowance with length", () => {
    expect([3, 4, 5, 7, 8, 12].map(typoAllowance)).toEqual([0, 0, 1, 1, 2, 2]);
  });
  it("grades multiple choice by speed", () => {
    expect(gradeChoice(true, 1500, "x").grade).toBe(4);
    expect(gradeChoice(true, 8000, "x").grade).toBe(3);
    expect(gradeChoice(true, 20000, "x").grade).toBe(2);
    expect(gradeChoice(false, 1000, "x").grade).toBe(1);
  });
});
