/**
 * Word of the day: one Oxford 3000 word a day in #word-of-the-day, posted by LENTO, the snail. HOPO, the frog, asks the question that goes with it.
 * Shared by the server route (which picks and posts) and the page (which draws the card).
 */

export const WOTD_CHANNEL = "word-of-the-day" as const;
/** The hour, in Turkey time, from which the day's word may be posted. */
export const WOTD_HOUR = 9;

export type WordEmbed = {
  kind: "word";
  word: string;
  pos: string;
  ipa: string;
  cefr: string;
  meaning: string;
  meaning_tr: string;
  example: string;
  example_tr: string;
  collocations: string[];
  forms: string[];
  synonyms: string[];
  day: string;
};

/** The day and hour in Turkey, whatever the server's clock says. */
export function turkeyNow(at = new Date()): { day: string; hour: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { day: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")) };
}

/** One word from the list, chosen at random from those never posted. Null when all have been used. */
export function pickWord<T>(candidates: T[], idOf: (c: T) => string, posted: Set<string>, rand = Math.random): T | null {
  const left = candidates.filter((c) => !posted.has(idOf(c)));
  if (!left.length) return null;
  return left[Math.min(left.length - 1, Math.floor(rand() * left.length))];
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const list = (v: unknown, n: number, max = 60) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "").map((x) => x.trim().slice(0, max)).slice(0, n) : [];

export function wordPost(e: Omit<WordEmbed, "kind">) {
  const embed: WordEmbed = {
    kind: "word",
    word: str(e.word, 60),
    pos: str(e.pos, 30),
    ipa: str(e.ipa, 60),
    cefr: str(e.cefr, 4),
    meaning: str(e.meaning, 300),
    meaning_tr: str(e.meaning_tr, 200),
    example: str(e.example, 300),
    example_tr: str(e.example_tr, 300),
    collocations: list(e.collocations, 4),
    // Only the forms that differ from the word itself are worth showing.
    forms: list(e.forms, 6, 30).filter((f) => f.toLowerCase() !== str(e.word, 60).toLowerCase()),
    synonyms: list(e.synonyms, 3, 30),
    day: str(e.day, 10),
  };
  return {
    channel: WOTD_CHANNEL,
    body: `Word of the day: ${embed.word}${embed.meaning ? `. ${embed.meaning}` : ""}`.slice(0, 4000),
    author_name: "LENTO",
    author_kind: "bot" as const,
    embed,
  };
}

/** Reads a stored card; anything that isn't a word card comes back null. */
export function readWordEmbed(v: unknown): WordEmbed | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (o.kind !== "word") return null;
  const word = str(o.word, 60);
  if (!word) return null;
  return {
    kind: "word",
    word,
    pos: str(o.pos, 30),
    ipa: str(o.ipa, 60),
    cefr: str(o.cefr, 4),
    meaning: str(o.meaning, 300),
    meaning_tr: str(o.meaning_tr, 200),
    example: str(o.example, 300),
    example_tr: str(o.example_tr, 300),
    collocations: list(o.collocations, 4),
    forms: list(o.forms, 6, 30),
    synonyms: list(o.synonyms, 3, 30),
    day: str(o.day, 10),
  };
}

/** The daily question asks for one short, true thing, so anyone from A1 up can answer. */
const PROMPTS = [
  (w: string) => `Write one sentence with “${w}”.`,
  (w: string) => `Tell us something true about you. Use “${w}”.`,
  (w: string) => `Ask the others a question with “${w}”.`,
  (w: string) => `Write about your day in one sentence. Use “${w}”.`,
  (w: string) => `Write a tiny story: two sentences, with “${w}” in one of them.`,
  (w: string) => `Two truths and a lie: write three short sentences, one with “${w}”. Which one is the lie?`,
  (w: string) => `Write a sentence that starts with “I” and has “${w}” in it.`,
];

/** Today's question about the word of the day, as a chat message from HOPO. The same day always gets the same question. */
export function questionPost(e: WordEmbed, channel: string) {
  const n = Math.floor(Date.parse(`${e.day}T00:00:00Z`) / 86_400_000);
  const prompt = PROMPTS[(Number.isFinite(n) ? n : 0) % PROMPTS.length](e.word);
  return {
    channel,
    author_id: null,
    author_name: "HOPO",
    body: `Question of the day: ${prompt}`,
    embed: { kind: "question" as const, day: e.day, word: e.word, pos: e.pos, cefr: e.cefr, meaning: e.meaning, meaning_tr: e.meaning_tr, prompt },
  };
}
