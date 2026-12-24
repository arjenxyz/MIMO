/**
 * Community chat: #general and #english-practice. Only signed-in members can read or write;
 * the database checks every write (filter, pace, mutes, bans), so this file only shapes data.
 */

/** A chat channel's id. Channels come from the database, so any short slug can be one. */
import { dockPicture, type DockPicture } from "./dockPictures";
import { emoteParts, type EmoteName } from "./emoteNames";
import { waitText } from "./dock";

export type ChatChannel = string;

export type ChatChannelRow = {
  id: string;
  name: string;
  topic: string;
  position: number;
  archived: boolean;
  read_role: number | null;
  write_role: number | null;
  category_id: number | null;
  /** Slow mode: seconds between two messages of one member. */
  slow: number;
  /** Only the developer (and the bot) can write. */
  read_only: boolean;
};
export type Role = { id: number; name: string; color: string; position: number; can_pin: boolean; can_moderate: boolean };
export type MemberRole = { user_id: string; role_id: number };

/** The role shown next to a name: the one highest in the list (lowest position). */
export function topRole(user: string, roles: Role[], given: MemberRole[]): Role | null {
  const mine = given.filter((g) => g.user_id === user).map((g) => roles.find((r) => r.id === g.role_id)).filter((r): r is Role => Boolean(r));
  return mine.sort((a, b) => a.position - b.position || a.id - b.id)[0] ?? null;
}

/** What a member may do in the chat, from their roles. The database checks it again. */
export function powers(user: string | null, developer: boolean, roles: Role[], given: MemberRole[]) {
  if (developer) return { moderate: true, pin: true };
  const mine = given.filter((g) => g.user_id === user).map((g) => roles.find((r) => r.id === g.role_id));
  const moderate = mine.some((r) => r?.can_moderate);
  return { moderate, pin: moderate || mine.some((r) => r?.can_pin) };
}

export type CommunitySettings = { wotd_on: boolean; wotd_hour: number; question_on: boolean; updates_on: boolean; welcome: string; dm_on: boolean; /** Over the channels, for everyone. */ picture: DockPicture };
export const DEFAULT_SETTINGS: CommunitySettings = { wotd_on: true, wotd_hour: 9, question_on: true, updates_on: true, welcome: "", dm_on: true, picture: "hill" };
export function readSettings(v: unknown): CommunitySettings {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return {
    wotd_on: typeof o.wotd_on === "boolean" ? o.wotd_on : true,
    wotd_hour: typeof o.wotd_hour === "number" && o.wotd_hour >= 0 && o.wotd_hour <= 23 ? Math.floor(o.wotd_hour) : 9,
    question_on: typeof o.question_on === "boolean" ? o.question_on : true,
    updates_on: typeof o.updates_on === "boolean" ? o.updates_on : true,
    welcome: typeof o.welcome === "string" ? o.welcome.slice(0, 500) : "",
    dm_on: typeof o.dm_on === "boolean" ? o.dm_on : true,
    picture: dockPicture(typeof o.picture === "string" ? o.picture : null).id,
  };
}

export const EMOJIS = ["👍", "❤️", "😂", "😮", "🎉", "🙏", "👏", "🤔"] as const;
export const MAX_LENGTH = 2000;

export type ChatMessage = {
  id: number;
  channel: ChatChannel;
  /** Null for the bot, which has no account. */
  author_id: string | null;
  author_name: string;
  author_avatar: string | null;
  body: string;
  reply_to: number | null;
  thread_root: number | null;
  pinned: boolean;
  created_at: string;
  edited_at: string | null;
  /** A card: a correction or the daily question. Read it with readCorrection and readQuestion. */
  embed?: unknown;
};

export type Reaction = { message_id: number; user_id: string; emoji: string };
export type ReactionCount = { emoji: string; count: number; mine: boolean };

export type ChatNotification = {
  id: number;
  kind: "mention" | "reply" | "ticket" | "dm_request" | "dm_accepted" | "dm" | "correction" | "thanks";
  actor_name: string;
  created_at: string;
  read_at: string | null;
  message_id: number | null;
  ticket_id: number | null;
  conversation_id: number | null;
  chat_messages: { body: string; channel: ChatChannel; thread_root: number | null } | null;
  support_tickets: { subject: string } | null;
};

export const MESSAGE_COLUMNS = "id,channel,author_id,author_name,author_avatar,body,reply_to,thread_root,pinned,created_at,edited_at,embed";

/** Reactions grouped per message, in the order of the emoji list. */
export function countReactions(list: Reaction[], me: string | null): Map<number, ReactionCount[]> {
  const by = new Map<number, Map<string, ReactionCount>>();
  for (const r of list) {
    const m = by.get(r.message_id) ?? new Map<string, ReactionCount>();
    const c = m.get(r.emoji) ?? { emoji: r.emoji, count: 0, mine: false };
    c.count += 1;
    if (r.user_id === me) c.mine = true;
    m.set(r.emoji, c);
    by.set(r.message_id, m);
  }
  const order = (e: string) => {
    const i = (EMOJIS as readonly string[]).indexOf(e);
    return i < 0 ? 99 : i;
  };
  const out = new Map<number, ReactionCount[]>();
  for (const [id, m] of by) out.set(id, [...m.values()].sort((a, b) => order(a.emoji) - order(b.emoji)));
  return out;
}

/** The members named with @ in a message, by the names they had when picked. */
export function mentionedIds(body: string, picked: { id: string; name: string }[]): string[] {
  const out: string[] = [];
  for (const p of picked) {
    if (out.includes(p.id)) continue;
    const re = new RegExp(`(^|[^\\p{L}\\p{N}_])@${p.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}_])`, "u");
    if (re.test(body)) out.push(p.id);
  }
  return out.slice(0, 5);
}

/** The @word being typed at the end of the box, if any. */
export function typingMention(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, caret);
  const m = /(^|\s)@([\p{L}\p{N}_]{0,20})$/u.exec(before);
  if (!m) return null;
  return { start: caret - m[2].length - 1, query: m[2] };
}

/** Message text split into plain parts, @mentions and links. */
export function chatParts(text: string): { text: string; kind: "text" | "mention" | "link" }[] {
  const out: { text: string; kind: "text" | "mention" | "link" }[] = [];
  const re = /(https?:\/\/[^\s<>"')]+[^\s<>"').,!?;:])|((?:^|(?<=\s))@[\p{L}\p{N}_]{1,40})/gu;
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index! > last) out.push({ text: text.slice(last, m.index), kind: "text" });
    out.push({ text: m[0], kind: m[1] ? "link" : "mention" });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), kind: "text" });
  return out;
}

export type RichPart =
  | { kind: "text" | "mention" | "link" | "code"; text: string }
  | { kind: "emote"; text: string; emote: EmoteName }
  | { kind: "bold" | "italic" | "strike" | "spoiler"; parts: RichPart[] };

/**
 * Message text with the small set of marks people know from chat apps:
 * **bold**, *italic*, ~~crossed out~~, `code` and ||hidden until tapped||.
 * Links are matched first, so a mark inside an address stays part of it.
 */
const plainParts = (text: string): RichPart[] =>
  chatParts(text).flatMap((p): RichPart[] => (p.kind === "text" ? emoteParts(p.text).map((x) => (x.emote ? { kind: "emote", text: x.text, emote: x.emote } : { kind: "text", text: x.text })) : [p]));
export function richParts(text: string): RichPart[] {
  const out: RichPart[] = [];
  const re =
    /https?:\/\/(?:(?!\*\*|~~|\|\|)[^\s<>"')`])+|`([^`\n]+)`|\*\*(?=\S)([^\n]*?[^\s*])\*\*(?!\*)|~~(?=\S)([^\n]*?\S)~~|\|\|(?=\S)([^|]*[^\s|])\|\||(?<![\p{L}\p{N}*])\*(?=[^\s*])([^*\n]*[^\s*])\*(?![\p{L}\p{N}*])/gu;
  let last = 0;
  for (const m of text.matchAll(re)) {
    const [, code, bold, strike, spoiler, italic] = m;
    const inner = bold ?? strike ?? spoiler ?? italic;
    // A plain link stays in the text; chatParts finds it with its own rules.
    if (code === undefined && inner === undefined) continue;
    if (m.index! > last) out.push(...plainParts(text.slice(last, m.index)));
    if (code !== undefined) out.push({ kind: "code", text: code });
    else out.push({ kind: bold !== undefined ? "bold" : strike !== undefined ? "strike" : spoiler !== undefined ? "spoiler" : "italic", parts: richParts(inner!) });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push(...plainParts(text.slice(last)));
  return out;
}

/** One plain line for previews: marks taken out, and hidden parts stay hidden. */
export function previewText(text: string): string {
  const flat = (parts: RichPart[]): string => parts.map((p) => (p.kind === "spoiler" ? "[hidden]" : "parts" in p ? flat(p.parts) : p.text)).join("");
  return flat(richParts(text));
}

/** Puts a mark around the selected text, or takes it off when it is already there. */
export function wrapSelection(text: string, from: number, to: number, mark: string): { text: string; from: number; to: number } {
  const n = mark.length;
  if (from >= n && text.slice(from - n, from) === mark && text.slice(to, to + n) === mark)
    return { text: text.slice(0, from - n) + text.slice(from, to) + text.slice(to + n), from: from - n, to: to - n };
  return { text: text.slice(0, from) + mark + text.slice(from, to) + mark + text.slice(to), from: from + n, to: to + n };
}

/** New messages per channel: written by someone else, after the time this device last read the channel. */
export function countUnread(rows: { channel: string; author_id: string | null; created_at: string }[], seen: Record<string, string>, me: string, blocked: Set<string>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rows) {
    if (r.author_id === me || (r.author_id && blocked.has(r.author_id))) continue;
    const at = seen[r.channel];
    if (at && r.created_at > at) out[r.channel] = (out[r.channel] ?? 0) + 1;
  }
  return out;
}

export type Correction = { of: number; from: string; note: string; thanked: boolean };
export type Question = { word: string; pos: string; cefr: string; meaning: string; meaning_tr: string; prompt: string };

const obj = (v: unknown, kind: string) => (v && typeof v === "object" && (v as { kind?: unknown }).kind === kind ? (v as Record<string, unknown>) : null);
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** A correction card, or null. The message's own text is the better version; `from` is what was written. */
export function readCorrection(v: unknown): Correction | null {
  const o = obj(v, "correction");
  if (!o || typeof o.of !== "number" || typeof o.from !== "string") return null;
  return { of: o.of, from: o.from.slice(0, MAX_LENGTH), note: text(o.note, 300), thanked: o.thanked === true };
}

/** The bot's daily question, or null. */
export function readQuestion(v: unknown): Question | null {
  const o = obj(v, "question");
  const word = text(o?.word, 60);
  const prompt = text(o?.prompt, 300);
  if (!o || !word || !prompt) return null;
  return { word, prompt, pos: text(o.pos, 30), cefr: text(o.cefr, 4), meaning: text(o.meaning, 300), meaning_tr: text(o.meaning_tr, 200) };
}

/** Two to this many answers, each up to POLL_ANSWER characters. */
export const POLL_MAX = 6;
export const POLL_ANSWER = 80;
export type Poll = { options: string[]; multi: boolean; closes_at: string };
export type PollVote = { message_id: number; user_id: string; choice: number };

/** A poll card, or null. The message's own text is the question. */
export function readPoll(v: unknown): Poll | null {
  const o = obj(v, "poll");
  if (!o || !Array.isArray(o.options) || typeof o.closes_at !== "string" || Number.isNaN(Date.parse(o.closes_at))) return null;
  const options = o.options.filter((x): x is string => typeof x === "string").map((x) => x.slice(0, POLL_ANSWER));
  if (options.length < 2 || options.length !== o.options.length) return null;
  return { options, multi: o.multi === true, closes_at: o.closes_at };
}

export const pollOver = (p: Poll, now = Date.now()) => Date.parse(p.closes_at) <= now;

/** Votes per answer, how many people voted (one person can pick several), and the highest count. */
export function countVotes(votes: PollVote[], options: number): { counts: number[]; people: number; top: number } {
  const counts = Array.from({ length: options }, () => 0);
  for (const v of votes) if (v.choice >= 0 && v.choice < options) counts[v.choice]++;
  return { counts, people: new Set(votes.map((v) => v.user_id)).size, top: Math.max(0, ...counts) };
}

/** "3 hours left", in easy words. */
export function timeLeft(until: string, now = Date.now()): string {
  const min = Math.ceil((Date.parse(until) - now) / 60_000);
  if (min <= 0) return "over";
  const [n, unit] = min < 60 ? [min, "minute"] : min < 48 * 60 ? [Math.round(min / 60), "hour"] : [Math.round(min / 1440), "day"];
  return `${n} ${unit}${n === 1 ? "" : "s"} left`;
}

export type DiffPart = { text: string; kind: "same" | "gone" | "added" };

/** What changed between two sentences, word by word. */
export function wordDiff(from: string, to: string): DiffPart[] {
  const a = from.split(/\s+/).filter(Boolean);
  const b = to.split(/\s+/).filter(Boolean);
  // Longest common run of words, from the end back.
  const len = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) len[i][j] = a[i] === b[j] ? len[i + 1][j + 1] + 1 : Math.max(len[i + 1][j], len[i][j + 1]);
  const out: DiffPart[] = [];
  const put = (word: string, kind: DiffPart["kind"]) => {
    const last = out.at(-1);
    if (last?.kind === kind) last.text += ` ${word}`;
    else out.push({ text: word, kind });
  };
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      put(a[i++], "same");
      j++;
    } else if (i < a.length && (j >= b.length || len[i + 1][j] >= len[i][j + 1])) put(a[i++], "gone");
    else put(b[j++], "added");
  }
  return out;
}

/** Text split so each English word can be tapped. */
export function wordTokens(s: string): { text: string; word: boolean }[] {
  return (s.match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)*|[^\p{L}\p{N}]+/gu) ?? []).map((t) => ({ text: t, word: /^[a-z]+(?:['’][a-z]+)*$/i.test(t) && (t.length > 1 || /^[ai]$/i.test(t)) }));
}

const SHORT: Record<string, string> = { "can't": "can", "won't": "will", "shan't": "shall", "let's": "let" };
/** What to look up for a word as written: itself first, then without its short ending (don't → do, Ayla's → ayla). */
export function lookupKeys(raw: string): string[] {
  const w = raw.trim().toLowerCase().replace(/’/g, "'");
  if (!w) return [];
  const base = SHORT[w] ?? w.replace(/(n't|'(s|re|ll|ve|d|m))$/, "");
  return [...new Set([w, base])].filter(Boolean);
}

/** "Ayla is typing…", for up to three names. */
export function typingLine(names: string[]): string {
  if (!names.length) return "";
  if (names.length === 1) return `${names[0]} is typing…`;
  if (names.length > 3) return "Several people are typing…";
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)} are typing…`;
}

/** Is @all in this text? */
export const hasAll = (s: string) => /(^|[^\p{L}\p{N}_])@all(?![\p{L}\p{N}_])/iu.test(s);
/** Is there a sentence to correct, and not only names, links and pictures? */
export const hasWords = (s: string) => /\p{L}{2}/u.test(s.replace(/https?:\/\/\S+|:[a-z0-9-]+:|@[\p{L}\p{N}_]+/giu, " "));

/** What to tell the writer when the server says no. */
export function chatError(message: string | undefined): string {
  const m = message ?? "";
  if (m.includes("kind words")) return "Please use kind words. This message wasn’t sent.";
  if (m.includes("spam")) return "JUSTO stopped this: it looks like spam.";
  if (m.includes("all not allowed")) return "Only the developer and moderators can use @all.";
  if (m.includes("all too soon")) return "You can use @all once every 10 minutes in a channel.";
  const slow = m.match(/slow mode (\d+)/);
  if (slow) return `Slow mode is on here. You can write again in ${waitText(Number(slow[1]))}.`;
  if (m.includes("channel exists")) return "There is a channel with this name already.";
  if (m.includes("too many channels")) return "That’s enough for now. Delete one first.";
  if (m.includes("keep channel")) return "MIMO needs this channel. You can archive it.";
  if (m.includes("no channel")) return "It isn’t there any more.";
  if (m.includes("category name")) return "A name can be 1 to 30 letters.";
  if (m.includes("slow down")) return "You’re sending messages too fast. Wait a little and try again.";
  if (m.includes("muted")) return "You can’t write here for a while. You can still read.";
  if (m.includes("length")) return `A message can be 1 to ${MAX_LENGTH} characters.`;
  if (m.includes("sign in")) return "Sign in to write here.";
  if (m.includes("account banned")) return "This account can’t use MIMO.";
  if (m.includes("not yours")) return "You can only change your own messages.";
  if (m.includes("dm off")) return "Direct messages are turned off right now.";
  if (m.includes("not available")) return "You can’t send messages to this person.";
  if (m.includes("not accepted")) return "They haven’t accepted your request yet.";
  if (m.includes("same text")) return "Change something in the sentence first.";
  if (m.includes("no correction")) return "You can’t correct this message.";
  if (m.includes("poll over")) return "This poll is over.";
  if (m.includes("poll options")) return "A poll needs 2 to 6 different answers.";
  if (m.includes("too many emoji")) return "This message has enough different emoji already.";
  if (m.includes("no message")) return "That message was deleted.";
  if (m.includes("bad channel")) return "You can’t write in this channel.";
  if (m.includes("reserved")) return "That channel name is already used by MIMO.";
  return "That didn’t work. Try again.";
}
