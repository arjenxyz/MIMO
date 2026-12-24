/** What ARJENSAN, the guard of The Dock, does when it stops a message in the chat. The checks themselves run in the database. */
export type Reason = "words" | "repeat" | "flood" | "links" | "names" | "advert";
export type Blocked = {
  blocked: Reason;
  /** Stopped messages in the last 24 hours. */
  count: number;
  /** False for moderators, who are never muted, and while automatic mutes are off. */
  warns: boolean;
  /** Set when the writer can't write until then. */
  until: string | null;
};

export const REASON_NAME: Record<Reason, string> = {
  words: "rude words",
  repeat: "same message again",
  flood: "flood",
  links: "too many links",
  names: "too many names",
  advert: "invite link",
};

const WHY: Record<Reason, string> = {
  words: "Rude words are not allowed here.",
  repeat: "You sent this message already.",
  flood: "The same letters or words again and again are spam.",
  links: "Too many links. 3 is the limit.",
  names: "Too many names. 5 is the limit.",
  advert: "Invite links to other groups are not allowed.",
};

/** The answer of `chat_say` when the bot stopped the message; null when it was sent. */
export function readBlocked(data: unknown): Blocked | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  if (typeof d.blocked !== "string" || !(d.blocked in WHY)) return null;
  return { blocked: d.blocked as Reason, count: typeof d.count === "number" ? d.count : 0, warns: d.warns === true, until: typeof d.until === "string" ? d.until : null };
}

/** What ARJENSAN says. It is short and strict, and never rude. */
export function botNote(b: Blocked, now = Date.now()): string {
  const lead = `${WHY[b.blocked]} I stopped your message.`;
  if (b.until) {
    const min = Math.max(1, Math.round((Date.parse(b.until) - now) / 60_000));
    const time = min >= 2160 ? `${Math.round(min / 1440)} days` : min >= 1440 ? "a day" : min >= 60 ? "an hour" : min === 1 ? "1 minute" : `${min} minutes`;
    return `${lead} You can’t write for ${time} now. You can still read.`;
  }
  return b.warns ? `${lead} This is your only warning.` : lead;
}
