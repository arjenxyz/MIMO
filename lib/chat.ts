/**
 * Community chat: #general and #english-practice. Only signed-in members can read or write;
 * the database checks every write (filter, pace, mutes, bans), so this file only shapes data.
 */

export const CHAT_CHANNELS = ["general", "english-practice"] as const;
export type ChatChannel = (typeof CHAT_CHANNELS)[number];
export const isChatChannel = (c: string): c is ChatChannel => (CHAT_CHANNELS as readonly string[]).includes(c);

export const EMOJIS = ["👍", "❤️", "😂", "😮", "🎉", "🙏", "👏", "🤔"] as const;
export const MAX_LENGTH = 2000;

export type ChatMessage = {
  id: number;
  channel: ChatChannel;
  author_id: string;
  author_name: string;
  author_avatar: string | null;
  body: string;
  reply_to: number | null;
  thread_root: number | null;
  pinned: boolean;
  created_at: string;
  edited_at: string | null;
};

export type Reaction = { message_id: number; user_id: string; emoji: string };
export type ReactionCount = { emoji: string; count: number; mine: boolean };

export type ChatNotification = {
  id: number;
  kind: "mention" | "reply" | "ticket";
  actor_name: string;
  created_at: string;
  read_at: string | null;
  message_id: number | null;
  ticket_id: number | null;
  chat_messages: { body: string; channel: ChatChannel; thread_root: number | null } | null;
  support_tickets: { subject: string } | null;
};

export const MESSAGE_COLUMNS = "id,channel,author_id,author_name,author_avatar,body,reply_to,thread_root,pinned,created_at,edited_at";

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

/** What to tell the writer when the server says no. */
export function chatError(message: string | undefined): string {
  const m = message ?? "";
  if (m.includes("kind words")) return "Please use kind words. This message wasn’t sent.";
  if (m.includes("slow down")) return "You’re sending messages too fast. Wait a little and try again.";
  if (m.includes("muted")) return "You can’t write here for a while. You can still read.";
  if (m.includes("length")) return `A message can be 1 to ${MAX_LENGTH} characters.`;
  if (m.includes("sign in")) return "Sign in to write here.";
  if (m.includes("account banned")) return "This account can’t use MIMO.";
  if (m.includes("not yours")) return "You can only change your own messages.";
  return "That didn’t work. Try again.";
}
