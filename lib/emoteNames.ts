/**
 * The moving emoji of The Dock, without their pictures (lib/emotes.ts draws them and loads only when one is on the screen).
 * In a message and as a reaction each one is its code between colons, like :mimo-love:.
 * The server allows the same list as reactions: when you add one, add it to chat_reactions_emoji_check in a new migration.
 */
export type EmoteName = { code: string; /** The English word it teaches. */ name: string };

export const EMOTE_NAMES: EmoteName[] = (
  "mimo-hi hello|mimo-love in love|mimo-laugh laughing|mimo-cry crying|mimo-angry angry|mimo-sleep sleepy|mimo-party party|mimo-cool cool|" +
  "mimo-think thinking|mimo-wow surprised|mimo-read reading|mimo-fire on fire|mimo-yes yes|mimo-no no|mimo-coffee coffee|mimo-dance dancing|" +
  "frog-yum hungry|frog-shy shy|frog-rain rainy day|frog-music music|duck-run in a hurry|duck-snack yummy|snail-fast very fast|snail-peek hiding"
)
  .split("|")
  .map((x) => ({ code: x.slice(0, x.indexOf(" ")), name: x.slice(x.indexOf(" ") + 1) }));

const BY_CODE = new Map(EMOTE_NAMES.map((e) => [e.code, e]));
const CODE = /:((?:mimo|frog|duck|snail)-[a-z]{2,10}):/g;

/** ":mimo-love:" → its entry; anything else → undefined. */
export const emoteIn = (text: string) => (text.startsWith(":") && text.endsWith(":") ? BY_CODE.get(text.slice(1, -1)) : undefined);
/** What a screen reader says: "Mimo: in love". */
export const emoteLabel = (e: EmoteName) => `${e.code[0].toUpperCase()}${e.code.slice(1, e.code.indexOf("-"))}: ${e.name}`;

export type EmotePart = { text: string; emote?: EmoteName };
/** Text split into plain parts and moving emoji. A code we don't know stays text. */
export function emoteParts(text: string): EmotePart[] {
  const out: EmotePart[] = [];
  let last = 0;
  for (const m of text.matchAll(CODE)) {
    const emote = BY_CODE.get(m[1]);
    if (!emote) continue;
    if (m.index! > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: m[0], emote });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

/** The text with readable words in place of codes. */
export const emoteWords = (text: string) => emoteParts(text).map((p) => (p.emote ? `(${emoteLabel(p.emote)})` : p.text)).join("");
/** The text without moving emoji. */
export const withoutEmotes = (text: string) => emoteParts(text).map((p) => (p.emote ? " " : p.text)).join("").trim();

/** How big moving emoji are in a message, in pixels: alone they are big, next to words small. */
export function emoteSize(text: string): 32 | 64 | 96 {
  const parts = emoteParts(text);
  const n = parts.filter((p) => p.emote).length;
  if (!n || parts.some((p) => !p.emote && p.text.trim())) return 32;
  return n <= 3 ? 96 : n <= 8 ? 64 : 32;
}

/** By the English word or the character: "love", "frog", "mimo-l". The best come first. */
export function findEmotes(q: string, max = EMOTE_NAMES.length): EmoteName[] {
  const t = q.trim().toLowerCase().replace(/^:|:$/g, "");
  if (!t) return EMOTE_NAMES.slice(0, max);
  const starts = EMOTE_NAMES.filter((e) => e.name.startsWith(t) || e.code.startsWith(t) || e.code.split("-")[1].startsWith(t));
  return [...starts, ...EMOTE_NAMES.filter((e) => !starts.includes(e) && (e.name.includes(t) || e.code.includes(t)))].slice(0, max);
}

/**
 * In a message box each moving emoji is one letter of its own, so the caret, Backspace and new lines treat it like any letter.
 * These letters never leave the box: drafts and messages have the codes.
 */
const FIRST = 0xe800;
const LETTERS = new RegExp(`[\\u{${FIRST.toString(16)}}-\\u{${(FIRST + EMOTE_NAMES.length - 1).toString(16)}}]`, "gu");
export const toBox = (text: string) => emoteParts(text).map((p) => (p.emote ? String.fromCharCode(FIRST + EMOTE_NAMES.indexOf(p.emote)) : p.text)).join("");
const ofLetter = (c: string) => EMOTE_NAMES[c.charCodeAt(0) - FIRST];
export const fromBox = (text: string) => text.replace(LETTERS, (c) => `:${ofLetter(c).code}:`);
/** The text of a box in parts: plain text, and the letters that are emoji. */
export function boxParts(text: string): EmotePart[] {
  const out: EmotePart[] = [];
  let last = 0;
  for (const m of text.matchAll(LETTERS)) {
    if (m.index! > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: m[0], emote: ofLetter(m[0]) });
    last = m.index! + 1;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

/** Puts an emoji exactly where the caret is, in the text of a box. Only after a link it needs a space, or it becomes part of the link. */
export function putEmoji(text: string, from: number, to: number, e: string): { text: string; caret: number } {
  const before = text.slice(0, from);
  const what = (emoteIn(e) && /https?:\/\/\S*$/.test(before) ? " " : "") + toBox(e);
  return { text: before + what + text.slice(to), caret: from + what.length };
}
