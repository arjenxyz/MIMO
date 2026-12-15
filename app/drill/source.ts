import type { Pack } from "@/lib/content/types";
import type { CardKey, CardState } from "@/lib/engine/types";

export const LEVELS = [
  { id: "a1", name: "A1", label: "Başlangıç" },
  { id: "a2", name: "A2", label: "Temel" },
  { id: "b1", name: "B1", label: "Orta" },
  { id: "b2", name: "B2", label: "Orta üstü" },
] as const;
export type LevelId = (typeof LEVELS)[number]["id"];

/** ox3000-b1-4 → level b1, part 4. Other packs return null. */
export function oxford(id: string): { level: LevelId; part: number } | null {
  const m = /^ox3000-(a1|a2|b1|b2)-(\d+)$/.exec(id);
  return m ? { level: m[1] as LevelId, part: Number(m[2]) } : null;
}

export function packTitle(p: Pack) {
  const ox = oxford(p.id);
  return ox ? `${ox.level.toUpperCase()} · Bölüm ${ox.part}` : p.name;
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
    return p ? packTitle(p) : "Paket";
  }
  if (src.startsWith("level:")) {
    const l = LEVELS.find((x) => x.id === src.slice(6));
    return l ? `${l.name} paketleri` : "Düzey";
  }
  return "Çalıştığım paketler";
}
