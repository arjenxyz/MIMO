import { describe, expect, it } from "vitest";
import type { Entry, Sense } from "@/lib/content/types";
import { answerDrill, buildDrill, DRILL_RETRY_GAP, drillQuestion, nextDrill, startDrill } from "../drill";

function seq(seed = 1) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

function word(i: number, lemma: string, tr: string, pos = "noun") {
  const sense: Sense = { id: `s${i}`, position: 1, tr, en: "", collocations: [], synonyms: [], accepted: [], forms: [], hasRecall: true, examples: [] };
  const entry: Entry = { id: `e${i}`, lemma, pos, family: [], confusables: [], quality: "ai_verified", senses: [sense] };
  return { entry, sense };
}

const pool = [
  word(0, "house", "ev"),
  word(1, "car", "araba"),
  word(2, "tree", "ağaç"),
  word(3, "book", "kitap"),
  word(4, "water", "su"),
  word(5, "run", "koşmak", "verb"),
];

describe("buildDrill", () => {
  it("takes each sense once, up to the count, and alternates directions on mix", () => {
    const deck = buildDrill(["s0", "s1", "s1", "s2", "s3"], "mix", 3, seq());
    expect(deck).toHaveLength(3);
    expect(new Set(deck.map((c) => c.senseId)).size).toBe(3);
    expect(deck.map((c) => c.dir)).toEqual(["en-tr", "tr-en", "en-tr"]);
    expect(buildDrill(["s0", "s1"], "tr-en", 10, seq()).every((c) => c.dir === "tr-en")).toBe(true);
  });
});

describe("drillQuestion", () => {
  it("asks the Turkish meaning with four Turkish options", () => {
    const q = drillQuestion({ senseId: "s0", dir: "en-tr" }, pool[0], pool, seq());
    expect(q.prompt).toBe("house");
    expect(q.options).toHaveLength(4);
    expect(q.options).toContain("ev");
    expect(new Set(q.options).size).toBe(4);
  });
  it("asks the English word with four headwords, same part of speech first", () => {
    const q = drillQuestion({ senseId: "s1", dir: "tr-en" }, pool[1], pool, seq(7));
    expect(q.prompt).toBe("araba");
    expect(q.answer).toBe("car");
    expect(q.options).toHaveLength(4);
    expect(q.options).not.toContain("run");
  });
});

describe("drill round", () => {
  it("brings a missed card back a few questions later and scores first tries", () => {
    const deck = buildDrill(["s0", "s1", "s2", "s3", "s4", "s5"], "en-tr", 6, seq());
    let st = startDrill(deck);
    const missedCard = st.queue[0];
    st = nextDrill(answerDrill(st, false));
    expect(st.queue).toHaveLength(7);
    expect(st.queue[1 + DRILL_RETRY_GAP]).toBe(missedCard);
    while (st.index < st.queue.length) st = nextDrill(answerDrill(st, true));
    expect(st.firstTry).toBe(5);
    expect(st.missed).toHaveLength(1);
    expect(st.answered).toBe(7);
  });
});

import { weakestFirst } from "@/app/drill/source";
import type { CardKey, CardState } from "@/lib/engine/types";

describe("weakestFirst", () => {
  const card = (senseId: string, lapses: number, stability: number, last: string): [CardKey, CardState] => [
    `${senseId}::recognize` as CardKey,
    { senseId, facet: "recognize" as CardState["facet"], lapses, leech: false, card: { stability, last_review: new Date(last) } as CardState["card"] },
  ];
  it("puts the most missed and least stable words first", () => {
    const cards = new Map([card("a", 0, 10, "2026-12-10"), card("b", 3, 5, "2026-12-14"), card("c", 0, 1, "2026-12-01"), card("d", 0, 1, "2026-12-12")]);
    expect(weakestFirst(["a", "b", "c", "d"], cards, 0)).toEqual(["b", "c", "d", "a"]);
    expect(weakestFirst(["a", "b", "c", "d"], cards, 1)).toEqual(["b", "c"]);
  });
});
