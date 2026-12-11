import type { Card } from "ts-fsrs";

/** The four ways a sense is tested, from easiest to hardest. */
export const FACETS = ["recognize", "recall", "context", "listen"] as const;
export type Facet = (typeof FACETS)[number];

/** FSRS grades: 1 Again, 2 Hard, 3 Good, 4 Easy. */
export type Grade = 1 | 2 | 3 | 4;

/**
 * One answer. Append-only; the single source of truth for progress.
 * `id` is generated on the device so the same review is never stored twice.
 */
export type ReviewEntry = {
  id: string;
  senseId: string;
  facet: Facet;
  grade: Grade;
  correct: boolean;
  answer?: string;
  ms: number;
  /** ISO timestamp, device clock (clamped on upload). */
  reviewedAt: string;
  deviceId: string;
};

export type CardKey = `${string}::${Facet}`;

export type CardState = {
  senseId: string;
  facet: Facet;
  card: Card;
  lapses: number;
  leech: boolean;
};

export const cardKey = (senseId: string, facet: Facet): CardKey => `${senseId}::${facet}`;
