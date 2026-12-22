import type { Look } from "./cases";
import type { LiveQuestion } from "./questions";

/**
 * Detective mystery: a logic puzzle that makes itself. Every game picks four people, four rooms
 * of a two-floor house and four things from a seed, hides one answer, and writes English clues
 * from sentence patterns until exactly one answer fits. Nobody writes a story by hand.
 *
 * The same seed gives the same mystery on the board and on every phone, so the room title
 * ("Mystery: 48213 · B1 · 3 teams") is all the phones need to know.
 */

export type MLevel = "A1" | "A2" | "B1" | "B2";
export const M_LEVELS: MLevel[] = ["A1", "A2", "B1", "B2"];

export type MPerson = { name: string; look: Look; glasses: boolean; hat: boolean };
/** floor 1 is upstairs; side 0 is left. */
export type MRoom = { word: string; tr: string; floor: 0 | 1; side: 0 | 1 };
export type MWord = { word: string; tr: string };
export type Sol = { room: number[]; thing: number[] };

export type ClueKind =
  | "plPos" | "plNeg" | "ptPos" | "ptNeg" | "tlPos" | "tlNeg" | "floorP" | "floorT" | "orPL"
  | "attrT" | "attrR" | "above" | "sameFloor" | "neither" | "nextT";

export type Clue = { kind: ClueKind; text: string; test: (s: Sol) => boolean; team: number };

export type MFact =
  | { type: "room"; person: number }
  | { type: "owner"; thing: number }
  | { type: "thief" }
  | { type: "thiefThing" };

export type MQuestion = LiveQuestion & {
  pts: number;
  kind: "vocab" | "reading" | "logic" | "final";
  /** Reading: the clue the question is about. */
  clue?: number;
  /** Logic and final: what the answer tells the class. */
  fact?: MFact;
  word?: MWord;
  /** Teams talk before this question. */
  talk?: boolean;
};

export type Mystery = {
  seed: number;
  level: MLevel;
  teams: number;
  treasure: MWord;
  people: MPerson[];
  rooms: MRoom[];
  things: MWord[];
  crimeRoom: number;
  solution: Sol;
  thief: number;
  clues: Clue[];
  questions: MQuestion[];
};

export const M_PREFIX = "Mystery: ";
export const M_SECONDS = 60;
export const M_POINTS = { vocab: 500, reading: 1000, logic: 1000, final: 2000, finalThing: 1500 } as const;
export const TEAMS = [
  { name: "Red", cls: "bg-bad text-white", soft: "bg-bad/15", ring: "border-bad" },
  { name: "Blue", cls: "bg-co text-white", soft: "bg-co/15", ring: "border-co" },
  { name: "Green", cls: "bg-ok text-white", soft: "bg-ok/15", ring: "border-ok" },
  { name: "Yellow", cls: "bg-hl text-ink", soft: "bg-hl/40", ring: "border-ink" },
] as const;

/* ───────────────────────── words ───────────────────────── */

const NAMES = ["Ada", "Mert", "Elif", "Can", "Zeynep", "Emre", "Lina", "Omar", "Sara", "Leo", "Nora", "Deniz", "Kerem", "Mia", "Ali", "Rosa"];
const ROOMS: MWord[] = [
  { word: "kitchen", tr: "mutfak" },
  { word: "bathroom", tr: "banyo" },
  { word: "bedroom", tr: "yatak odası" },
  { word: "library", tr: "kütüphane" },
  { word: "office", tr: "ofis, çalışma odası" },
  { word: "living room", tr: "oturma odası" },
  { word: "dining room", tr: "yemek odası" },
  { word: "hall", tr: "hol, giriş" },
];
const THINGS: MWord[] = [
  { word: "umbrella", tr: "şemsiye" },
  { word: "key", tr: "anahtar" },
  { word: "bag", tr: "çanta" },
  { word: "camera", tr: "fotoğraf makinesi" },
  { word: "book", tr: "kitap" },
  { word: "cup", tr: "fincan" },
  { word: "map", tr: "harita" },
  { word: "ticket", tr: "bilet" },
  { word: "letter", tr: "mektup" },
  { word: "bottle", tr: "şişe" },
  { word: "newspaper", tr: "gazete" },
  { word: "guitar", tr: "gitar" },
  { word: "box", tr: "kutu" },
  { word: "coat", tr: "palto, mont" },
];
const TREASURES: MWord[] = [
  { word: "gold watch", tr: "altın saat" },
  { word: "painting", tr: "tablo" },
  { word: "necklace", tr: "kolye" },
  { word: "money", tr: "para" },
  { word: "old coin", tr: "eski bozuk para" },
];
const SKINS: Look["skin"][] = [0, 1, 2, 3];
const HAIRS: Look["hair"][] = ["short", "long", "curly", "bun", "bald", "pony"];
const HAIR_COLORS = ["#1f1a17", "#6b4f2a", "#c8792b", "#e5b25d", "#9ca3af", "#3f2a1d"];
const SHIRTS = ["#3b82f6", "#e11d48", "#16a34a", "#f59e0b", "#7c3aed", "#0d9488", "#dc2626", "#f5f5f4"];

/* ───────────────────────── chance ───────────────────────── */

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle<T>(list: T[], rand: () => number) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/* ───────────────────────── the solver ───────────────────────── */

const PERMS: number[][] = (() => {
  const out: number[][] = [];
  const go = (rest: number[], acc: number[]) => {
    if (!rest.length) out.push(acc);
    rest.forEach((x, i) => go([...rest.slice(0, i), ...rest.slice(i + 1)], [...acc, x]));
  };
  go([0, 1, 2, 3], []);
  return out;
})();
/** Every way the four people can be in the four rooms with the four things: 576. */
export const ALL: Sol[] = PERMS.flatMap((room) => PERMS.map((thing) => ({ room, thing })));

export function solutions(clues: { test: (s: Sol) => boolean }[], from: Sol[] = ALL) {
  return from.filter((s) => clues.every((c) => c.test(s)));
}

function holds(fact: MFact, s: Sol, m: Pick<Mystery, "crimeRoom" | "solution" | "thief">) {
  switch (fact.type) {
    case "room":
      return s.room[fact.person] === m.solution.room[fact.person];
    case "owner":
      return s.thing.indexOf(fact.thing) === m.solution.thing.indexOf(fact.thing);
    case "thief":
      return s.room.indexOf(m.crimeRoom) === m.thief;
    case "thiefThing":
      return s.thing[s.room.indexOf(m.crimeRoom)] === m.solution.thing[m.thief];
  }
}

/** The clues you can't do without to be sure of `fact`: the proof the board shows. */
export function proofOf(m: Mystery, fact: MFact) {
  return m.clues
    .map((c, i) => i)
    .filter((i) => solutions(m.clues.filter((_, k) => k !== i)).some((s) => !holds(fact, s, m)));
}

/* ───────────────────────── clue patterns ───────────────────────── */

/** How much each level likes each kind of clue: plain facts at A1, floors and "or" at A2, looks and places at B1, "neither" and "next to" at B2. */
const KINDS: Record<MLevel, Partial<Record<ClueKind, number>>> = {
  A1: { plNeg: 3, ptNeg: 3, ptPos: 1, plPos: 0.6 },
  A2: { floorP: 3, floorT: 3, orPL: 3, tlPos: 2, tlNeg: 2, plNeg: 1, ptNeg: 1, ptPos: 0.4 },
  B1: { attrT: 3, attrR: 3, above: 3, sameFloor: 3, floorT: 2, orPL: 2, tlNeg: 2, plNeg: 0.8, ptNeg: 0.8 },
  B2: { neither: 3, nextT: 3, above: 3, attrT: 3, attrR: 2, sameFloor: 2, tlNeg: 2, orPL: 1, floorT: 1, ptNeg: 0.5 },
};

function candidates(m: Omit<Mystery, "clues" | "questions">): Omit<Clue, "team">[] {
  const { people, rooms, things, solution: S } = m;
  const P = (i: number) => people[i].name;
  const R = (i: number) => `the ${rooms[i].word}`;
  const T = (i: number) => `the ${things[i].word}`;
  const owner = (s: Sol, t: number) => s.thing.indexOf(t);
  const out: Omit<Clue, "team">[] = [];
  const ok = (c: Omit<Clue, "team">) => c.test(S) && out.push(c);
  const up = (r: number) => rooms[r].floor === 1;
  for (let p = 0; p < 4; p++) {
    for (let l = 0; l < 4; l++) {
      ok({ kind: "plPos", text: `${P(p)} was in ${R(l)}.`, test: (s) => s.room[p] === l });
      ok({ kind: "plNeg", text: `${P(p)} was not in ${R(l)}.`, test: (s) => s.room[p] !== l });
      for (let l2 = l + 1; l2 < 4; l2++)
        ok({ kind: "orPL", text: `${P(p)} was in ${R(l)} or in ${R(l2)}.`, test: (s) => s.room[p] === l || s.room[p] === l2 });
      if (!up(l))
        ok({ kind: "above", text: `${P(p)} was in the room right above ${R(l)}.`, test: (s) => up(s.room[p]) && rooms[s.room[p]].side === rooms[l].side });
    }
    for (let t = 0; t < 4; t++) {
      ok({ kind: "ptPos", text: `${P(p)} had ${T(t)}.`, test: (s) => s.thing[p] === t });
      ok({ kind: "ptNeg", text: `${P(p)} did not have ${T(t)}.`, test: (s) => s.thing[p] !== t });
    }
    const f = up(S.room[p]) ? 1 : 0;
    ok({ kind: "floorP", text: `${P(p)} was ${f ? "upstairs" : "downstairs"}.`, test: (s) => (up(s.room[p]) ? 1 : 0) === f });
    for (let q = p + 1; q < 4; q++) {
      const same = rooms[S.room[p]].floor === rooms[S.room[q]].floor;
      ok({
        kind: "sameFloor",
        text: same ? `${P(p)} and ${P(q)} were on the same floor.` : `${P(p)} and ${P(q)} were on different floors.`,
        test: (s) => (rooms[s.room[p]].floor === rooms[s.room[q]].floor) === same,
      });
      for (let t = 0; t < 4; t++)
        ok({ kind: "neither", text: `Neither ${P(p)} nor ${P(q)} had ${T(t)}.`, test: (s) => s.thing[p] !== t && s.thing[q] !== t });
    }
  }
  for (let t = 0; t < 4; t++) {
    for (let l = 0; l < 4; l++) {
      ok({ kind: "tlPos", text: `The person with ${T(t)} was in ${R(l)}.`, test: (s) => s.room[owner(s, t)] === l });
      ok({ kind: "tlNeg", text: `The person with ${T(t)} was not in ${R(l)}.`, test: (s) => s.room[owner(s, t)] !== l });
      ok({
        kind: "nextT",
        text: `The person with ${T(t)} was in the room next to ${R(l)}.`,
        test: (s) => {
          const r = rooms[s.room[owner(s, t)]];
          return r.floor === rooms[l].floor && r.side !== rooms[l].side;
        },
      });
    }
    const f = up(S.room[owner(S, t)]) ? 1 : 0;
    ok({ kind: "floorT", text: `The person with ${T(t)} was ${f ? "upstairs" : "downstairs"}.`, test: (s) => (up(s.room[owner(s, t)]) ? 1 : 0) === f });
    const g = people[owner(S, t)].glasses;
    ok({ kind: "attrT", text: `The person with ${T(t)} ${g ? "wears glasses" : "does not wear glasses"}.`, test: (s) => people[owner(s, t)].glasses === g });
  }
  for (let l = 0; l < 4; l++) {
    const h = people[S.room.indexOf(l)].hat;
    ok({ kind: "attrR", text: `The person in ${R(l)} ${h ? "wears a hat" : "does not wear a hat"}.`, test: (s) => people[s.room.indexOf(l)].hat === h });
  }
  return out;
}

/* ───────────────────────── making a mystery ───────────────────────── */

export function makeMystery(seed: number, level: MLevel, teams: number): Mystery {
  const rand = mulberry(seed * 7919 + M_LEVELS.indexOf(level));
  const names = shuffle(NAMES, rand).slice(0, 4);
  const glasses = shuffle([true, true, false, false], rand);
  const hats = shuffle([true, true, false, false], rand);
  const people: MPerson[] = names.map((name, i) => ({
    name,
    glasses: glasses[i],
    hat: hats[i],
    look: {
      skin: SKINS[Math.floor(rand() * 4)],
      hair: hats[i] ? "cap" : HAIRS[Math.floor(rand() * HAIRS.length)],
      hairColor: HAIR_COLORS[Math.floor(rand() * HAIR_COLORS.length)],
      shirt: SHIRTS[(i * 2 + Math.floor(rand() * 2)) % SHIRTS.length],
      glasses: glasses[i],
      beard: rand() < 0.25,
    },
  }));
  const rooms: MRoom[] = shuffle(ROOMS, rand)
    .slice(0, 4)
    .map((r, i) => ({ ...r, floor: i < 2 ? 1 : 0, side: (i % 2) as 0 | 1 }));
  const things = shuffle(THINGS, rand).slice(0, 4);
  const treasure = TREASURES[Math.floor(rand() * TREASURES.length)];
  const solution: Sol = { room: shuffle([0, 1, 2, 3], rand), thing: shuffle([0, 1, 2, 3], rand) };
  const crimeRoom = Math.floor(rand() * 4);
  const thief = solution.room.indexOf(crimeRoom);
  const base = { seed, level, teams, treasure, people, rooms, things, crimeRoom, solution, thief };

  // Clues of this level's kinds, picked by how much the level likes them (less for a kind already used),
  // each one ruling something out, until one answer is left.
  const weight = KINDS[level];
  const pool = candidates(base).filter((c) => (weight[c.kind] ?? 0) > 0 && c.kind !== "plPos");
  let chosen: Omit<Clue, "team">[] = [];
  let left = ALL;
  while (left.length > 1) {
    const useful = pool.filter((c) => !chosen.includes(c) && solutions([c], left).length < left.length);
    if (!useful.length) break;
    const w = useful.map((c) => (weight[c.kind] ?? 0) * 0.45 ** chosen.filter((x) => x.kind === c.kind).length);
    let r = rand() * w.reduce((x, y) => x + y, 0);
    let k = 0;
    while (k < useful.length - 1 && (r -= w[k]) > 0) k++;
    chosen.push(useful[k]);
    left = solutions([useful[k]], left);
  }
  if (left.length > 1) {
    // Easy facts close the last gaps.
    for (const c of shuffle(candidates(base).filter((x) => x.kind === "plPos" || x.kind === "ptPos"), rand)) {
      const next = solutions([c], left);
      if (next.length < left.length) {
        chosen.push(c);
        left = next;
      }
      if (left.length === 1) break;
    }
  }
  // Nothing extra: drop every clue the answer doesn't need.
  for (const c of shuffle(chosen, rand)) {
    const without = chosen.filter((x) => x !== c);
    if (solutions(without).length === 1) chosen = without;
  }
  // Every team gets at least two clues; the extra ones are true but not needed.
  const want = Math.max(6, teams * 2);
  for (const c of shuffle(pool, rand)) {
    if (chosen.length >= want) break;
    if (!chosen.includes(c) && c.kind !== "ptPos" && solutions([c]).length < ALL.length) chosen.push(c);
  }
  const clues: Clue[] = shuffle(chosen, rand).map((c, i) => ({ ...c, team: i % teams }));
  const m: Mystery = { ...base, clues, questions: [] };
  m.questions = makeQuestions(m, rand);
  return m;
}

/* ───────────────────────── questions ───────────────────────── */

function withOptions(right: string, wrong: string[], rand: () => number) {
  const o = shuffle([right, ...[...new Set(wrong.filter((w) => w !== right))].slice(0, 3)], rand);
  return { o, a: o.indexOf(right) };
}

/** The same meaning in other words, for reading questions. Null when the clue has no good pair. */
export function paraphrase(m: Mystery, i: number, rand: () => number): { right: string; wrong: string[] } | null {
  const c = m.clues[i];
  const words = c.text.replace(/\.$/, "");
  const name = m.people.find((p) => words.startsWith(p.name))?.name;
  const room = (w: string) => m.rooms.find((r) => words.includes(`the ${r.word}`) && r.word === w);
  const roomsIn = m.rooms.filter((r) => words.includes(`the ${r.word}`));
  const thing = m.things.find((t) => words.includes(`the ${t.word}`));
  const other = m.rooms.filter((r) => !roomsIn.includes(r));
  switch (c.kind) {
    case "floorP": {
      const up = words.endsWith("upstairs");
      const down = m.rooms.filter((r) => r.floor === (up ? 0 : 1));
      return {
        right: `${name} was not ${up ? "downstairs" : "upstairs"}.`,
        wrong: [`${name} was not ${up ? "upstairs" : "downstairs"}.`, `${name} was in the ${down[0].word}.`, `Nobody was ${up ? "upstairs" : "downstairs"}.`],
      };
    }
    case "tlPos": {
      const r = roomsIn[0];
      return {
        right: `Someone in the ${r.word} had the ${thing!.word}.`,
        wrong: [`Nobody in the ${r.word} had the ${thing!.word}.`, `The ${thing!.word} was not in the ${r.word}.`, `The person in the ${other[0].word} had the ${thing!.word}.`],
      };
    }
    case "orPL": {
      const [r1, r2] = roomsIn;
      const [r3, r4] = other;
      return {
        right: `${name} was not in the ${r3.word} or the ${r4.word}.`,
        wrong: [`${name} was in the ${r3.word}.`, `${name} was in the ${r4.word}.`, `${name} was in the ${r1.word} and the ${r2.word}.`],
      };
    }
    case "attrT": {
      const yes = words.endsWith("wears glasses");
      return yes
        ? {
            right: `Someone with glasses had the ${thing!.word}.`,
            wrong: [`Nobody with glasses had the ${thing!.word}.`, `The person with the ${thing!.word} has no glasses.`, `Everyone with glasses had the ${thing!.word}.`],
          }
        : {
            right: `The person with the ${thing!.word} has no glasses.`,
            wrong: [`Someone with glasses had the ${thing!.word}.`, `Everyone with glasses had the ${thing!.word}.`, `Only people with glasses had the ${thing!.word}.`],
          };
    }
    case "plNeg": {
      const r = roomsIn[0];
      return {
        right: `${name} was in some other room, not the ${r.word}.`,
        wrong: [`${name} was in the ${r.word}.`, `Only ${name} was in the ${r.word}.`, `Nobody was in the ${r.word}.`],
      };
    }
    case "sameFloor": {
      const [a, b] = m.people.filter((p) => words.includes(p.name)).map((p) => p.name);
      return words.includes("same floor")
        ? {
            right: `${a} and ${b} were both upstairs, or both downstairs.`,
            wrong: [`${a} was upstairs and ${b} was downstairs.`, `${a} and ${b} were in the same room.`, `${a} and ${b} were not in the house.`],
          }
        : {
            right: `One of ${a} and ${b} was upstairs, and one was downstairs.`,
            wrong: [`${a} and ${b} were both upstairs.`, `${a} and ${b} were in the same room.`, `${a} and ${b} were both downstairs.`],
          };
    }
    default:
      void room;
      void rand;
      return null;
  }
}

function makeQuestions(m: Mystery, rand: () => number): MQuestion[] {
  const qs: MQuestion[] = [];
  const names = m.people.map((p) => p.name);
  const roomNames = m.rooms.map((r) => `the ${r.word}`);
  const thingNames = m.things.map((t) => `the ${t.word}`);

  // 1. A word from the house.
  const word = rand() < 0.5 ? m.rooms[Math.floor(rand() * 4)] : m.things[Math.floor(rand() * 4)];
  const pool = [...ROOMS, ...THINGS].filter((w) => w.word !== word.word).map((w) => w.tr);
  const v = withOptions(word.tr, shuffle(pool, rand), rand);
  qs.push({ kind: "vocab", p: `What is “${word.word}” in Turkish?`, ...v, pts: M_POINTS.vocab, word });

  // 2. Reading: the same meaning in other words.
  // Two clues of different kinds, if there are.
  const readable = shuffle(
    m.clues.map((_, i) => i).filter((i) => paraphrase(m, i, rand)),
    rand,
  ).filter((i, k, all) => k === 0 || m.clues[i].kind !== m.clues[all[0]].kind || all.every((j) => m.clues[j].kind === m.clues[all[0]].kind));
  const reading = (i: number): MQuestion => {
    const p = paraphrase(m, i, rand)!;
    return { kind: "reading", p: `Which sentence means the same as clue ${i + 1}?`, ...withOptions(p.right, p.wrong, rand), pts: M_POINTS.reading, clue: i };
  };
  if (readable[0] !== undefined) qs.push(reading(readable[0]));

  // 3. Where was someone (not the thief)?
  const others = shuffle([0, 1, 2, 3].filter((p) => p !== m.thief), rand);
  const pw = others[0];
  qs.push({
    kind: "logic",
    p: `Where was ${names[pw]}?`,
    o: roomNames,
    a: m.solution.room[pw],
    pts: M_POINTS.logic,
    fact: { type: "room", person: pw },
    talk: true,
  });

  // 4. Who had one of the things (not the thief's)?
  const t = shuffle([0, 1, 2, 3].filter((x) => x !== m.solution.thing[m.thief]), rand)[0];
  qs.push({ kind: "logic", p: `Who had ${thingNames[t]}?`, o: names, a: m.solution.thing.indexOf(t), pts: M_POINTS.logic, fact: { type: "owner", thing: t } });

  // 5. Another reading question, or another logic one.
  if (readable[1] !== undefined) qs.push(reading(readable[1]));
  else {
    const pw2 = others[1];
    qs.push({ kind: "logic", p: `Where was ${names[pw2]}?`, o: roomNames, a: m.solution.room[pw2], pts: M_POINTS.logic, fact: { type: "room", person: pw2 } });
  }

  // 6–7. The accusation.
  qs.push({ kind: "final", p: `Who took the ${m.treasure.word}?`, o: names, a: m.thief, pts: M_POINTS.final, fact: { type: "thief" }, talk: true });
  qs.push({
    kind: "final",
    p: "What did the thief have in their hands?",
    o: thingNames,
    a: m.solution.thing[m.thief],
    pts: M_POINTS.finalThing,
    fact: { type: "thiefThing" },
  });
  return qs;
}

/* ───────────────────────── rooms and teams ───────────────────────── */

export function mysteryTitle(seed: number, level: MLevel, teams: number) {
  return `${M_PREFIX}${seed} · ${level} · ${teams} ${teams === 1 ? "team" : "teams"}`;
}

const cache = new Map<string, Mystery>();
export function mysteryFromTitle(title: string | null | undefined): Mystery | null {
  const m = title?.match(/^Mystery: (\d{1,6}) · (A1|A2|B1|B2) · ([1-4]) teams?$/);
  if (!m) return null;
  let got = cache.get(title!);
  if (!got) {
    got = makeMystery(Number(m[1]), m[2] as MLevel, Number(m[3]));
    cache.set(title!, got);
  }
  return got;
}

export function newSeed() {
  return 10000 + Math.floor(Math.random() * 89999);
}

/** A player's team, the same on every screen. */
export function teamOf(playerId: string, teams: number) {
  let h = 2166136261;
  for (const ch of playerId) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h % teams;
}

/** What the class has found out by step `upto` (the facts of the answers shown so far). */
export function knownFacts(m: Mystery, upto: number) {
  const room = new Map<number, number>();
  const owner = new Map<number, number>();
  let thief = false;
  m.questions.slice(0, upto).forEach((q) => {
    const f = q.fact;
    if (!f) return;
    if (f.type === "room") room.set(f.person, m.solution.room[f.person]);
    if (f.type === "owner") owner.set(f.thing, m.solution.thing.indexOf(f.thing));
    if (f.type === "thief") {
      thief = true;
      room.set(m.thief, m.crimeRoom);
    }
    if (f.type === "thiefThing") owner.set(m.solution.thing[m.thief], m.thief);
  });
  return { room, owner, thief };
}

/** The story at the start, from a few set sentences. */
export function mysteryStory(m: Mystery) {
  return [
    `Last night, someone took the ${m.treasure.word} from a big old house.`,
    `At 9 pm, four people were in the house. Each person was in a different room, with one thing in their hands.`,
    `The ${m.treasure.word} was in the ${m.rooms[m.crimeRoom].word}. The thief was in that room.`,
    `Read the clues, talk with the other teams and find the thief.`,
  ];
}

export function mysteryQuestions(m: Mystery): (LiveQuestion & { pts: number })[] {
  return m.questions.map(({ p, o, a, pts }) => ({ p, o, a, pts }));
}

/** The words a mystery uses, for the list at the end. */
export function mysteryWords(m: Mystery) {
  return [m.treasure, ...m.rooms, ...m.things].map((w) => ({ word: w.word, meaning: "", tr: w.tr }));
}
