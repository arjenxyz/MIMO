/** How often the "add MIMO to your phone" box may show: twice a day at most, hours apart. */
export const ASK_PER_DAY = 2;
export const ASK_GAP_MS = 4 * 60 * 60 * 1000;
export const ASK_DELAY_MS = 15_000;

export type AskLog = { day: string; count: number; last: number };

export const dayOf = (now: number) => {
  const d = new Date(now);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

/** True when the box may show now, given what was saved on this device. */
export function mayAsk(log: AskLog | null, now: number): boolean {
  if (!log || log.day !== dayOf(now)) return true;
  return log.count < ASK_PER_DAY && now - log.last >= ASK_GAP_MS;
}

/** The log after one more showing. */
export function afterAsk(log: AskLog | null, now: number): AskLog {
  const today = dayOf(now);
  return { day: today, count: log && log.day === today ? log.count + 1 : 1, last: now };
}

export type Platform = "ios" | "android" | "mac-safari" | "other";

export function platformOf(ua: string, touchPoints = 0): Platform {
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  if (/Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|Edg|Firefox/.test(ua)) return "mac-safari";
  return "other";
}
