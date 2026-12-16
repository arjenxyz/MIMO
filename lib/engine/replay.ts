import { createEmptyCard, type Card, type FSRS } from "ts-fsrs";
import { createScheduler } from "./scheduler";
import { isAssessmentReview } from "./assessment";
import { cardKey, type CardKey, type CardState, type ReviewEntry } from "./types";

export const LEECH_LAPSES = 6;

/** Stable order: time first, then id, so ties resolve the same everywhere. */
export function sortReviews(reviews: ReviewEntry[]): ReviewEntry[] {
  return [...reviews].sort((a, b) => {
    const t = Date.parse(a.reviewedAt) - Date.parse(b.reviewedAt);
    if (t !== 0) return t;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

/** Union of two logs by id. */
export function mergeReviews(a: ReviewEntry[], b: ReviewEntry[]): ReviewEntry[] {
  const byId = new Map<string, ReviewEntry>();
  for (const r of a) byId.set(r.id, r);
  for (const r of b) if (!byId.has(r.id)) byId.set(r.id, r);
  return sortReviews([...byId.values()]);
}

/**
 * Card state is never synced. It is rebuilt from the log, so two devices
 * with the same log always agree on every due date.
 */
export function replay(
  reviews: ReviewEntry[],
  scheduler: FSRS = createScheduler()
): Map<CardKey, CardState> {
  const cards = new Map<CardKey, CardState>();
  for (const r of sortReviews(reviews)) {
    if (isAssessmentReview(r)) continue;
    const key = cardKey(r.senseId, r.facet);
    const at = new Date(r.reviewedAt);
    const prev =
      cards.get(key) ??
      ({
        senseId: r.senseId,
        facet: r.facet,
        card: createEmptyCard(at),
        lapses: 0,
        leech: false,
      } satisfies CardState);
    const next = scheduler.next(prev.card, at, r.grade);
    const lapses = next.card.lapses;
    cards.set(key, {
      senseId: r.senseId,
      facet: r.facet,
      card: next.card,
      lapses,
      leech: lapses >= LEECH_LAPSES,
    });
  }
  return cards;
}

/** Apply one new review to an existing map without a full replay. */
export function applyReview(
  cards: Map<CardKey, CardState>,
  r: ReviewEntry,
  scheduler: FSRS = createScheduler()
): CardState {
  if (isAssessmentReview(r)) {
    const existing = cards.get(cardKey(r.senseId, r.facet));
    if (!existing) throw new Error("Assessment reviews do not create FSRS cards.");
    return existing;
  }
  const key = cardKey(r.senseId, r.facet);
  const at = new Date(r.reviewedAt);
  const prev = cards.get(key);
  const base: Card = prev ? prev.card : createEmptyCard<Card>(at);
  const next = scheduler.next(base, at, r.grade);
  const state: CardState = {
    senseId: r.senseId,
    facet: r.facet,
    card: next.card,
    lapses: next.card.lapses,
    leech: next.card.lapses >= LEECH_LAPSES,
  };
  cards.set(key, state);
  return state;
}
