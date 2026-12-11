import { fsrs, generatorParameters, type FSRS } from "ts-fsrs";

export const DEFAULT_RETENTION = 0.9;

/**
 * Fuzz is off so that replaying the same log on any device gives exactly
 * the same due dates.
 */
export function createScheduler(retention = DEFAULT_RETENTION, weights?: number[]): FSRS {
  return fsrs(
    generatorParameters({
      request_retention: retention,
      maximum_interval: 3650,
      enable_fuzz: false,
      enable_short_term: true,
      ...(weights ? { w: weights } : {}),
    })
  );
}
