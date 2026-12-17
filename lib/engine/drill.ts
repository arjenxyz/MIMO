// Quick review ("Hızlı tekrar"): multiple-choice drills over words the learner
// picks, with no teaching step. Answers here do not touch the spaced-repetition
// schedule; the drill is extra practice on top of it.

import type { Entry, Sense } from "@/lib/content/types";
import { pickDistractors } from "./questions";

export type DrillDir = "en-tr" | "tr-en";
export type DrillDirMode = DrillDir | "mix";
export type DrillCard = { senseId: string; dir: DrillDir };
export type DrillInfo = { entry: Entry; sense: Sense };
export type DrillQuestion = { prompt: string; ipa?: string; ask: string; options: string[]; answer: string; dir: DrillDir };

/** Wrong answers come back after this many other questions. */
export const DRILL_RETRY_GAP = 3;

function shuffle<T>(xs: T[], rand: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** One card per sense, in random order, with a direction each. */
export function buildDrill(senseIds: string[], mode: DrillDirMode, count: number, rand: () => number = Math.random): DrillCard[] {
  const picked = shuffle([...new Set(senseIds)], rand).slice(0, Math.max(0, count));
  return picked.map((senseId, i) => ({
    senseId,
    dir: mode === "mix" ? (i % 2 === 0 ? "en-tr" : "tr-en") : mode,
  }));
}

function words(tr: string) {
  return tr.toLocaleLowerCase("tr").split(/[,;\s()]+/).filter((w) => w.length > 2);
}

/** English options for a Turkish prompt: other headwords, same part of speech first. */
export function pickEnglish(target: DrillInfo, pool: DrillInfo[], rand: () => number): string[] {
  const own = new Set(words(target.sense.tr));
  const seen = new Set([target.entry.lemma.toLowerCase()]);
  const ok = shuffle(
    pool.filter((p) => p.entry.id !== target.entry.id && !words(p.sense.tr).some((w) => own.has(w))),
    rand
  );
  const ranked = [...ok.filter((p) => p.entry.pos === target.entry.pos), ...ok.filter((p) => p.entry.pos !== target.entry.pos)];
  const out: string[] = [];
  for (const p of ranked) {
    const l = p.entry.lemma.toLowerCase();
    if (seen.has(l)) continue;
    seen.add(l);
    out.push(p.entry.lemma);
    if (out.length === 3) break;
  }
  return out;
}

export function drillQuestion(card: DrillCard, info: DrillInfo, pool: DrillInfo[], rand: () => number = Math.random): DrillQuestion {
  if (card.dir === "en-tr") {
    const options = shuffle([info.sense.tr, ...pickDistractors(info.sense, info.entry, pool, Math.floor(rand() * 1e9))], rand);
    return { dir: card.dir, prompt: info.entry.lemma, ipa: info.entry.ipa, ask: "Which is the Turkish meaning?", options, answer: info.sense.tr };
  }
  const options = shuffle([info.entry.lemma, ...pickEnglish(info, pool, rand)], rand);
  return { dir: card.dir, prompt: info.sense.tr, ask: "Which is the English word?", options, answer: info.entry.lemma };
}

export type DrillState = {
  queue: DrillCard[];
  index: number;
  /** Cards (sense + direction) missed at least once this round. */
  missed: string[];
  answered: number;
  firstTry: number;
};

export const drillKey = (c: DrillCard) => `${c.senseId}::${c.dir}`;

export function startDrill(cards: DrillCard[]): DrillState {
  return { queue: cards, index: 0, missed: [], answered: 0, firstTry: 0 };
}

/** Records an answer. A wrong card comes back a few questions later, until it is answered right. */
export function answerDrill(state: DrillState, correct: boolean): DrillState {
  const card = state.queue[state.index];
  if (!card) return state;
  const key = drillKey(card);
  const wasMissed = state.missed.includes(key);
  const queue = [...state.queue];
  if (!correct) queue.splice(Math.min(queue.length, state.index + 1 + DRILL_RETRY_GAP), 0, card);
  return {
    queue,
    index: state.index,
    missed: correct || wasMissed ? state.missed : [...state.missed, key],
    answered: state.answered + 1,
    firstTry: state.firstTry + (correct && !wasMissed ? 1 : 0),
  };
}

export const nextDrill = (state: DrillState): DrillState => ({ ...state, index: state.index + 1 });
