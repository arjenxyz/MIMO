import type { Facet, ReviewEntry } from "./types";

export const LEGACY_LEVEL_CHECK = "seviye taraması";
const SCREEN_PREFIX = "vocabulary-screen:";
const VERIFY_PREFIX = "vocabulary-verify:";

export type ScreeningChoice = "know" | "unsure" | "unknown";
export type AssessmentStatus = "new" | "learning" | "review" | "known";
export type AssessmentState = {
  status: AssessmentStatus;
  confirmations: number;
  dueAt: string | null;
};

const VERIFY_DELAYS = [10 * 60_000, 24 * 60 * 60_000, 3 * 24 * 60 * 60_000, 7 * 24 * 60 * 60_000] as const;

export function screeningAnswer(choice: ScreeningChoice) {
  return `${SCREEN_PREFIX}${choice}`;
}

export function verificationAnswer(correct: boolean) {
  return `${VERIFY_PREFIX}${correct ? "correct" : "incorrect"}`;
}

export function isAssessmentReview(review: ReviewEntry) {
  return Boolean(review.answer?.startsWith(SCREEN_PREFIX) || review.answer?.startsWith(VERIFY_PREFIX));
}

export function isScreeningReview(review: ReviewEntry) {
  return Boolean(review.answer === LEGACY_LEVEL_CHECK || review.answer?.startsWith(SCREEN_PREFIX));
}

export function isVerificationReview(review: ReviewEntry) {
  return review.answer?.startsWith(VERIFY_PREFIX) ?? false;
}

export function makeAssessmentReview(
  senseId: string,
  facet: Facet,
  answer: string,
  deviceId: string,
  at = new Date()
): ReviewEntry {
  const correct = answer === screeningAnswer("know") || answer === verificationAnswer(true);
  return {
    id: crypto.randomUUID(),
    senseId,
    facet,
    grade: correct ? 4 : 1,
    correct,
    answer,
    ms: 0,
    reviewedAt: at.toISOString(),
    deviceId,
  };
}

/** Rebuilds the provisional-known workflow from the synced append-only review log. */
export function assessmentStates(reviews: ReviewEntry[]): Map<string, AssessmentState> {
  const states = new Map<string, AssessmentState>();
  const ordered = [...reviews].sort((a, b) => {
    const time = Date.parse(a.reviewedAt) - Date.parse(b.reviewedAt);
    return time || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  });
  for (const review of ordered) {
    const answer = review.answer ?? "";
    if (answer === LEGACY_LEVEL_CHECK) {
      continue;
    }
    if (answer.startsWith(SCREEN_PREFIX)) {
      const choice = answer.slice(SCREEN_PREFIX.length) as ScreeningChoice;
      if (choice === "know") {
        states.set(review.senseId, {
          status: "review",
          confirmations: 0,
          dueAt: new Date(Date.parse(review.reviewedAt) + VERIFY_DELAYS[0]).toISOString(),
        });
      } else if (choice === "unsure") {
        states.set(review.senseId, { status: "learning", confirmations: 0, dueAt: null });
      } else if (choice === "unknown") {
        states.set(review.senseId, { status: "new", confirmations: 0, dueAt: null });
      }
      continue;
    }
    if (!answer.startsWith(VERIFY_PREFIX)) continue;
    const current = states.get(review.senseId);
    if (!current || current.status !== "review") continue;
    if (answer === verificationAnswer(false)) {
      states.set(review.senseId, { status: "learning", confirmations: 0, dueAt: null });
      continue;
    }
    if (answer !== verificationAnswer(true)) continue;
    const confirmations = current.confirmations + 1;
    states.set(
      review.senseId,
      confirmations >= VERIFY_DELAYS.length
        ? { status: "known", confirmations, dueAt: null }
        : {
            status: "review",
            confirmations,
            dueAt: new Date(Date.parse(review.reviewedAt) + VERIFY_DELAYS[confirmations]).toISOString(),
          }
    );
  }
  return states;
}

export function isVerificationDue(state: AssessmentState | undefined, now: Date) {
  return state?.status === "review" && !!state.dueAt && Date.parse(state.dueAt) <= now.getTime();
}

export const ASSESSMENT_STATUS_LABEL: Record<AssessmentStatus, string> = {
  new: "Yeni",
  learning: "Öğreniliyor",
  review: "Tekrar bekliyor",
  known: "Biliniyor",
};
