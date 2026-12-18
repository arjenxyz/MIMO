import { describe, expect, it } from "vitest";
import { IRREGULAR_VERBS } from "@/lib/content/irregularVerbs";
import { buildIrregularQuestions } from "../irregularExercises";

describe("irregular verb choices", () => {
  const stages = ["recognize", "apply"] as const;

  it("always has one right option and no repeats", () => {
    for (const verb of IRREGULAR_VERBS) {
      for (const stage of stages) {
        for (const q of buildIrregularQuestions(stage, verb, IRREGULAR_VERBS)) {
          if (q.type !== "choice" || !q.options) continue;
          const opts = q.options.map((o) => o.toLowerCase());
          expect(new Set(opts).size).toBe(opts.length);
          const right = opts.filter((o) => q.accepted.map((a) => a.toLowerCase()).includes(o));
          expect(right, `${verb.base}: ${q.prompt} ${q.options.join("/")}`).toHaveLength(1);
          expect(q.options).toContain(q.answer);
        }
      }
    }
  });

  it("uses the verb's own and look-alike forms, not random other verbs", () => {
    const be = IRREGULAR_VERBS.find((v) => v.base === "be")!;
    const q = buildIrregularQuestions("recognize", be, IRREGULAR_VERBS).find((x) => x.prompt.startsWith("Match V1 to V2"))!;
    const wrong = q.options!.filter((o) => !q.accepted.includes(o));
    expect(wrong.length).toBe(3);
    // Each wrong option is a form of "be" or starts like it (beed, been, be ...).
    for (const w of wrong) expect(w.startsWith("b") || w.startsWith("w")).toBe(true);
  });

  it("gives four options for verbs whose forms are all the same", () => {
    const cut = IRREGULAR_VERBS.find((v) => v.base === "cut");
    if (!cut) return;
    for (const q of buildIrregularQuestions("recognize", cut, IRREGULAR_VERBS)) {
      if (q.type === "choice" && !q.prompt.startsWith("Which option is not")) expect(q.options!.length).toBe(4);
    }
  });
});
