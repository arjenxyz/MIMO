import { BADGES, type Badge, type BadgeId } from "@/lib/journey";

/**
 * A badge that was won stays won on this device, also when the pack it came from is taken away.
 * Each account has its own list.
 */
export function keepBadges(badges: Badge[], who: string | null, save: boolean): Badge[] {
  const key = `mimo.badges.${who ?? "guest"}`;
  let had: BadgeId[] = [];
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (Array.isArray(raw)) had = BADGES.filter((id) => raw.includes(id));
  } catch {
    // Blocked storage: the answers alone decide.
  }
  const out = badges.map((b) => (b.won || !had.includes(b.id) ? b : { ...b, won: true, now: b.goal }));
  const won = out.filter((b) => b.won).map((b) => b.id);
  if (save && won.length > had.length)
    try {
      localStorage.setItem(key, JSON.stringify(won));
    } catch {}
  return out;
}
