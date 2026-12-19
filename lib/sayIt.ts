const clean = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z' ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** True when one of the heard phrases is the word, or holds it as a whole word. */
export function heardWord(heard: string[], word: string): boolean {
  const target = clean(word);
  if (!target) return false;
  return heard.some((h) => {
    const c = clean(h);
    return c === target || ` ${c} `.includes(` ${target} `);
  });
}
