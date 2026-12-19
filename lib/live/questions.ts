import type { Pack } from "@/lib/content/types";

/** A question as the live game stores it: the English word, Turkish options and the right one. */
export type LiveQuestion = { p: string; o: string[]; a: number };

/** The limits the server also checks. */
export const LIVE_LIMITS = { minCount: 3, maxCount: 30, minSeconds: 5, maxSeconds: 60 } as const;

function shuffle<T>(list: T[], rand: () => number) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

type Word = { en: string; tr: string; from: number };

/**
 * Picks `count` words from one or more packs and gives each its Turkish meaning
 * and three other meanings as wrong options. Wrong options come from the same
 * pack first, so a mixed A1 + B2 game still has fair choices.
 * With several packs the questions are shared out between them.
 */
export function buildLiveQuestions(packs: Pack | Pack[], count: number, rand: () => number = Math.random): LiveQuestion[] {
  const list = Array.isArray(packs) ? packs : [packs];
  const seen = new Set<string>();
  const byPack: Word[][] = list.map((pack, from) =>
    pack.entries
      .filter((e) => e.senses[0]?.tr && e.lemma.length <= 60 && !seen.has(e.lemma.toLowerCase()) && seen.add(e.lemma.toLowerCase()))
      .map((e) => ({ en: e.lemma, tr: e.senses[0].tr.slice(0, 80), from })),
  );
  const all = byPack.flat();
  if (all.length < 4) return [];

  // Take turns between the packs so each one gets its share.
  const queues = byPack.map((w) => shuffle(w, rand)).filter((q) => q.length);
  const picked: Word[] = [];
  for (let i = 0; picked.length < Math.min(count, all.length); i++) {
    const q = queues[i % queues.length];
    const w = q.shift();
    if (w) picked.push(w);
    if (queues.every((x) => !x.length)) break;
  }

  return shuffle(picked, rand).map((w) => {
    const pool = (x: Word[]) =>
      shuffle(
        x.filter((y) => y.tr !== w.tr),
        rand,
      ).map((y) => y.tr);
    const wrong = [...pool(byPack[w.from]), ...pool(all)].filter((tr, i, l) => l.indexOf(tr) === i).slice(0, 3);
    const o = shuffle([w.tr, ...wrong], rand);
    return { p: w.en, o, a: o.indexOf(w.tr) };
  });
}
