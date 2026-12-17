import { describe, expect, it } from "vitest";
import { cleanReview } from "./validate";

const good = {
  id: "0b6c6b0e-6d1f-4a51-9d39-0c7d2f7f2a10",
  senseId: "abandon.v.1",
  facet: "recall",
  grade: 3,
  correct: true,
  answer: "abandon",
  ms: 1234.6,
  reviewedAt: "2026-12-17T08:00:00.000Z",
  deviceId: "dev-1",
};

describe("cleanReview", () => {
  it("keeps a good answer", () => {
    expect(cleanReview(good)).toEqual({ ...good, ms: 1235 });
  });

  it("tidies what an older version left (long answer, no time, no device)", () => {
    const r = cleanReview({ ...good, answer: "x".repeat(500), ms: undefined, deviceId: undefined });
    expect(r?.answer).toHaveLength(200);
    expect(r?.ms).toBe(0);
    expect(r?.deviceId).toBe("unknown");
  });

  it("turns away rows the server would refuse", () => {
    expect(cleanReview({ ...good, id: "1" })).toBeNull();
    expect(cleanReview({ ...good, facet: "spell" })).toBeNull();
    expect(cleanReview({ ...good, grade: 5 })).toBeNull();
    expect(cleanReview({ ...good, grade: 2.5 })).toBeNull();
    expect(cleanReview({ ...good, correct: "yes" })).toBeNull();
    expect(cleanReview({ ...good, reviewedAt: "dün" })).toBeNull();
    expect(cleanReview({ ...good, senseId: "" })).toBeNull();
    expect(cleanReview(null)).toBeNull();
    expect(cleanReview("text")).toBeNull();
  });
});
