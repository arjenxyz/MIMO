import { useEffect, useState } from "react";
import type { Pack } from "@/lib/content/types";
import type { CardKey, CardState } from "@/lib/engine/types";

export const LEVELS = [
  { id: "a1", name: "A1", label: "Beginner" },
  { id: "a2", name: "A2", label: "Elementary" },
  { id: "b1", name: "B1", label: "Intermediate" },
  { id: "b2", name: "B2", label: "Upper intermediate" },
] as const;
export type LevelId = (typeof LEVELS)[number]["id"];

/** ox3000-b1-4 → level b1, part 4. Other packs return null. */
export function oxford(id: string): { level: LevelId; part: number } | null {
  const m = /^ox3000-(a1|a2|b1|b2)-(\d+)$/.exec(id);
  return m ? { level: m[1] as LevelId, part: Number(m[2]) } : null;
}

export function packTitle(p: Pack) {
  const ox = oxford(p.id);
  return ox ? `${ox.level.toUpperCase()} · Part ${ox.part}` : p.name;
}

/** "active", "level:b1" or "pack:<id>". */
export type Source = string;

export function sourcePacks(src: Source, packs: Pack[], activeIds: string[]): Pack[] {
  if (src.startsWith("pack:")) return packs.filter((p) => p.id === src.slice(5));
  if (src.startsWith("level:")) return packs.filter((p) => oxford(p.id)?.level === src.slice(6));
  return packs.filter((p) => activeIds.includes(p.id));
}

export function seenSenses(cards: Map<CardKey, CardState>): Set<string> {
  return new Set([...cards.values()].map((c) => c.senseId));
}

/** Sense ids of the chosen packs, in pack order, with no repeats. */
export function sourceSenses(packs: Pack[], onlySeen: Set<string> | null): string[] {
  const out = new Set<string>();
  for (const p of packs) {
    const live = new Set(p.entries.flatMap((e) => e.senses.map((s) => s.id)));
    for (const id of p.senseIds) if (live.has(id) && (!onlySeen || onlySeen.has(id))) out.add(id);
  }
  return [...out];
}

export function sourceLabel(src: Source, packs: Pack[]): string {
  if (src.startsWith("pack:")) {
    const p = packs.find((x) => x.id === src.slice(5));
    return p ? packTitle(p) : "Pack";
  }
  if (src.startsWith("level:")) {
    const l = LEVELS.find((x) => x.id === src.slice(6));
    return l ? `${l.name} packs` : "Level";
  }
  return "My packs";
}

/**
 * The weakest seen words first: most lapses, then lowest stability, then the
 * longest since last review. Returns up to twice `count`, so the shuffle in
 * buildDrill still mixes the round a little.
 */
export function weakestFirst(ids: string[], cards: Map<CardKey, CardState>, count: number): string[] {
  const score = new Map<string, { lapses: number; stability: number; last: number }>();
  for (const c of cards.values()) {
    const s = score.get(c.senseId) ?? { lapses: 0, stability: Infinity, last: Infinity };
    s.lapses = Math.max(s.lapses, c.lapses + (c.leech ? 5 : 0));
    s.stability = Math.min(s.stability, c.card.stability ?? 0);
    const t = c.card.last_review ? new Date(c.card.last_review).getTime() : 0;
    s.last = Math.min(s.last, t);
    score.set(c.senseId, s);
  }
  const none = { lapses: 0, stability: Infinity, last: Infinity };
  const ranked = [...ids].sort((a, b) => {
    const x = score.get(a) ?? none;
    const y = score.get(b) ?? none;
    return y.lapses - x.lapses || x.stability - y.stability || x.last - y.last;
  });
  return count > 0 ? ranked.slice(0, count * 2) : ranked;
}

/** Words per fast-review round: the choices on the round's end screen, and the default. */
export const ROUND_SIZES = [20, 30, 50] as const;
export const ROUND = 30;
const SIZE_KEY = "mimo.drill.size";

/** The round length chosen on this device. */
export function storedRoundSize(): number {
  try {
    const n = Number(window.localStorage.getItem(SIZE_KEY));
    return (ROUND_SIZES as readonly number[]).includes(n) ? n : ROUND;
  } catch {
    return ROUND;
  }
}

export function saveRoundSize(n: number) {
  try {
    window.localStorage.setItem(SIZE_KEY, String(n));
  } catch {
    // Private mode: the choice lasts for this page only.
  }
}

/** The saved round length, read after mount so server and client render the same text first. */
export function useRoundSize(): number {
  const [n, setN] = useState(ROUND);
  useEffect(() => setN(storedRoundSize()), []);
  return n;
}

/**
 * One tap: seen words from the packs being studied (or one pack), weakest first, mixed direction.
 * The round length comes from the device's saved choice when the round starts.
 */
export function quickReviewHref(packId?: string) {
  const q = new URLSearchParams({ src: packId ? `pack:${packId}` : "active", dir: "mix", seen: "1" });
  return `/drill/run?${q.toString()}`;
}
