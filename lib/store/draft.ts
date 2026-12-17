/**
 * A screen's unfinished work (the round, the position in it, what is typed),
 * kept for this browser tab only, so a reload for a new version, a refresh or a
 * maintenance pause can put the learner back where they were.
 *
 * - Per tab (sessionStorage): two open tabs never pick up each other's round.
 * - Answers themselves are saved elsewhere (IndexedDB, then the server); a
 *   draft only says where on screen the learner was.
 * - Versioned, tied to the device's local data and to the screen's settings,
 *   and short-lived. Anything that does not fit is thrown away, never guessed at.
 */

export const DRAFT_VERSION = 1;
export const DRAFT_MAX_AGE_MS = 3 * 60 * 60 * 1000;

const PREFIX = "mimo-draft:";

type Envelope = { v: number; key: string; device: string; savedAt: number; data: unknown };

export type Draft<T> = { data: T; savedAt: number };

function store(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function saveDraft(name: string, key: string, device: string, data: unknown, now = Date.now(), s = store()): number {
  if (!s || !device) return now;
  try {
    const env: Envelope = { v: DRAFT_VERSION, key, device, savedAt: now, data };
    s.setItem(PREFIX + name, JSON.stringify(env));
  } catch {
    // Full or blocked storage: the answers are still saved, only the position is not.
  }
  return now;
}

export function loadDraft<T>(
  name: string,
  key: string,
  device: string,
  check: (data: unknown) => data is T,
  now = Date.now(),
  s = store()
): Draft<T> | null {
  if (!s || !device) return null;
  let env: Envelope | null = null;
  try {
    const raw = s.getItem(PREFIX + name);
    if (!raw) return null;
    env = JSON.parse(raw) as Envelope;
  } catch {
    env = null;
  }
  const fits =
    !!env &&
    env.v === DRAFT_VERSION &&
    env.key === key &&
    env.device === device &&
    typeof env.savedAt === "number" &&
    env.savedAt <= now + 60_000 &&
    now - env.savedAt < DRAFT_MAX_AGE_MS &&
    check(env.data);
  if (!fits) {
    clearDraft(name, s);
    return null;
  }
  return { data: env!.data as T, savedAt: env!.savedAt };
}

export function clearDraft(name: string, s = store()) {
  try {
    s?.removeItem(PREFIX + name);
  } catch {
    // Nothing to do.
  }
}

// Small shape checks shared by the screens.
export const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
export const isInt = (x: unknown, min = 0): x is number => typeof x === "number" && Number.isInteger(x) && x >= min;
export const isStr = (x: unknown): x is string => typeof x === "string";
