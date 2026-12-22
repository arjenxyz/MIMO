import { describe, expect, it } from "vitest";
import { CASES, caseFromTitle, caseQuestions, caseRoomTitle, clueParts, stepChoices, suspectsLeft } from "./cases";

describe("detective cases", () => {
  for (const c of CASES) {
    describe(c.title, () => {
      const qs = caseQuestions(c);

      it("fits the live game's limits (the server checks the same)", () => {
        expect(qs.length).toBeGreaterThanOrEqual(3);
        expect(qs.length).toBeLessThanOrEqual(30);
        expect(caseRoomTitle(c).length).toBeLessThanOrEqual(80);
        for (const q of qs) {
          expect(q.p.length).toBeGreaterThan(0);
          expect(q.p.length).toBeLessThanOrEqual(80);
          expect(q.o.length).toBeGreaterThanOrEqual(2);
          expect(q.o.length).toBeLessThanOrEqual(4);
          for (const o of q.o) expect(o.length).toBeLessThanOrEqual(80);
          expect(q.a).toBeGreaterThanOrEqual(0);
          expect(q.a).toBeLessThan(q.o.length);
          expect(new Set(q.o).size).toBe(q.o.length);
        }
      });

      it("finds its case from the room title", () => {
        expect(caseFromTitle(caseRoomTitle(c))?.id).toBe(c.id);
      });

      it("marks exactly one word in every clue", () => {
        for (const s of c.steps) if (s.kind === "clue") expect(clueParts(s.text).filter((p) => p.word)).toHaveLength(1);
      });

      it("never clears the thief, and ends with the thief still in the game", () => {
        const final = c.steps[c.steps.length - 1];
        expect(final.kind).toBe("final");
        if (final.kind !== "final") return;
        for (const [i, s] of c.steps.entries()) {
          if (s.kind === "deduce") {
            expect(s.clears).not.toBe(final.culprit);
            expect(suspectsLeft(c, i)).toContain(s.clears);
          }
        }
        expect(suspectsLeft(c, c.steps.length - 1)).toContain(final.culprit);
      });

      it("has clues behind every suspect it clears", () => {
        for (const [i, s] of c.steps.entries()) {
          if (s.kind !== "deduce") continue;
          const before = c.steps.slice(0, i).filter((x) => x.kind === "clue" && x.about === s.clears && x.effect === "clears");
          expect(before.length).toBeGreaterThan(0);
        }
      });

      it("asks about the people at each who-step", () => {
        for (const [i, s] of c.steps.entries()) {
          if (s.kind === "clue") continue;
          expect(qs[i].o).toEqual(stepChoices(c, i).map((n) => c.suspects[n].name));
        }
      });
    });
  }

  it("doesn't put the right meaning in the same place every time", () => {
    const places = CASES.flatMap((c) => caseQuestions(c).filter((_, i) => c.steps[i].kind === "clue").map((q) => q.a));
    expect(new Set(places).size).toBeGreaterThanOrEqual(3);
  });
});
