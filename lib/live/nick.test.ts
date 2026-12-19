import { describe, expect, it } from "vitest";
import { nickKey, nickProblem } from "./nick";

describe("nickProblem", () => {
  it("lets ordinary names through", () => {
    for (const n of ["Arjen", "Ayşe K.", "Mehmet_10", "Sıkıntı", "Gotham", "Dickens", "Ismail", "Kasımpaşa", "peacock", "grape", "Mal1k"])
      expect(nickProblem(n), n).toBeNull();
  });
  it("catches bad words, also in disguise", () => {
    for (const n of ["orospu", "0r0spu", "orrrospu", "s.1.k", "f u c k", "FUUUCK", "sh1t", "amk", "a.q", "yarrak", "B1TCH", "ibne", "piç", "s3x"])
      expect(nickProblem(n), n).toBe("bad");
  });
  it("checks length and characters", () => {
    expect(nickProblem("a")).toBe("length");
    expect(nickProblem("abcdefghijklmnopq")).toBe("length");
    expect(nickProblem("<script>")).toBe("chars");
    expect(nickProblem("1234")).toBe("chars");
  });
  it("makes look-alike names the same key", () => {
    expect(nickKey("Ayşe")).toBe(nickKey("AYSE"));
    expect(nickKey("A y s e")).toBe("ayse");
  });
});
