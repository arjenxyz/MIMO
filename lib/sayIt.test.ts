import { describe, expect, it } from "vitest";
import { heardWord } from "@/lib/sayIt";

describe("heardWord", () => {
  it("matches the word alone or inside a phrase", () => {
    expect(heardWord(["About"], "about")).toBe(true);
    expect(heardWord(["it's about"], "about")).toBe(true);
    expect(heardWord(["a bout", "about."], "about")).toBe(true);
  });
  it("does not match a different word", () => {
    expect(heardWord(["above"], "about")).toBe(false);
    expect(heardWord(["throughout"], "out")).toBe(false);
  });
});
