import { describe, expect, it } from "vitest";
import { firstName, nameProblem, onlyLetters } from "./name";

describe("names", () => {
  it("keeps letters only, Turkish ones too", () => {
    expect(onlyLetters("Ayşe 2")).toBe("Ayşe");
    expect(onlyLetters("Çağrı!🙂")).toBe("Çağrı");
    expect(onlyLetters("İlknur_ Öz")).toBe("İlknurÖz");
    expect(onlyLetters("Mehmet Can")).toBe("MehmetCan");
    expect(onlyLetters("abcdefghijklmnopqrstu")).toHaveLength(16);
  });
  it("tells what is wrong", () => {
    expect(nameProblem("A")).toBe("length");
    expect(nameProblem("Ali2")).toBe("letters");
    expect(nameProblem("Ali Can")).toBe("letters");
    expect(nameProblem("Şükrü")).toBeNull();
  });
  it("takes a usable first name from a full name", () => {
    expect(firstName("Arjen Esen")).toBe("Arjen");
    expect(firstName("Ö. Kaya")).toBeNull();
    expect(firstName("  Günay-Su  ")).toBe("GünaySu");
    expect(firstName(null)).toBeNull();
  });
});
