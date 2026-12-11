import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { decodePack, encodePack, packFileName, PackFileError } from "../packFile";
import type { Pack } from "@/lib/content/types";

const pack: Pack = {
  id: "p1",
  name: "Biyokimya 2. vize",
  description: "Ders notlarından",
  color: "#2b44d6",
  kind: "user",
  author: "Deniz",
  version: 3,
  count: 1,
  updatedAt: "2026-12-11T09:00:00Z",
  senseIds: ["u:enzyme#1"],
  entries: [
    {
      id: "u:enzyme",
      lemma: "enzyme",
      pos: "noun",
      family: ["enzymatic"],
      confusables: [],
      quality: "user",
      senses: [
        {
          id: "u:enzyme#1",
          position: 1,
          tr: "enzim",
          en: "a protein that speeds up a chemical reaction",
          collocations: [],
          synonyms: [],
          accepted: [],
          forms: ["enzyme", "enzymes"],
          hasRecall: true,
          examples: [{ en: "Enzymes speed up reactions.", form: "Enzymes" }],
        },
      ],
    },
  ],
};

describe(".mimo files", () => {
  it("round-trips a pack", () => {
    const back = decodePack(encodePack(pack));
    expect(back.name).toBe(pack.name);
    expect(back.entries[0].senses[0].tr).toBe("enzim");
    expect(back.senseIds).toEqual(["u:enzyme#1"]);
  });

  it("refuses something that is not a zip", () => {
    expect(() => decodePack(strToU8("hello"))).toThrow(PackFileError);
  });

  it("refuses a newer format", () => {
    const z = zipSync({ "manifest.json": strToU8(JSON.stringify({ format: 99 })), "entries.json": strToU8("[]") });
    expect(() => decodePack(z)).toThrow(/daha yeni/);
  });

  it("caps field lengths", () => {
    const long = "<img src=x onerror=alert(1)>".repeat(20);
    const bad: Pack = { ...pack, entries: [{ ...pack.entries[0], senses: [{ ...pack.entries[0].senses[0], tr: long }] }] };
    const back = decodePack(encodePack(bad));
    expect(back.entries[0].senses[0].tr.length).toBeLessThanOrEqual(120);
  });

  it("makes a safe file name", () => {
    expect(packFileName("Biyokimya 2. vize")).toBe("biyokimya-2-vize.mimo");
  });
});
