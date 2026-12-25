/** Finding a word in the dictionary by its English letters, one of its forms, or a Turkish meaning. */

/** Where the last search is kept (session storage), so the way back from a word leads to its list again. */
export const LAST_SEARCH = "mimo.search";

export type Found = {
  lemma: string;
  tr: string;
  cefr: string | null;
  /** The form that was written, when it isn't the word itself: "went" for go. */
  form?: string;
};

const PLAIN: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };
const TWINS: Record<string, string> = { c: "[cç]", g: "[gğ]", i: "[iıî]", o: "[oö]", s: "[sş]", u: "[uüû]", a: "[aâ]" };

/** Small letters without the Turkish marks, so "odunc" and "ödünç" are the same. */
export const plain = (s: string) => s.toLocaleLowerCase("tr").replace(/[çğıöşüâîû]/g, (c) => PLAIN[c]);

/** What was written, ready for each of the two languages. An empty string means: not in that language. */
export function readTerm(raw: string): { en: string; tr: string; marked: boolean } {
  const marked = /[çğıöşüâîûİ]/i.test(raw.replace(/[iI]/g, ""));
  const tidy = raw.trim().replace(/\s+/g, " ").replace(/[’‘]/g, "'");
  return {
    marked,
    en: marked ? "" : tidy.toLowerCase().replace(/[^a-z' -]/g, ""),
    tr: tidy.toLocaleLowerCase("tr").replace(/[^a-zçğıöşüâîû' -]/g, ""),
  };
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A Turkish meaning counts only from the start of a word, so "run" doesn't find "sorun". Letters typed without marks match both. */
export function trPattern(tr: string, marked: boolean): string {
  const body = [...tr].map((c) => (!marked && TWINS[c === "ı" ? "i" : c]) || escape(c)).join("");
  return `(^|[ (,;/-])${body}`;
}

/** "ev, yuva" is two meanings. "(ışık) tutmak" is about holding, not about light: what stands in brackets is only a note. */
const meanings = (tr: string) =>
  tr
    .toLocaleLowerCase("tr")
    .replace(/\([^)]*\)/g, " ")
    .split(/[,;]/)
    .map((w) => w.trim())
    .filter(Boolean);

/** How well a word fits, 0 is best. */
export function fit(h: Found, term: { en: string; tr: string; marked: boolean }): number {
  if (term.en && h.lemma === term.en) return 0;
  if (h.form) return 1;
  const items = meanings(h.tr);
  if (items[0] === term.tr) return 2;
  if (items.includes(term.tr)) return 3;
  const p = plain(term.tr);
  if (!term.marked && items.length && plain(items[0]) === p) return 4;
  if (!term.marked && items.some((w) => plain(w) === p)) return 5;
  if (term.en && h.lemma.startsWith(term.en)) return 6;
  if (items.some((w) => w.startsWith(`${term.tr} `))) return 7;
  if (items.some((w) => w.startsWith(term.tr))) return 8;
  if (!term.marked && items.some((w) => plain(w).startsWith(p))) return 9;
  return 10;
}

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];
const level = (h: Found) => (h.cefr && LEVELS.includes(h.cefr) ? LEVELS.indexOf(h.cefr) : LEVELS.length);

/** Best first. Among equals the easier word, then the one that means only this: house ("ev") before home ("ev, yuva, eve"). */
export function sortFound<T extends Found>(list: T[], raw: string): T[] {
  const term = readTerm(raw);
  return [...list].sort((a, b) => fit(a, term) - fit(b, term) || level(a) - level(b) || meanings(a.tr).length - meanings(b.tr).length || a.lemma.localeCompare(b.lemma));
}

/** How many letters to change to get from one word to the other; two letters in the wrong order count once. */
export function lettersApart(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

/** The words closest to a spelling mistake, at most three. */
export function closest(word: string, list: string[]): string[] {
  const most = word.length < 4 ? 0 : word.length < 8 ? 1 : 2;
  return [...new Set(list)]
    .map((w) => ({ w, n: lettersApart(word, w) }))
    .filter((x) => x.n > 0 && x.n <= most)
    .sort((a, b) => a.n - b.n || a.w.localeCompare(b.w))
    .slice(0, 3)
    .map((x) => x.w);
}
