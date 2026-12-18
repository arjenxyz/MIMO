import { describe, expect, it } from "vitest";
import { IRREGULAR_VERBS } from "../irregularVerbs";
import { POOL_VERBS, VERB_LEVEL } from "../irregularPool";

describe("irregular verb example pool", () => {
  it("covers every A1–B2 verb and nothing else", () => {
    expect(IRREGULAR_VERBS.map((verb) => verb.base).sort()).toEqual(Object.keys(VERB_LEVEL).sort());
    expect(POOL_VERBS.sort()).toEqual(Object.keys(VERB_LEVEL).sort());
  });

  it("has at least four sentences for each form, each with its target word and a Turkish meaning", () => {
    for (const verb of IRREGULAR_VERBS) {
      for (const form of ["v1", "v2", "v3"] as const) {
        const rows = verb.pool.filter((item) => item.form === form);
        expect(rows.length, `${verb.base} ${form}`).toBeGreaterThanOrEqual(4);
        for (const row of rows) {
          const accepted = form === "v1" ? [verb.base] : form === "v2" ? verb.past : verb.participle;
          expect(accepted.map((a) => a.toLowerCase()), row.sentence).toContain(row.target.toLowerCase());
          expect(row.translation?.length ?? 0, row.sentence).toBeGreaterThan(3);
        }
      }
    }
  });

  it("has no sentence twice", () => {
    const all = IRREGULAR_VERBS.flatMap((verb) => verb.pool.map((item) => item.sentence));
    expect(new Set(all).size).toBe(all.length);
  });
});
