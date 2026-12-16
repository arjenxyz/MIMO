import type { Entry, Pack } from "@/lib/content/types";
import type { AssessmentState, ScreeningChoice } from "@/lib/engine/assessment";
import { cardKey, FACETS, type CardKey, type CardState } from "@/lib/engine/types";

export type ScanWord = { entry: Entry; senseId: string };
export type ScanAnswers = Record<string, ScreeningChoice>;

export const SCAN_CHOICES: { id: ScreeningChoice; title: string; hint: string; key: string }[] = [
  { id: "know", title: "Biliyorum", hint: "Anlamını biliyorum, gerektiğinde kullanabilirim.", key: "1" },
  { id: "unsure", title: "Emin değilim", hint: "Görmüş olabilirim ama anlamından emin değilim.", key: "2" },
  { id: "unknown", title: "Bilmiyorum", hint: "Bu kelimeyi öğrenmem gerekiyor.", key: "3" },
];

/**
 * The words of a pack worth asking about: one per word (its first meaning),
 * in pack order, leaving out words already started or already answered in a scan.
 */
export function wordsToScan(
  pack: Pack,
  cards?: Map<CardKey, CardState>,
  assessment?: Map<string, AssessmentState>
): ScanWord[] {
  const seen = new Set<string>();
  const out: ScanWord[] = [];
  const byId = new Map(pack.entries.flatMap((e) => e.senses.map((s) => [s.id, e] as const)));
  const order = pack.senseIds.length ? pack.senseIds : pack.entries.flatMap((e) => e.senses.map((s) => s.id));
  for (const sid of order) {
    const entry = byId.get(sid);
    if (!entry || !entry.senses.length || seen.has(entry.lemma)) continue;
    seen.add(entry.lemma);
    const first = entry.senses[0].id;
    const started = entry.senses.some((s) => FACETS.some((f) => cards?.has(cardKey(s.id, f))));
    const answered = entry.senses.some((s) => assessment?.has(s.id));
    if (started || answered) continue;
    out.push({ entry, senseId: first });
  }
  return out;
}

export function countAnswers(answers: ScanAnswers) {
  const c = { know: 0, unsure: 0, unknown: 0 };
  for (const v of Object.values(answers)) c[v]++;
  return c;
}

export function cap(s: string) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}
