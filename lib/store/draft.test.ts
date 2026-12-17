import { describe, expect, it } from "vitest";
import { clearDraft, DRAFT_MAX_AGE_MS, loadDraft, saveDraft } from "./draft";

function memory(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, String(v)),
  };
}

const isNum = (x: unknown): x is { n: number } => !!x && typeof (x as { n: unknown }).n === "number";

describe("drafts", () => {
  it("come back for the same screen, settings and device", () => {
    const s = memory();
    saveDraft("study", "full", "dev-1", { n: 3 }, 1000, s);
    expect(loadDraft("study", "full", "dev-1", isNum, 2000, s)).toEqual({ data: { n: 3 }, savedAt: 1000 });
  });

  it("are thrown away for other settings, another device, old age or a wrong shape", () => {
    const s = memory();
    saveDraft("study", "full", "dev-1", { n: 3 }, 1000, s);
    expect(loadDraft("study", "short", "dev-1", isNum, 2000, s)).toBeNull();
    saveDraft("study", "full", "dev-1", { n: 3 }, 1000, s);
    expect(loadDraft("study", "full", "dev-2", isNum, 2000, s)).toBeNull();
    saveDraft("study", "full", "dev-1", { n: 3 }, 1000, s);
    expect(loadDraft("study", "full", "dev-1", isNum, 1000 + DRAFT_MAX_AGE_MS, s)).toBeNull();
    saveDraft("study", "full", "dev-1", { n: "3" }, 1000, s);
    expect(loadDraft("study", "full", "dev-1", isNum, 2000, s)).toBeNull();
    // Thrown away means gone, not tried again next time.
    expect(s.length).toBe(0);
  });

  it("ignore an older version and broken text", () => {
    const s = memory();
    s.setItem("mimo-draft:study", JSON.stringify({ v: 0, key: "full", device: "dev-1", savedAt: 1000, data: { n: 1 } }));
    expect(loadDraft("study", "full", "dev-1", isNum, 2000, s)).toBeNull();
    s.setItem("mimo-draft:study", "{not json");
    expect(loadDraft("study", "full", "dev-1", isNum, 2000, s)).toBeNull();
  });

  it("are not saved before the device is known, and can be cleared", () => {
    const s = memory();
    saveDraft("study", "full", "", { n: 1 }, 1000, s);
    expect(s.length).toBe(0);
    saveDraft("study", "full", "dev-1", { n: 1 }, 1000, s);
    clearDraft("study", s);
    expect(s.length).toBe(0);
  });

  it("survive a full or blocked storage without throwing", () => {
    const s = memory();
    s.setItem = () => {
      throw new Error("QuotaExceededError");
    };
    expect(() => saveDraft("study", "full", "dev-1", { n: 1 }, 1000, s)).not.toThrow();
  });
});
