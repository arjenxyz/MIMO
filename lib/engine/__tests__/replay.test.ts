import { describe, expect, it } from "vitest";
import { applyReview, mergeReviews, replay } from "../replay";
import { cardKey, type ReviewEntry } from "../types";

const r = (id: string, at: string, grade: 1 | 2 | 3 | 4, device = "a"): ReviewEntry => ({
  id,
  senseId: "derive#1",
  facet: "recognize",
  grade,
  correct: grade > 1,
  ms: 4000,
  reviewedAt: at,
  deviceId: device,
});

const phone = [r("1", "2026-12-01T09:00:00Z", 3), r("3", "2026-12-04T09:00:00Z", 3, "phone")];
const laptop = [r("1", "2026-12-01T09:00:00Z", 3), r("2", "2026-12-02T20:00:00Z", 1, "laptop")];

describe("log replay", () => {
  it("gives the same card on every device after a merge", () => {
    const a = replay(mergeReviews(phone, laptop));
    const b = replay(mergeReviews(laptop, phone));
    const ka = a.get(cardKey("derive#1", "recognize"))!;
    const kb = b.get(cardKey("derive#1", "recognize"))!;
    expect(ka.card.due.toISOString()).toBe(kb.card.due.toISOString());
    expect(ka.card.reps).toBe(3);
    expect(ka.lapses).toBe(kb.lapses);
  });

  it("does not count the same review twice", () => {
    expect(mergeReviews(phone, laptop).map((x) => x.id)).toEqual(["1", "2", "3"]);
  });

  it("matches incremental application", () => {
    const all = mergeReviews(phone, laptop);
    const inc = new Map();
    for (const x of all) applyReview(inc, x);
    const full = replay(all);
    const key = cardKey("derive#1", "recognize");
    expect(inc.get(key).card.due.toISOString()).toBe(full.get(key)!.card.due.toISOString());
  });

  it("flags a leech after six lapses", () => {
    const log: ReviewEntry[] = [];
    let t = Date.parse("2026-11-01T09:00:00Z");
    log.push(r("g0", new Date(t).toISOString(), 3));
    for (let i = 0; i < 6; i++) {
      t += 3 * 86400000;
      log.push(r(`g${i}a`, new Date(t).toISOString(), 3));
      t += 5 * 86400000;
      log.push(r(`g${i}b`, new Date(t).toISOString(), 1));
    }
    expect(replay(log).get(cardKey("derive#1", "recognize"))!.leech).toBe(true);
  });
});
