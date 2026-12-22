/** Why a pack or a menu section is locked. Learners see the label. */
export const LOCK_REASONS = ["updating", "error", "soon", "maintenance", "other"] as const;
export type LockReason = (typeof LOCK_REASONS)[number];

export const LOCK_LABEL: Record<LockReason, string> = {
  updating: "Being updated",
  error: "A problem was found",
  soon: "Coming soon",
  maintenance: "Under maintenance",
  other: "Closed for now",
};

/** One line under the label, written for learners. */
export const LOCK_TEXT: Record<LockReason, string> = {
  updating: "We're making this part better. It will be back soon.",
  error: "Something isn't working here. We're fixing it now.",
  soon: "This part isn't open yet. It opens soon.",
  maintenance: "We're working on this part. Please come back a little later.",
  other: "This part is closed for now.",
};

export function lockReason(v: unknown): LockReason {
  return LOCK_REASONS.includes(v as LockReason) ? (v as LockReason) : "other";
}

/** Menu sections a developer can lock. */
export const SECTIONS = [
  { key: "today", label: "Today", href: "/" },
  { key: "packs", label: "Packs", href: "/packs" },
  { key: "practice", label: "Practice", href: "/practice" },
  { key: "progress", label: "Progress", href: "/progress" },
  { key: "search", label: "Dictionary", href: "/search" },
  { key: "taboo", label: "Taboo", href: "/taboo" },
  { key: "place", label: "Pixel wall", href: "/place" },
] as const;
export type SectionKey = (typeof SECTIONS)[number]["key"];

export type SectionLock = { locked: true; reason: LockReason; note: string | null; since: string | null };
export type SectionLocks = Partial<Record<SectionKey, SectionLock>>;

export function parseSectionLocks(value: unknown): SectionLocks {
  const out: SectionLocks = {};
  if (!value || typeof value !== "object") return out;
  for (const s of SECTIONS) {
    const v = (value as Record<string, unknown>)[s.key] as Record<string, unknown> | undefined;
    if (v && v.locked === true) {
      out[s.key] = {
        locked: true,
        reason: lockReason(v.reason),
        note: typeof v.note === "string" && v.note ? v.note : null,
        since: typeof v.since === "string" ? v.since : null,
      };
    }
  }
  return out;
}

/** Which section a path belongs to. Today is only the home page. */
export function sectionOf(path: string): SectionKey | null {
  if (path === "/") return "today";
  if (path.startsWith("/study")) return "today";
  if (path.startsWith("/packs")) return "packs";
  if (path.startsWith("/practice") || path.startsWith("/drill")) return "practice";
  if (path.startsWith("/progress")) return "progress";
  if (path.startsWith("/search") || path.startsWith("/w/")) return "search";
  if (path.startsWith("/taboo")) return "taboo";
  if (path.startsWith("/place")) return "place";
  return null;
}
