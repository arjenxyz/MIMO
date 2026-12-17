import { FACETS, type Facet, type Grade, type ReviewEntry } from "@/lib/engine/types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * An answer as the server will take it, or null. Answers saved by older
 * versions, or half-written ones, are tidied where that is safe (a long
 * answer is cut, a missing time becomes 0) and turned away otherwise, so one
 * bad row can never hold back the rest.
 */
export function cleanReview(x: unknown): ReviewEntry | null {
  if (!x || typeof x !== "object") return null;
  const r = x as Record<string, unknown>;
  if (typeof r.id !== "string" || !UUID.test(r.id)) return null;
  if (typeof r.senseId !== "string" || !r.senseId) return null;
  if (typeof r.facet !== "string" || !(FACETS as readonly string[]).includes(r.facet)) return null;
  if (typeof r.grade !== "number" || !Number.isInteger(r.grade) || r.grade < 1 || r.grade > 4) return null;
  if (typeof r.correct !== "boolean") return null;
  if (typeof r.reviewedAt !== "string" || Number.isNaN(Date.parse(r.reviewedAt))) return null;
  const ms = typeof r.ms === "number" && Number.isFinite(r.ms) && r.ms > 0 ? Math.round(r.ms) : 0;
  return {
    id: r.id,
    senseId: r.senseId,
    facet: r.facet as Facet,
    grade: r.grade as Grade,
    correct: r.correct,
    answer: typeof r.answer === "string" ? r.answer.slice(0, 200) : undefined,
    ms: Math.min(ms, 2_147_483_647),
    reviewedAt: new Date(r.reviewedAt).toISOString(),
    deviceId: typeof r.deviceId === "string" && r.deviceId ? r.deviceId : "unknown",
  };
}
