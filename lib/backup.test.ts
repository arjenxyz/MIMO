import { describe, expect, it } from "vitest";
import { readBackup, writeBackup } from "./backup";
import { DEFAULT_SETTINGS } from "./store/local";
import { createFormProgress } from "./engine/irregularLearning";
import type { ReviewEntry } from "./engine/types";

const id = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
const answer = (i: number, more: Partial<ReviewEntry> = {}): ReviewEntry => ({ id: id(i), senseId: "ox-1", facet: "recall", grade: 3, correct: true, ms: 900, reviewedAt: "2026-12-01T10:00:00.000Z", deviceId: "d", ...more });
const now = Date.parse("2026-12-24T10:00:00Z");
const file = (more: object) => JSON.stringify({ app: "MIMO", answers: [], ...more });

describe("backup", () => {
  it("reads back everything it wrote", () => {
    const verbs = [createFormProgress("go", "v2")];
    const det = { id: "x", itemId: 3, kind: "read_complete" as const, correct: 4, total: 5, at: "2026-12-01T10:00:00.000Z" };
    const text = writeBackup({
      account: "a@example.com",
      settings: { ...DEFAULT_SETTINGS, dailyNew: 20, activePackIds: ["ox3000-a1-1"] },
      packs: [{ id: "ox3000-a1-1", name: "A1", count: 100 }],
      answers: [answer(1), answer(2, { answer: "gitmek" })],
      practice: [det],
      irregular: { progress: verbs, attempts: [], sessions: [] },
    });
    const b = readBackup(text, now)!;
    expect(b.answers).toEqual([{ ...answer(1), answer: undefined }, answer(2, { answer: "gitmek" })]);
    expect(b).toMatchObject({ account: "a@example.com", packIds: ["ox3000-a1-1"], practice: [det], settings: { dailyNew: 20, reviewCap: 120, activePackIds: ["ox3000-a1-1"] } });
    expect(b.irregular.progress).toEqual(verbs);
  });

  it("reads files made before the verbs were in them", () => {
    expect(readBackup(file({ answers: [answer(1)] }), now)).toMatchObject({ irregular: { progress: [] }, practice: [], packIds: [] });
  });

  it("keeps every kind of word id that MIMO has", () => {
    const ids = ["sample:data#1", "ice cream#2", "0b8f2c1e-1111-4111-8111-111111111111", "o'clock:1", "café#1"];
    expect(readBackup(file({ answers: ids.map((senseId, i) => answer(i, { senseId })) }), now)!.answers.map((r) => r.senseId)).toEqual(ids);
  });

  it("turns away other files", () => {
    for (const x of ["", "hello", "null", "[]", "{}", '{"app":"OTHER","answers":[]}', '{"app":"MIMO","answers":"no"}']) expect(readBackup(x, now)).toBeNull();
  });

  it("leaves out broken, doubled, odd and future rows", () => {
    const b = readBackup(
      file({
        answers: [answer(1), answer(1), null, 7, { id: "x" }, answer(2, { grade: 9 as never }), answer(3, { reviewedAt: "2030-01-01T00:00:00Z" }), answer(4, { senseId: "a),b(" })],
        practice: [{ id: 1 }, null],
        settings: { dailyNew: 9999, reviewCap: "all", activePackIds: ["ok", 5, "../x y"] },
        packs: "none",
        irregular: { progress: [{ id: "go:v2" }], attempts: [{}], sessions: 4 },
      }),
      now,
    )!;
    expect(b.answers.map((r) => r.id)).toEqual([id(1)]);
    expect(b).toMatchObject({ practice: [], packIds: [], settings: { activePackIds: ["ok"] }, irregular: { progress: [], attempts: [], sessions: [] } });
    expect(b.settings.dailyNew).toBeUndefined();
  });
});
