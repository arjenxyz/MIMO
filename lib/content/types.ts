/** Shape of a dictionary entry, shared by the database and packs. */

export type Quality = "human" | "ai_verified" | "user" | "sample";

export type Example = {
  en: string;
  tr?: string;
  /** The exact form of the word used in `en`, for context questions. */
  form: string;
};

export type Sense = {
  id: string;
  position: number;
  tr: string;
  en: string;
  collocations: string[];
  synonyms: string[];
  /** Other accepted spellings of the headword, e.g. analyse / analyze. */
  accepted: string[];
  /** Inflected forms of the headword: derived, derives, deriving. */
  forms: string[];
  hintTr?: string;
  /** False when the Turkish overlaps another sense of the same word. */
  hasRecall: boolean;
  examples: Example[];
};

export type Entry = {
  id: string;
  lemma: string;
  pos: string;
  ipa?: string;
  cefr?: string;
  family: string[];
  confusables: { lemma: string; tr: string }[];
  quality: Quality;
  senses: Sense[];
};

export type PackKind = "official" | "user";

export type PackVisibility = "private" | "link" | "public";

export type PackMeta = {
  id: string;
  name: string;
  description: string;
  color: string;
  kind: PackKind;
  author?: string;
  version: number;
  /** Senses in the pack. */
  count: number;
  /** Words on an official list, live or not yet written. */
  words?: number;
  /** Taken off the list of packs to add; learners who have it keep it. */
  hidden?: boolean;
  /** Closed for now by the developer: not added, not studied. */
  locked?: boolean;
  lockReason?: string | null;
  lockNote?: string | null;
  shareCode?: string | null;
  /** private: only the owner; link: anyone with the code; public: listed in the library. */
  visibility?: PackVisibility;
  /** How many devices added it (library only). */
  installs?: number;
  /** True for packs this learner made (editable). Imported packs are read-only. */
  mine?: boolean;
  updatedAt: string;
};

export type Pack = PackMeta & {
  /** Ordered sense ids; units are groups of 20 by default. */
  senseIds: string[];
  entries: Entry[];
};

/** Part-of-speech names as learners see them. */
export const POS_LABEL: Record<string, string> = {
  noun: "noun",
  verb: "verb",
  adjective: "adjective",
  adverb: "adverb",
  preposition: "preposition",
  conjunction: "conjunction",
  phrase: "phrase",
  pronoun: "pronoun",
  number: "number",
  determiner: "determiner",
  exclamation: "exclamation",
  "modal verb": "modal verb",
  article: "article",
};

export function senseIndex(entries: Entry[]) {
  const map = new Map<string, { entry: Entry; sense: Sense }>();
  for (const entry of entries) for (const sense of entry.senses) map.set(sense.id, { entry, sense });
  return map;
}
