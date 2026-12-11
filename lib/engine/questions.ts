import type { Entry, Sense } from "@/lib/content/types";
import type { Facet } from "./types";

export type Question =
  | { facet: "recognize"; lemma: string; ipa?: string; options: string[]; answer: string }
  | { facet: "recall"; tr: string; en: string; pos: string; hint: string; expected: string }
  | { facet: "context"; before: string; after: string; tr?: string; hint: string; expected: string }
  | { facet: "listen"; say: string; expected: string; letters: number };

function seeded(seed: number) {
  let s = Math.abs(seed) % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function hash(text: string) {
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

/**
 * Turkish options for a recognize question: three others from the pool,
 * same part of speech when possible, never one that shares a word with the answer.
 */
export function pickDistractors(target: Sense, entry: Entry, pool: { entry: Entry; sense: Sense }[], seed: number): string[] {
  const rand = seeded(seed);
  const words = new Set(target.tr.toLocaleLowerCase("tr").split(/[,;\s]+/).filter((w) => w.length > 2));
  const ok = pool.filter(
    (p) =>
      p.sense.id !== target.id &&
      p.entry.id !== entry.id &&
      p.sense.tr !== target.tr &&
      !p.sense.tr.toLocaleLowerCase("tr").split(/[,;\s]+/).some((w) => words.has(w))
  );
  const same = ok.filter((p) => p.entry.pos === entry.pos);
  const ranked = [...same, ...ok.filter((p) => p.entry.pos !== entry.pos)];
  const out: string[] = [];
  const bag = [...ranked];
  while (out.length < 3 && bag.length) {
    const takeFromSame = out.length < Math.min(3, same.length);
    const range = takeFromSame ? Math.min(same.length - out.length, bag.length) : bag.length;
    const i = Math.floor(rand() * Math.max(1, range));
    const [p] = bag.splice(i, 1);
    if (!out.includes(p.sense.tr)) out.push(p.sense.tr);
  }
  return out;
}

export function buildQuestion(
  facet: Facet,
  entry: Entry,
  sense: Sense,
  pool: { entry: Entry; sense: Sense }[],
  attempt: number
): Question {
  const seed = hash(sense.id) + attempt * 7919;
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
    const examples = sense.examples.filter((e) => blankOut(e.en, e.form));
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
