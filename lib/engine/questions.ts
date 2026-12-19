import type { Entry, Sense } from "@/lib/content/types";
import type { Facet } from "./types";

export type Question =
  | {
      facet: "recognize";
      lemma: string;
      ipa?: string;
      options: string[];
      answer: string;
      /** A common phrase with the word left out; the choices are English words. */
      phrase?: { before: string; after: string };
    }
  | { facet: "recall"; tr: string; en: string; pos: string; hint: string; expected: string }
  | { facet: "context"; before: string; after: string; tr?: string; hint: string; expected: string }
  | { facet: "listen"; say: string; expected: string; letters: number };

function seeded(seed: number) {
  let s = Math.abs(seed) % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function hashText(text: string) {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return h;
}

/** "evidence" -> "e _ _ _ _ _ _ _" */
export function letterHint(word: string) {
  return word
    .split("")
    .map((c, i) => (i === 0 || c === " " || c === "-" ? c : "_"))
    .join(" ");
}

/** Finds the example's form as a whole word and cuts the sentence around it. */
export function blankOut(sentence: string, form: string): { before: string; after: string } | null {
  const esc = form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = new RegExp(`(^|[^A-Za-z])(${esc})(?=[^A-Za-z]|$)`, "i").exec(sentence);
  if (!m) return null;
  const start = m.index + m[1].length;
  return { before: sentence.slice(0, start), after: sentence.slice(start + m[2].length) };
}

const LEVELS = ["a1", "a2", "b1", "b2", "c1", "c2"];

/** How alike two Oxford levels are: the same level scores most, a neighbour a little. */
function levelScore(a?: string, b?: string) {
  const i = LEVELS.indexOf((a ?? "").toLowerCase());
  const j = LEVELS.indexOf((b ?? "").toLowerCase());
  if (i < 0 || j < 0) return 0;
  return i === j ? 1.5 : Math.abs(i - j) === 1 ? 0.5 : 0;
}

/**
 * Turkish options for a recognize question: three others from the pool that look like the answer
 * (same part of speech, same level, a meaning of about the same length), never one that shares a word with it.
 */
export function pickDistractors(target: Sense, entry: Entry, pool: { entry: Entry; sense: Sense }[], seed: number): string[] {
  const rand = seeded(seed);
  const words = new Set(target.tr.toLocaleLowerCase("tr").split(/[,;\s]+/).filter((w) => w.length > 2));
  const commas = target.tr.split(",").length;
  const ranked = pool
    .filter(
      (p) =>
        p.sense.id !== target.id &&
        p.entry.id !== entry.id &&
        p.sense.tr !== target.tr &&
        !p.sense.tr.toLocaleLowerCase("tr").split(/[,;\s]+/).some((w) => words.has(w))
    )
    .map((p) => ({
      tr: p.sense.tr,
      score:
        (p.entry.pos === entry.pos ? 4 : 0) +
        levelScore(p.entry.cefr, entry.cefr) +
        (p.sense.tr.split(",").length === commas ? 1 : 0) -
        Math.min(3, Math.abs(p.sense.tr.length - target.tr.length) / 6) +
        rand() * 2.5,
    }))
    .sort((x, y) => y.score - x.score);
  const out: string[] = [];
  for (const p of ranked) {
    if (!out.includes(p.tr)) out.push(p.tr);
    if (out.length === 3) break;
  }
  return out;
}

/**
 * English options for a Turkish prompt: other headwords that look like the answer.
 * The same first letter matters most, because packs go in alphabetical order and
 * a lone word with the pack's letter would give the answer away. Then the part of
 * speech, the level and the length. Never a word that shares a meaning with the answer.
 */
export function pickEnglishOptions(target: { entry: Entry; sense: Sense }, pool: { entry: Entry; sense: Sense }[], rand: () => number): string[] {
  const lemma = target.entry.lemma.toLowerCase();
  const own = new Set(target.sense.tr.toLocaleLowerCase("tr").split(/[,;\s()]+/).filter((w) => w.length > 2));
  const near = new Set([lemma, ...target.sense.synonyms, ...target.sense.forms, ...target.sense.accepted, ...target.entry.family].map((w) => w.toLowerCase()));
  const seen = new Set<string>();
  const ranked = pool
    .filter((p) => p.entry.id !== target.entry.id && !near.has(p.entry.lemma.toLowerCase()))
    .filter((p) => !p.sense.tr.toLocaleLowerCase("tr").split(/[,;\s()]+/).some((w) => w.length > 2 && own.has(w)))
    .map((p) => {
      const l = p.entry.lemma.toLowerCase();
      return {
        lemma: p.entry.lemma,
        score:
          (l[0] === lemma[0] ? 5 : 0) +
          (l.slice(0, 2) === lemma.slice(0, 2) ? 1 : 0) +
          (p.entry.pos === target.entry.pos ? 3 : 0) +
          levelScore(p.entry.cefr, target.entry.cefr) +
          (l.includes(" ") === lemma.includes(" ") ? 1 : 0) -
          Math.min(3, Math.abs(l.length - lemma.length) * 0.5) +
          rand() * 2.5,
      };
    })
    .sort((x, y) => y.score - x.score);
  const out: string[] = [];
  for (const p of ranked) {
    const l = p.lemma.toLowerCase();
    if (seen.has(l)) continue;
    seen.add(l);
    out.push(p.lemma);
    if (out.length === 3) break;
  }
  return out;
}

/** A common phrase of the sense that holds the headword as a whole word, cut around it. */
export function phraseGap(entry: Entry, sense: Sense): { before: string; after: string } | null {
  for (const c of sense.collocations) {
    const cut = blankOut(c, entry.lemma);
    if (cut && (cut.before.trim() || cut.after.trim())) return cut;
  }
  return null;
}

export function buildQuestion(
  facet: Facet,
  entry: Entry,
  sense: Sense,
  pool: { entry: Entry; sense: Sense }[],
  attempt: number,
  /** For a review: ask the word inside one of its common phrases instead of its meaning. */
  usePhrase = false
): Question {
  const seed = hashText(sense.id) + attempt * 7919;
  const gap = facet === "recognize" && usePhrase ? phraseGap(entry, sense) : null;
  if (gap) {
    const rand = seeded(seed + 3);
    const options = [entry.lemma, ...pickEnglishOptions({ entry, sense }, pool, rand)];
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    if (options.length >= 3) return { facet: "recognize", lemma: entry.lemma, ipa: entry.ipa, options, answer: entry.lemma, phrase: gap };
  }
  if (facet === "recognize") {
    const rand = seeded(seed + 1);
    const options = [sense.tr, ...pickDistractors(sense, entry, pool, seed)];
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    return { facet, lemma: entry.lemma, ipa: entry.ipa, options, answer: sense.tr };
  }
  if (facet === "recall") {
    return { facet, tr: sense.tr, en: sense.en, pos: entry.pos, hint: letterHint(entry.lemma), expected: entry.lemma };
  }
  if (facet === "context") {
    // The lesson card shows only the first example, so a later sentence is new to the learner.
    const usable = sense.examples.filter((e) => blankOut(e.en, e.form));
    const unseen = sense.examples.slice(1).filter((e) => blankOut(e.en, e.form));
    const examples = unseen.length ? unseen : usable;
    if (examples.length) {
      const ex = examples[Math.abs(attempt) % examples.length];
      const cut = blankOut(ex.en, ex.form)!;
      return { facet, ...cut, tr: ex.tr, hint: letterHint(ex.form.toLowerCase()), expected: ex.form.toLowerCase() };
    }
    // No usable example: fall back to recall so the learner is never stuck.
    return { facet: "recall", tr: sense.tr, en: sense.en, pos: entry.pos, hint: letterHint(entry.lemma), expected: entry.lemma } as Question;
  }
  return { facet: "listen", say: entry.lemma, expected: entry.lemma, letters: entry.lemma.length };
}
