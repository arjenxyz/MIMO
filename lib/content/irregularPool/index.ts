import a1a from "./a1a";
import a1b from "./a1b";
import a1c from "./a1c";
import a2 from "./a2";
import b1b2 from "./b1b2";
import type { VerbExample, VerbForm } from "../irregularTeaching";

export type VerbLevel = "A1" | "A2" | "B1" | "B2";
export const VERB_LEVELS: VerbLevel[] = ["A1", "A2", "B1", "B2"];

/**
 * The irregular verbs MIMO teaches, by the lowest CEFR level the Oxford 3000 gives the word.
 * Archaic or C-level verbs (abide, smite, strew…) are left out on purpose.
 */
const LEVEL_LIST: Record<VerbLevel, string> = {
  A1: "be become begin break bring build buy choose come cost cut do draw drink drive eat fall feel find fly forget get give go grow have hear keep know learn leave let lie light lose make mean meet pay put read ride run say see sell send show sing sit sleep speak spell spend stand swim take teach tell think understand wake wear win write",
  A2: "beat blow burn catch deal dream feed fight fit hide hit hold hurt lead lend ring rise shake shut smell steal throw",
  B1: "upset bend bite freeze hang lay prove quit set shine shoot sink spread stick",
  B2: "arise bet broadcast cast dig forgive lean rid seek slide split strike swear sweep tear",
};

export const VERB_LEVEL: Record<string, VerbLevel> = Object.fromEntries(
  VERB_LEVELS.flatMap((level) => LEVEL_LIST[level].split(" ").map((base) => [base, level]))
);

const FORMS: Record<string, VerbForm> = { "1": "v1", "2": "v2", "3": "v3" };

type Raw = { form: VerbForm; sentence: string; translation: string };

function parse(text: string) {
  const out = new Map<string, Raw[]>();
  let current: Raw[] | null = null;
  for (const line of text.split("\n")) {
    const row = line.trim();
    if (!row) continue;
    if (row.startsWith("@")) {
      current = [];
      out.set(row.slice(1), current);
      continue;
    }
    const match = row.match(/^([123]) (.+?) = (.+)$/);
    if (!match || !current) throw new Error(`Bad example line: ${row}`);
    current.push({ form: FORMS[match[1]], sentence: match[2], translation: match[3] });
  }
  return out;
}

const RAW = new Map([a1a, a1b, a1c, a2, b1b2].flatMap((text) => [...parse(text)]));

const escape = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The first whole word in the sentence that is one of the accepted forms, as written there. */
export function findTarget(sentence: string, accepted: string[]) {
  let best: { index: number; word: string } | null = null;
  for (const form of accepted) {
    const found = new RegExp(`(^|[^A-Za-z'])(${escape(form)})(?![A-Za-z])`, "i").exec(sentence);
    if (!found) continue;
    const index = found.index + found[1].length;
    if (!best || index < best.index) best = { index, word: found[2] };
  }
  return best?.word ?? null;
}

/** Every example sentence for one verb, with its target word found for the given forms. */
export function poolFor(base: string, past: string[], participle: string[]): VerbExample[] {
  const rows = RAW.get(base) ?? [];
  return rows.flatMap((row) => {
    const accepted = row.form === "v1" ? [base] : row.form === "v2" ? past : participle;
    const target = findTarget(row.sentence, accepted);
    return target ? [{ form: row.form, sentence: row.sentence, target, translation: row.translation }] : [];
  });
}

export const POOL_VERBS = [...RAW.keys()];
