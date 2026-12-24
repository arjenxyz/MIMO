/** What JUSTO, who keeps the rules of The Dock, does when it stops a message in the chat. The checks themselves run in the database. */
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
  words: "Please use kind words.",
  repeat: "You sent this message already.",
  flood: "Please don’t repeat the same letters or words so many times.",
  links: "That’s too many links. Use 3 or fewer.",
  names: "You named too many people. Use 5 names or fewer.",
  advert: "Invite links to other groups aren’t allowed here.",
};

/** The answer of `chat_say` when the bot stopped the message; null when it was sent. */
export function readBlocked(data: unknown): Blocked | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  if (typeof d.blocked !== "string" || !(d.blocked in WHY)) return null;
  return { blocked: d.blocked as Reason, count: typeof d.count === "number" ? d.count : 0, warns: d.warns === true, until: typeof d.until === "string" ? d.until : null };
}

/** What JUSTO says: why, then what happens. The first time is always a warning. */
export function botNote(b: Blocked, now = Date.now()): string {
  const lead = `${WHY[b.blocked]} I didn’t send it.`;
  if (b.until) {
    const min = Math.max(1, Math.round((Date.parse(b.until) - now) / 60_000));
    const time = min >= 2160 ? `${Math.round(min / 1440)} days` : min >= 1440 ? "a day" : min >= 60 ? "an hour" : min === 1 ? "1 minute" : `${min} minutes`;
    return `${lead} You can’t write for ${time} now. The rule is the same for everyone.`;
  }
  return b.warns ? `${lead} This is a warning. Next time you can’t write for 10 minutes.` : lead;
}
