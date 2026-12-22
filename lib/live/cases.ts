import type { LiveQuestion } from "./questions";

/**
 * Detective cases for the live game. The board tells the story; the phones answer.
 * Every clue hides one English word: the class has to understand the word to read the clue.
 * Steps, in order: clues, "who can it not be?" questions, and at the end "who did it?".
 * All texts are A1–A2 English.
 */

export type Look = {
  /** 0 light … 3 dark. */
  skin: 0 | 1 | 2 | 3;
  hair: "short" | "long" | "curly" | "bun" | "bald" | "cap" | "pony";
  hairColor: string;
  shirt: string;
  glasses?: boolean;
  beard?: boolean;
};

export type Suspect = { name: string; role: string; says: string; look: Look };

export type ClueDoc = "photo" | "note" | "receipt" | "ticket" | "message" | "report";

export type ClueStep = {
  kind: "clue";
  doc: ClueDoc;
  /** What the clue is, like "A bus ticket". */
  title: string;
  /** The clue. The word to learn is in [[double brackets]], as it is written in the text. */
  text: string;
  word: string;
  /** Four simple English meanings; `a` is the right one. */
  options: [string, string, string, string];
  a: number;
  tr: string;
  /** What the clue tells the detectives, once the word is clear. */
  tells: string;
  /** The suspect the clue is about. */
  about: number;
  /** clears: they didn't do it. points: it looks bad for them. */
  effect: "clears" | "points";
};

export type DeduceStep = { kind: "deduce"; clears: number; why: string };
export type FinalStep = { kind: "final"; culprit: number; confession: string };
export type CaseStep = ClueStep | DeduceStep | FinalStep;

export type DetectiveCase = {
  id: string;
  number: number;
  title: string;
  level: "A1" | "A2";
  place: string;
  /** The thing that is gone, short: "the cake". */
  thing: string;
  story: string[];
  suspects: Suspect[];
  steps: CaseStep[];
};

/** Points for a right answer: understanding a word, clearing a suspect, naming the thief. */
export const CASE_POINTS = { clue: 1000, deduce: 1500, final: 2000 } as const;
/** Seconds to answer: there is reading to do. */
export const CASE_SECONDS = 30;
/** Rooms for a case have this in front of their title, so phones know what they play. */
export const CASE_PREFIX = "Case: ";

export const CASES: DetectiveCase[] = [
  {
    id: "cake",
    number: 1,
    title: "The Missing Birthday Cake",
    level: "A1",
    place: "Café Luna",
    thing: "the cake",
    story: [
      "It is Saturday at Café Luna.",
      "There is a big chocolate cake for Tom’s birthday party at 6 pm.",
      "At 5 pm the cake is in the kitchen. At 5:30 it is gone!",
      "Four people were in the café. One of them took the cake.",
    ],
    suspects: [
      {
        name: "Anna",
        role: "waiter",
        says: "I was in the garden. I was cleaning the tables.",
        look: { skin: 0, hair: "pony", hairColor: "#c8792b", shirt: "#3b82f6" },
      },
      {
        name: "Ben",
        role: "cook",
        says: "I was in the kitchen, and then I went to the shop.",
        look: { skin: 2, hair: "bald", hairColor: "#2b2118", shirt: "#f5f5f4", beard: true },
      },
      {
        name: "Carla",
        role: "Tom’s sister",
        says: "I was at the door. I was waiting for my friends.",
        look: { skin: 1, hair: "long", hairColor: "#1f1a17", shirt: "#e11d48" },
      },
      {
        name: "Dan",
        role: "milk delivery",
        says: "I brought the milk, and then I left.",
        look: { skin: 3, hair: "cap", hairColor: "#111111", shirt: "#16a34a" },
      },
    ],
    steps: [
      {
        kind: "clue",
        doc: "photo",
        title: "A photo from 5:20",
        text: "Anna is in the garden. Her hair and her clothes are [[wet]] because it is raining.",
        word: "wet",
        options: ["covered with water", "very hungry", "very tired", "very happy"],
        a: 0,
        tr: "ıslak",
        tells: "Anna was outside in the rain at 5:20.",
        about: 0,
        effect: "clears",
      },
      {
        kind: "clue",
        doc: "note",
        title: "A note from a customer",
        text: "The waiter with red hair was with us in the garden the [[whole]] time. She didn’t go inside.",
        word: "whole",
        options: ["all of it", "only a short part", "the first part", "never"],
        a: 0,
        tr: "bütün",
        tells: "Anna never went into the kitchen.",
        about: 0,
        effect: "clears",
      },
      { kind: "deduce", clears: 0, why: "Anna was in the garden the whole time, and she was wet from the rain." },
      {
        kind: "clue",
        doc: "receipt",
        title: "A delivery paper",
        text: "Milk: 20 bottles. [[Arrived]] at Café Luna: 5:15. Left: 5:18.",
        word: "arrive",
        options: ["to come to a place", "to buy something", "to forget something", "to cook something"],
        a: 0,
        tr: "varmak, gelmek",
        tells: "Dan was in the café for only three minutes.",
        about: 3,
        effect: "clears",
      },
      {
        kind: "clue",
        doc: "report",
        title: "The shop next door",
        text: "At 5:20 I looked inside Dan’s van. It was [[empty]]. There was no cake, only old bottles.",
        word: "empty",
        options: ["with nothing inside", "very big", "very clean", "full of food"],
        a: 0,
        tr: "boş",
        tells: "There was no cake in Dan’s van.",
        about: 3,
        effect: "clears",
      },
      { kind: "deduce", clears: 3, why: "Dan was in the café for three minutes, and his van had no cake." },
      {
        kind: "clue",
        doc: "message",
        title: "Ben’s phone",
        text: "Ben, 5:05 pm: “I’m so [[hungry]]! I didn’t have lunch today.”",
        word: "hungry",
        options: ["wanting to eat", "wanting to sleep", "feeling cold", "feeling angry"],
        a: 0,
        tr: "aç",
        tells: "Ben wanted food. But does that mean he took the cake?",
        about: 1,
        effect: "points",
      },
      {
        kind: "clue",
        doc: "photo",
        title: "A photo from 5:25",
        text: "Carla is at the door with a big bag. The bag looks very [[heavy]]. A birthday candle is on the floor next to it.",
        word: "heavy",
        options: ["it weighs a lot", "it is very small", "it is very old", "it is very cheap"],
        a: 0,
        tr: "ağır",
        tells: "Something big and heavy is in Carla’s bag. Is it a cake?",
        about: 2,
        effect: "points",
      },
      {
        kind: "final",
        culprit: 2,
        confession:
          "Okay, it was me! I wanted to put 30 candles on the cake as a surprise for Tom. I took it out too early. Sorry!",
      },
    ],
  },
  {
    id: "painting",
    number: 2,
    title: "The Lost Painting",
    level: "A2",
    place: "the Old Town Museum",
    thing: "the painting",
    story: [
      "Last night, a small painting called “Blue Moon” disappeared from the Old Town Museum.",
      "The museum closed at 6 pm. At 9 am the next morning, the wall was empty.",
      "Four people had a key, or were inside that day.",
      "The police need your help.",
    ],
    suspects: [
      {
        name: "Mr Grey",
        role: "night guard",
        says: "I was awake all night. I watched the doors.",
        look: { skin: 0, hair: "short", hairColor: "#9ca3af", shirt: "#1e3a8a", glasses: true },
      },
      {
        name: "Lily",
        role: "cleaner",
        says: "I cleaned the floors until 7 pm, and then I went home by bus.",
        look: { skin: 1, hair: "bun", hairColor: "#3f2a1d", shirt: "#f59e0b" },
      },
      {
        name: "Omar",
        role: "painter of “Blue Moon”",
        says: "Why would I take my own painting? I sold it to the museum.",
        look: { skin: 2, hair: "curly", hairColor: "#1f1a17", shirt: "#7c3aed", beard: true },
      },
      {
        name: "Rosa",
        role: "visitor",
        says: "I visited in the afternoon. I bought a postcard of “Blue Moon”.",
        look: { skin: 1, hair: "long", hairColor: "#b45309", shirt: "#0d9488", glasses: true },
      },
    ],
    steps: [
      {
        kind: "clue",
        doc: "ticket",
        title: "A bus ticket in Lily’s bag",
        text: "City Bus 12. [[Journey]]: Museum Street → Park Road. 7:10 pm.",
        word: "journey",
        options: ["a trip from one place to another", "a ticket for a film", "a kind of street", "a meal at night"],
        a: 0,
        tr: "yolculuk",
        tells: "Lily left the museum at 7:10 pm.",
        about: 1,
        effect: "clears",
      },
      {
        kind: "clue",
        doc: "report",
        title: "Lily’s neighbour",
        text: "Her [[neighbour]] says: “Lily was at home all evening. I could hear her TV through the wall.”",
        word: "neighbour",
        options: ["a person who lives next to you", "a person who works in a shop", "a person in your class", "a person from the police"],
        a: 0,
        tr: "komşu",
        tells: "Lily was at home all night.",
        about: 1,
        effect: "clears",
      },
      { kind: "deduce", clears: 1, why: "Lily left at 7:10, and she was at home all night." },
      {
        kind: "clue",
        doc: "report",
        title: "The hotel desk",
        text: "Rosa is a [[guest]] at the Park Hotel. Her room key opened her door at 6:30 pm and then at 7 am.",
        word: "guest",
        options: ["a person who stays at a hotel or visits a home", "a person who cleans rooms", "a person who sells tickets", "a person who drives a taxi"],
        a: 0,
        tr: "misafir, konuk",
        tells: "Rosa went into her hotel room at 6:30 pm and came out in the morning.",
        about: 3,
        effect: "clears",
      },
      {
        kind: "clue",
        doc: "note",
        title: "The hotel library book",
        text: "Rosa [[borrowed]] this book at 9 pm. Please bring it back to the library by Friday.",
        word: "borrow",
        options: ["to take something and give it back later", "to buy something", "to throw something away", "to make something"],
        a: 0,
        tr: "ödünç almak",
        tells: "At 9 pm Rosa was in the hotel, not at the museum.",
        about: 3,
        effect: "clears",
      },
      { kind: "deduce", clears: 3, why: "Rosa was at her hotel all night: her room key and the library book show it." },
      {
        kind: "clue",
        doc: "note",
        title: "The guard’s notebook",
        text: "2 am. I am very [[tired]]. I closed my eyes for a few minutes.",
        word: "tired",
        options: ["needing to rest or sleep", "very angry", "very rich", "very busy"],
        a: 0,
        tr: "yorgun",
        tells: "The guard was sleepy. Someone could walk in. But who?",
        about: 0,
        effect: "points",
      },
      {
        kind: "clue",
        doc: "photo",
        title: "A photo of Omar’s studio",
        text: "On the table there is an old museum key and an empty frame. It is the [[same]] size as “Blue Moon”.",
        word: "same",
        options: ["not different", "much bigger", "very new", "broken"],
        a: 0,
        tr: "aynı",
        tells: "Omar still had a museum key, and a frame for “Blue Moon”.",
        about: 2,
        effect: "points",
      },
      {
        kind: "final",
        culprit: 2,
        confession:
          "Yes, I took it. I missed my painting. I wanted it back for one night. I’m sorry. I will give it back today.",
      },
    ],
  },
  {
    id: "cup",
    number: 3,
    title: "The Gold Cup",
    level: "A2",
    place: "Riverside Football Club",
    thing: "the cup",
    story: [
      "Riverside Football Club has a gold cup. It sits in a glass box in the club house.",
      "On Sunday at 4 pm, the team won the final in the next town.",
      "At 5 pm, everyone came back to the club to celebrate.",
      "But the glass box was open, and the gold cup was gone!",
    ],
    suspects: [
      {
        name: "Jack",
        role: "team captain",
        says: "I was on the bus with the team.",
        look: { skin: 1, hair: "short", hairColor: "#e5b25d", shirt: "#dc2626" },
      },
      {
        name: "Mia",
        role: "club manager",
        says: "I was in my office, on the phone.",
        look: { skin: 3, hair: "curly", hairColor: "#1f1a17", shirt: "#2563eb", glasses: true },
      },
      {
        name: "Sam",
        role: "gardener",
        says: "I was cutting the grass on the field.",
        look: { skin: 0, hair: "cap", hairColor: "#6b4f2a", shirt: "#65a30d", beard: true },
      },
      {
        name: "Nora",
        role: "fan of the other team",
        says: "I was angry about the game, yes. But I went home.",
        look: { skin: 2, hair: "pony", hairColor: "#111111", shirt: "#f59e0b" },
      },
    ],
    steps: [
      {
        kind: "clue",
        doc: "photo",
        title: "A photo from the team bus, 4:30",
        text: "Jack is in the [[front]] seat of the bus, next to the driver. He is holding a flag.",
        word: "front",
        options: ["the part that is first", "the part at the back", "the top of something", "the inside of something"],
        a: 0,
        tr: "ön",
        tells: "Jack was on the bus at 4:30.",
        about: 0,
        effect: "clears",
      },
      {
        kind: "clue",
        doc: "report",
        title: "The bus driver",
        text: "All the players stayed [[together]] on the bus until 5 pm. Nobody got off before that.",
        word: "together",
        options: ["with each other", "alone", "very fast", "very late"],
        a: 0,
        tr: "birlikte",
        tells: "Jack never left the team.",
        about: 0,
        effect: "clears",
      },
      { kind: "deduce", clears: 0, why: "Jack sat in the front of the bus, and the team stayed together until 5 pm." },
      {
        kind: "clue",
        doc: "photo",
        title: "The train station camera",
        text: "4:05 pm: Nora gets on the train to Hill Town at the [[station]].",
        word: "station",
        options: ["a place where trains stop", "a kind of shop", "a football field", "a big hotel"],
        a: 0,
        tr: "istasyon",
        tells: "Nora left town at 4:05 pm.",
        about: 3,
        effect: "clears",
      },
      {
        kind: "clue",
        doc: "message",
        title: "A message from Nora’s mum",
        text: "Nora was [[already]] at home at 4:40. She was sad about the game, so we made pizza.",
        word: "already",
        options: ["before now, or earlier than you think", "never", "next week", "very slowly"],
        a: 0,
        tr: "zaten, çoktan",
        tells: "Nora was at home in Hill Town at 4:40.",
        about: 3,
        effect: "clears",
      },
      { kind: "deduce", clears: 3, why: "Nora took the 4:05 train, and she was at home at 4:40." },
      {
        kind: "clue",
        doc: "photo",
        title: "A plan of the club house",
        text: "The glass box is very [[near]] Mia’s office door. From her desk, she can see it.",
        word: "near",
        options: ["not far", "very high", "behind a wall", "in another town"],
        a: 0,
        tr: "yakın",
        tells: "Mia was close to the cup all afternoon.",
        about: 1,
        effect: "points",
      },
      {
        kind: "clue",
        doc: "report",
        title: "The police found the garden shed",
        text: "Sam’s garden shed was [[locked]]. Only Sam has the key. Inside, the gold cup is in a towel.",
        word: "locked",
        options: ["closed with a key", "very dirty", "open to everyone", "made of glass"],
        a: 0,
        tr: "kilitli",
        tells: "The cup is in Sam’s shed, and only Sam has the key.",
        about: 2,
        effect: "points",
      },
      {
        kind: "final",
        culprit: 2,
        confession:
          "It was me. I wanted to clean the cup for the party. Then I dropped it, and I was afraid. I’m really sorry.",
      },
    ],
  },
];

export function caseById(id: string | null | undefined) {
  return CASES.find((c) => c.id === id) ?? null;
}

/** The case a room plays, from its title. */
export function caseFromTitle(title: string | null | undefined) {
  if (!title?.startsWith(CASE_PREFIX)) return null;
  const name = title.slice(CASE_PREFIX.length);
  return CASES.find((c) => c.title === name) ?? null;
}

export function caseRoomTitle(c: DetectiveCase) {
  return CASE_PREFIX + c.title;
}

/** The suspects still in the game before step `index`: everyone a deduce step has not cleared. */
export function suspectsLeft(c: DetectiveCase, index: number) {
  const cleared = new Set<number>();
  c.steps.slice(0, index).forEach((s) => {
    if (s.kind === "deduce") cleared.add(s.clears);
  });
  return c.suspects.map((_, i) => i).filter((i) => !cleared.has(i));
}

/** The suspects whose turn of the case is over by step `index` (done with it, cleared). */
export function clearedBy(c: DetectiveCase, index: number) {
  const left = new Set(suspectsLeft(c, index));
  return c.suspects.map((_, i) => i).filter((i) => !left.has(i));
}

/** Who each answer on the phones stands for, at a "who" step: suspect numbers in the order of the options. */
export function stepChoices(c: DetectiveCase, index: number): number[] {
  const s = c.steps[index];
  if (!s || s.kind === "clue") return [];
  return s.kind === "deduce" ? suspectsLeft(c, index) : c.suspects.map((_, i) => i);
}

/** "Clue 3 of 6", counting only the clues. */
export function clueNumber(c: DetectiveCase, index: number) {
  const clues = c.steps.filter((s) => s.kind === "clue").length;
  const n = c.steps.slice(0, index + 1).filter((s) => s.kind === "clue").length;
  return { n, of: clues };
}

/** The clue text in parts: plain text, and the marked word. */
export function clueParts(text: string) {
  return text.split(/(\[\[[^\]]+\]\])/).map((p) => (p.startsWith("[[") ? { word: true, t: p.slice(2, -2) } : { word: false, t: p }));
}

/** 0 … n-1 in an order fixed by `seed`. */
function mixed(n: number, seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const out = Array.from({ length: n }, (_, k) => k);
  for (let k = n - 1; k > 0; k--) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const j = h % (k + 1);
    [out[k], out[j]] = [out[j], out[k]];
  }
  return out;
}

/** The question for the phones at each step, as the server keeps it. */
export function caseQuestions(c: DetectiveCase): (LiveQuestion & { pts: number })[] {
  return c.steps.map((s, i) => {
    if (s.kind === "clue") {
      const shown = clueParts(s.text).find((p) => p.word)?.t ?? s.word;
      // The same order on every board, but the right meaning is not always in the same place.
      const order = mixed(4, `${c.id}:${i}`);
      return { p: `What does “${shown.toLowerCase()}” mean?`, o: order.map((k) => s.options[k]), a: order.indexOf(s.a), pts: CASE_POINTS.clue };
    }
    const who = stepChoices(c, i);
    if (s.kind === "deduce") {
      return { p: `Who could NOT take ${c.thing}?`, o: who.map((n) => c.suspects[n].name), a: who.indexOf(s.clears), pts: CASE_POINTS.deduce };
    }
    return { p: `Who took ${c.thing}?`, o: who.map((n) => c.suspects[n].name), a: who.indexOf(s.culprit), pts: CASE_POINTS.final };
  });
}

/** Every word the case teaches, in order. */
export function caseWords(c: DetectiveCase) {
  return c.steps.filter((s): s is ClueStep => s.kind === "clue").map((s) => ({ word: s.word, meaning: s.options[s.a], tr: s.tr }));
}
