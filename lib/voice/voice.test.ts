import { describe, expect, it } from "vitest";
import { readNotes } from "./mesh";
import { NO_PREFS, cleanPrefs, keyName } from "./prefs";

describe("notes from another device", () => {
  it("keeps the good ones and drops the rest", () => {
    const good = [{ k: "offer", e: 1, sdp: "v=0" }, { k: "ice", e: 1, c: [{ candidate: "x" }] }, { k: "again", e: 2 }];
    expect(readNotes(JSON.stringify([...good, null, 5, { k: "offer", e: 1 }, { k: "ice", e: 1, c: "x" }, { k: "ice", e: 1, c: [null] }, { k: "again" }, { k: "other", e: 1 }]))).toEqual(good);
  });
  it("survives nonsense", () => {
    for (const t of ["", "{", "null", '{"k":"again","e":1}']) expect(readNotes(t)).toEqual([]);
  });
});
describe("voice settings", () => {
  it("falls back to the usual ones", () => {
    for (const x of [null, 3, "x", {}]) expect(cleanPrefs(x)).toEqual(NO_PREFS);
  });
  it("keeps only volumes that say something", () => {
    expect(cleanPrefs({ volumes: { a: 0.5, b: 1, c: -1, d: "x", e: 0 } }).volumes).toEqual({ a: 0.5, e: 0 });
  });
  it("names keys", () => expect(["KeyV", "Digit4", "ControlLeft", "Space"].map(keyName)).toEqual(["V", "4", "Control Left", "Space"]));
});
