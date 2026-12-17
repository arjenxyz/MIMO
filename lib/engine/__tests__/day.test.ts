import { describe, expect, it } from "vitest";
import { studyDay } from "../day";

describe("studyDay", () => {
  it("turns over at midnight Istanbul time", () => {
    expect(studyDay(new Date("2026-12-17T20:59:00Z"))).toBe("2026-12-17");
    expect(studyDay(new Date("2026-12-17T21:00:00Z"))).toBe("2026-12-18");
  });
});
