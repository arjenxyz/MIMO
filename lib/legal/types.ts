/**
 * The legal texts: privacy, terms and community rules. They describe what the code really does,
 * so a feature that keeps or sends something new needs a new text first: see changes.ts for how,
 * because members are told by email at least 30 days before a change counts.
 */
export type Lang = "tr" | "en";
/** A paragraph, or a list. Inline: **bold** and [text](address). */
export type Block = string | string[];
export type Section = { id: string; t: string; b: Block[] };
export type LegalDoc = { title: string; intro: string; sections: Section[] };
export type LegalText = Record<Lang, LegalDoc>;

/** The day of the first texts. Later ones carry the day of their own change. */
export const LEGAL_DATE: Record<Lang, string> = { tr: "23 Aralık 2026", en: "23 December 2026" };

/** Who runs MIMO and how to reach them. The only place to change it. */
export const OWNER = {
  name: "Arjen",
  site: "https://arjenofficial.com",
  /** An email for legal requests. Empty until the owner chooses one; then it shows in every text. */
  email: "",
};

export const contact: Record<Lang, string> = {
  tr: `${OWNER.email ? `**${OWNER.email}** adresi, ` : ""}[Geri bildirim formu](/feedback?from=/privacy) ya da [arjenofficial.com](${OWNER.site})`,
  en: `${OWNER.email ? `**${OWNER.email}**, ` : ""}the [Feedback form](/feedback?from=/privacy) or [arjenofficial.com](${OWNER.site})`,
};

export type Piece = { text: string; bold?: true; href?: string };

/** Splits a line into plain, bold and link pieces. Only links inside MIMO and https ones count. */
export function pieces(line: string): Piece[] {
  const out: Piece[] = [];
  let at = 0;
  for (const m of line.matchAll(/\*\*([^*]+)\*\*|\[([^\]]+)\]\(((?:https:\/\/|\/)[^)\s]*)\)/g)) {
    if (m.index > at) out.push({ text: line.slice(at, m.index) });
    out.push(m[1] ? { text: m[1], bold: true } : { text: m[2], href: m[3] });
    at = m.index + m[0].length;
  }
  if (at < line.length) out.push({ text: line.slice(at) });
  return out;
}
