import type { Pack } from "@/lib/content/types";

/** A question as the live game stores it: the English word, Turkish options and the right one. */
export type LiveQuestion = { p: string; o: string[]; a: number };

function shuffle<T>(list: T[], rand: () => number) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Picks `count` words from a pack and gives each the Turkish meaning and three
 * other meanings from the same pack as wrong options.
 */
export function buildLiveQuestions(pack: Pack, count: number, rand: () => number = Math.random): LiveQuestion[] {
  const seen = new Set<string>();
  const words = pack.entries
    .filter((e) => e.senses[0]?.tr && e.lemma.length <= 60 && !seen.has(e.lemma) && seen.add(e.lemma))
    .map((e) => ({ en: e.lemma, tr: e.senses[0].tr.slice(0, 80) }));
  if (words.length < 4) return [];
  return shuffle(words, rand)
    .slice(0, count)
    .map((w) => {
      const wrong = shuffle(
        words.filter((x) => x.tr !== w.tr),
        rand,
      )
        .map((x) => x.tr)
        .filter((tr, i, all) => all.indexOf(tr) === i)
        .slice(0, 3);
      const o = shuffle([w.tr, ...wrong], rand);
      return { p: w.en, o, a: o.indexOf(w.tr) };
    });
}
