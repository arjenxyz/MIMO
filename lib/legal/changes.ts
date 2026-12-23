import type { Lang, LegalText } from "./types";

/**
 * Changes to the legal texts that are on their way.
 *
 * The promise in the texts: every member gets an email at least 30 days before a change counts.
 * So never edit a live text's meaning in place. Add an entry here with the whole new text:
 * the daily job emails every member (lib/server/legalMail.ts), the page shows what is coming, and
 * the new text takes over by itself on the `effective` day. Fixing a typo needs none of this.
 */
export type LegalPath = "/privacy" | "/terms" | "/rules";
export type LegalChange = {
  /** Never change a key once it is live: each member gets each key only once. */
  key: string;
  /** The day this goes live and the emails start (YYYY-MM-DD). */
  announced: string;
  /** The day the new texts count (YYYY-MM-DD). At least LEAD_DAYS after `announced`. */
  effective: string;
  /** What changes, in short lines. This is the email. */
  points: Record<Lang, string[]>;
  texts: Partial<Record<LegalPath, LegalText>>;
};

/** What the texts promise. */
export const NOTICE_DAYS = 30;
/** Emails go out in daily groups, so the plan needs a few more days than the promise. */
export const LEAD_DAYS = 37;

/** Oldest first. */
export const CHANGES: LegalChange[] = [];

const DAY = 86_400_000;
export const dayStart = (d: string) => Date.parse(`${d}T00:00:00+03:00`);
export const daysLeft = (c: Pick<LegalChange, "effective">, now: number) => (dayStart(c.effective) - now) / DAY;

/** Announced, not yet in force. */
export const upcoming = (now: number, all = CHANGES) => all.filter((c) => dayStart(c.announced) <= now && dayStart(c.effective) > now);

export type Coming = { effective: string; points: Record<Lang, string[]>; text: LegalText };

/** The text that counts today for a page, its own date if it came with a change, and what comes next. */
export function textFor(path: LegalPath, first: LegalText, now: number, all = CHANGES): { text: LegalText; since: string | null; next: Coming | null } {
  let text = first;
  let since: string | null = null;
  for (const c of all) {
    const t = c.texts[path];
    if (t && dayStart(c.effective) <= now) {
      text = t;
      since = c.effective;
    }
  }
  const c = upcoming(now, all).find((x) => x.texts[path]);
  return { text, since, next: c ? { effective: c.effective, points: c.points, text: c.texts[path]! } : null };
}

export const longDate = (d: string, lang: Lang) => new Date(`${d}T12:00:00Z`).toLocaleDateString(lang === "tr" ? "tr-TR" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
