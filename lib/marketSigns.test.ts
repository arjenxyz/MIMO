import { expect, it } from "vitest";
import { SIGNS } from "./marketSigns";

it("has square signs, and a colour for every letter", () => {
  for (const [name, { rows, colours }] of Object.entries(SIGNS)) {
    expect(rows, name).toHaveLength(14);
    for (const r of rows) {
      expect(r, name).toHaveLength(14);
      expect([...r].filter((c) => c !== "." && !colours[c]), name).toEqual([]);
    }
  }
});
