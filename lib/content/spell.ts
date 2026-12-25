/**
 * How a dictionary word is written. The list keeps every word in small letters ("april"),
 * which is only right for a key: months, days, "I" and short names have capitals in English.
 */
const PROPER = new Map(
  [
    ..."January February March April June July August September October November December".split(" "),
    ..."Monday Tuesday Wednesday Thursday Friday Saturday Sunday".split(" ").flatMap((d) => [d, `${d}s`]),
    "I",
    "TV",
    "TVs",
    "CD",
    "CDs",
    "DVD",
    "DVDs",
    "OK",
  ].map((w) => [w.toLowerCase(), w]),
);

/** `tr`, the meaning, tells the month May from the verb may. */
export function spell(word: string, tr?: string): string {
  if (word === "may") return tr && /mayıs/i.test(tr) ? "May" : word;
  return PROPER.get(word) ?? word;
}
