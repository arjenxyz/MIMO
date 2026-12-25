import { spell } from "@/lib/content/spell";
import type { Entry, Pack } from "@/lib/content/types";

/** A question as the live game stores it: the English word, Turkish options and the right one. */
export type LiveQuestion = { p: string; o: string[]; a: number };

/** The limits the server also checks. */
export const LIVE_LIMITS = { minCount: 3, maxCount: 30, minSeconds: 5, maxSeconds: 60 } as const;

export type LiveLevel = "normal" | "hard";

export type BuildOptions = {
  /** hard: wrong options of the same word type that look or mean alike. */
  level?: LiveLevel;
  /** More words to take wrong options from (for example the other parts of the same level). */
  extra?: Pack[];
  /** Words this board asked lately, oldest first. They come last. */
  recent?: string[];
  rand?: () => number;
};

function shuffle<T>(list: T[], rand: () => number) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

type Word = {
  en: string;
  key: string;
  tr: string;
  pos: string;
  cefr: string;
  from: number;
  /** Comma parts of the Turkish meaning. */
  items: string[];
  /** Word stems of the Turkish meaning. */
  trStems: Set<string>;
  /** Word stems of the English definition. */
  defStems: Set<string>;
  near: Set<string>;
};

const STOP = new Set(
  "a an the of to in on at for with by from or and as is are be been being that this which who what when where how it its something someone somebody some any one ones very more most used use way kind type person people thing things about into than not can".split(
    " ",
  ),
);

const trSplit = (s: string) =>
  s
    .toLocaleLowerCase("tr")
    .split(/[,;\s()/]+/)
    .filter((w) => w.length > 2);
const stems = (words: string[], n: number) => new Set(words.map((w) => w.slice(0, n)));

function toWord(e: Entry, from: number): Word {
  const s = e.senses[0];
  const tr = s.tr.slice(0, 80);
  const def = (s.en ?? "")
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length > 2 && !STOP.has(w));
  return {
    en: spell(e.lemma, tr),
    key: e.lemma.toLowerCase(),
    tr,
    pos: e.pos ?? "",
    cefr: (e.cefr ?? "").toLowerCase(),
    from,
    items: tr
      .toLocaleLowerCase("tr")
      .split(/[,;]/)
      .map((x) => x.trim())
      .filter(Boolean),
    trStems: stems(trSplit(tr), 4),
    defStems: stems(def, 5),
    near: new Set([...(s.synonyms ?? []), ...(s.forms ?? []), ...(s.accepted ?? []), ...(e.family ?? [])].map((w) => w.toLowerCase())),
  };
}

function readPacks(packs: Pack[], seen: Set<string>, start: number) {
  return packs.map((pack, i) =>
    pack.entries
      .filter((e) => e.senses[0]?.tr && e.lemma.length <= 60 && !seen.has(e.lemma.toLowerCase()) && seen.add(e.lemma.toLowerCase()))
      .map((e) => toWord(e, start + i)),
  );
}

/** How alike two spellings are, 0 to 1. */
export function spellAlike(a: string, b: string) {
  if (a === b) return 1;
  const m = a.length;
  const n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return 1 - prev[n] / Math.max(m, n);
}

function overlap(a: Set<string>, b: Set<string>) {
  let n = 0;
  for (const x of a) if (b.has(x)) n++;
  return n;
}

/** True when the two meanings could both be right, so one can't be a wrong option for the other. */
function tooClose(w: Word, c: Word) {
  if (c.tr === w.tr || w.near.has(c.key) || c.near.has(w.key)) return true;
  return c.items.some((x) => w.items.some((y) => x === y || (x.length > 3 && y.includes(x)) || (y.length > 3 && x.includes(y))));
}

const LEVELS = ["a1", "a2", "b1", "b2", "c1", "c2"];

/** Wrong options that make a student think: same word type, alike in spelling or in meaning. */
function hardWrong(w: Word, pool: Word[], rand: () => number): string[] {
  const scored = pool
    .filter((c) => c.key !== w.key && !tooClose(w, c))
    .map((c) => {
      const spell = spellAlike(w.key, c.key);
      const prefix = w.key.slice(0, 3) === c.key.slice(0, 3) ? 1 : 0;
      const look = Math.max(0, spell - 0.25) * 8 + prefix * 1.5;
      const sense = overlap(w.defStems, c.defStems) * 2 + Math.min(2, overlap(w.trStems, c.trStems)) * 1.5;
      const lv = Math.abs(LEVELS.indexOf(w.cefr) - LEVELS.indexOf(c.cefr));
      const base =
        (c.pos === w.pos ? 5 : 0) +
        (w.cefr && c.cefr ? (lv === 0 ? 1 : lv === 1 ? 0.5 : 0) : 0) -
        Math.min(2, Math.abs(c.tr.length - w.tr.length) / 10) +
        rand() * 1.2;
      return { c, look, sense, score: base + look + sense };
    })
    .sort((x, y) => y.score - x.score);
  const out: string[] = [];
  const add = (c?: Word) => {
    if (c && !out.includes(c.tr) && out.length < 3) out.push(c.tr);
  };
  const samePos = scored.filter((s) => s.c.pos === w.pos);
  // One that looks alike, one that means alike, then the best of the rest.
  add([...samePos].sort((x, y) => y.look - x.look)[0]?.c);
  add([...samePos].sort((x, y) => y.sense - x.sense).find((s) => !out.includes(s.c.tr))?.c);
  for (const s of scored) add(s.c);
  return out;
}

/**
 * Picks `count` words from one or more packs and gives each its Turkish meaning
 * and three wrong options. A word is never asked twice in one game, and the
 * questions are shared out between the packs. Words in `recent` come last.
 */
export function buildLiveQuestions(packs: Pack | Pack[], count: number, opts: BuildOptions = {}): LiveQuestion[] {
  const rand = opts.rand ?? Math.random;
  const list = Array.isArray(packs) ? packs : [packs];
  const seen = new Set<string>();
  const byPack = readPacks(list, seen, 0);
  const asked = byPack.flat();
  if (asked.length < 4) return [];
  const pool = [...asked, ...readPacks(opts.extra ?? [], seen, list.length).flat()];

  const age = new Map((opts.recent ?? []).map((k, i) => [k.toLowerCase(), i]));
  const order = (words: Word[]) => {
    const fresh = shuffle(
      words.filter((w) => !age.has(w.key)),
      rand,
    );
    const old = words.filter((w) => age.has(w.key)).sort((a, b) => age.get(a.key)! - age.get(b.key)!);
    return [...fresh, ...old];
  };

  // Take turns between the packs so each one gets its share.
  const queues = byPack.map(order).filter((q) => q.length);
  const picked: Word[] = [];
  for (let i = 0; picked.length < Math.min(count, asked.length); i++) {
    const w = queues[i % queues.length].shift();
    if (w) picked.push(w);
    if (queues.every((x) => !x.length)) break;
  }

  return shuffle(picked, rand).map((w) => {
    let wrong: string[];
    if (opts.level === "hard") {
      wrong = hardWrong(w, pool, rand);
    } else {
      const from = (x: Word[]) =>
        shuffle(
          x.filter((y) => y.tr !== w.tr),
          rand,
        ).map((y) => y.tr);
      wrong = [...from(byPack[w.from]), ...from(asked)];
    }
    wrong = [...wrong, ...shuffle(asked, rand).map((y) => y.tr)].filter((tr, i, l) => tr !== w.tr && l.indexOf(tr) === i).slice(0, 3);
    const o = shuffle([w.tr, ...wrong], rand);
    return { p: w.en, o, a: o.indexOf(w.tr) };
  });
}

const RECENT_KEY = "mimo.live.recent";

/** Words this device asked in its last games, oldest first. */
export function recentLiveWords(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function rememberLiveWords(words: string[]) {
  try {
    const keys = words.map((w) => w.toLowerCase());
    const next = [...recentLiveWords().filter((w) => !keys.includes(w)), ...keys].slice(-600);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Private mode: nothing to remember.
  }
}
