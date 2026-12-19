/** Results of the monthly check, kept on this device only. A check never changes the study plan. */
export type CheckResult = {
  /** ISO time the check ended. */
  at: string;
  asked: number;
  right: number;
  /** How many of the asked words MIMO expected to be remembered, from 0 to 1. */
  predicted: number;
  /** Words with at least one meaning started when the check was taken. */
  started: number;
};

const KEY = "mimo.checks";
export const CHECK_SIZE = 30;
export const CHECK_MIN_WORDS = 20;
export const CHECK_EVERY_DAYS = 30;

export function readChecks(): CheckResult[] {
  if (typeof window === "undefined") return [];
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v)
      ? v.filter((x) => x && typeof x.at === "string" && Number.isInteger(x.asked) && Number.isInteger(x.right) && typeof x.predicted === "number")
      : [];
  } catch {
    return [];
  }
}

export function saveCheck(result: CheckResult) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify([...readChecks(), result].slice(-24)));
  } catch {
    // A full or blocked storage only loses the history line.
  }
}

/** Whether the home page should offer the check: enough words and none in the last month. */
export function checkDue(started: number, now = Date.now()) {
  if (started < CHECK_MIN_WORDS) return false;
  const last = readChecks().at(-1);
  return !last || now - Date.parse(last.at) > CHECK_EVERY_DAYS * 86400000;
}
