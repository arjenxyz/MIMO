import { cardKey, FACETS, type CardKey, type CardState, type Facet } from "./types";

/** A facet opens once the previous one is remembered for this many days. */
export const UNLOCK_STABILITY: Record<Facet, number> = {
  recognize: 0,
  recall: 2,
  context: 5,
  listen: 10,
};

export const MASTERED_STABILITY = 21;

export function facetsFor(hasRecall: boolean): Facet[] {
  return hasRecall ? [...FACETS] : FACETS.filter((f) => f !== "recall");
}

function stabilityOf(cards: Map<CardKey, CardState>, senseId: string, facet: Facet) {
  return cards.get(cardKey(senseId, facet))?.card.stability ?? 0;
}

/** Facets that are open for this sense, in order. */
export function openFacets(
  cards: Map<CardKey, CardState>,
  senseId: string,
  hasRecall: boolean
): Facet[] {
  const order = facetsFor(hasRecall);
  const open: Facet[] = [order[0]];
  for (let i = 1; i < order.length; i++) {
    const prev = order[i - 1];
    if (stabilityOf(cards, senseId, prev) >= UNLOCK_STABILITY[order[i]]) open.push(order[i]);
    else break;
  }
  return open;
}

export type SenseLevel = "new" | "learning" | "mastered";

export function senseLevel(
  cards: Map<CardKey, CardState>,
  senseId: string,
  hasRecall: boolean
): SenseLevel {
  const order = facetsFor(hasRecall);
  if (!cards.has(cardKey(senseId, order[0]))) return "new";
  const all = order.every((f) => stabilityOf(cards, senseId, f) >= MASTERED_STABILITY);
  return all ? "mastered" : "learning";
}

/** 0..4 steps reached on the ladder, for progress bars. */
export function ladderStep(
  cards: Map<CardKey, CardState>,
  senseId: string,
  hasRecall: boolean
): number {
  return openFacets(cards, senseId, hasRecall).filter((f) => cards.has(cardKey(senseId, f))).length;
}
