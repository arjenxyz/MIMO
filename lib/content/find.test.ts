import { describe, expect, it } from "vitest";
import { closest, lettersApart, readTerm, sortFound, trPattern, type Found } from "./find";

const w = (lemma: string, tr: string, cefr = "A1", form?: string): Found => ({ lemma, tr, cefr, ...(form ? { form } : {}) });
const order = (list: Found[], q: string) => sortFound(list, q).map((x) => x.lemma);

describe("dictionary search order", () => {
  it("puts the exact Turkish meaning before words that only start with it", () => {
    expect(order([w("age", "çağ, evre", "A2"), w("event", "olay"), w("home", "ev, yuva, eve"), w("house", "ev"), w("evening", "akşam")], "ev")).toEqual(["house", "home", "evening", "event", "age"]);
  });

  it("puts the English word first when the letters are both", () => {
    expect(order([w("horse", "at"), w("throw", "atmak", "A2"), w("at", "-de/-da (yer)")], "at")).toEqual(["at", "horse", "throw"]);
  });

  it("finds a word by one of its forms", () => {
    expect(order([w("wentworth", "x"), w("go", "gitmek", "A1", "went")], "went")[0]).toBe("go");
  });

  it("does not count a note in brackets as a meaning", () => {
    expect(order([w("shine", "(ışık) tutmak", "A1"), w("light", "ışık", "A2")], "ışık")).toEqual(["light", "shine"]);
  });

  it("reads Turkish written without its marks", () => {
    const re = (q: string) => {
      const t = readTerm(q);
      return new RegExp(trPattern(t.tr, t.marked));
    };
    expect(re("odunc").test("ödünç almak")).toBe(true);
    expect(re("ISIK").test("ışık")).toBe(true);
    expect(re("run").test("sorun")).toBe(false);
    expect(re("kapı").test("kapi")).toBe(false);
    expect(order([w("lend", "ödünç vermek", "A2"), w("loan", "ödünç", "B2")], "odunc")).toEqual(["loan", "lend"]);
  });

  it("keeps signs out of the pattern", () => {
    expect(readTerm("(ev%").tr).toBe("ev");
    expect(readTerm("%_").tr).toBe("");
    expect(readTerm("çay").en).toBe("");
    expect(readTerm("İyi").tr).toBe("iyi");
  });
});

describe("spelling mistakes", () => {
  it("counts two swapped letters once", () => expect(lettersApart("recieve", "receive")).toBe(1));
  it("suggests only close words", () => {
    expect(closest("beatiful", ["beautiful", "beat", "beauty"])).toEqual(["beautiful"]);
    expect(closest("cat", ["car", "cut"])).toEqual([]);
  });
});
