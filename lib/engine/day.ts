/** Days start at midnight in Istanbul, wherever the device is. */
const fmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Istanbul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The study day a moment falls on, as YYYY-MM-DD. */
export function studyDay(d: Date): string {
  return fmt.format(d);
}
