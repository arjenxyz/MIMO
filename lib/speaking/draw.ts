/**
 * The fair draw for the speaking exam. Every question still open for this speaker has the
 * same chance; the chance comes from the browser's secure random numbers, never Math.random,
 * and nobody can pick by hand.
 */

/** A whole number from 0 to n - 1, each equally likely (no modulo bias). */
export function fairIndex(n: number, random: (buf: Uint32Array) => Uint32Array = (b) => crypto.getRandomValues(b)): number {
  if (!Number.isInteger(n) || n <= 0) throw new Error("nothing to draw from");
  const range = 2 ** 32;
  const limit = range - (range % n);
  const buf = new Uint32Array(1);
  for (;;) {
    const x = random(buf)[0];
    if (x < limit) return x % n;
  }
}

/**
 * Draws one question number for a speaker: any number in `pool`, except the ones this
 * speaker already had. Other speakers' questions don't matter. Null when none is left.
 */
export function drawFor(pool: number[], had: number[], random?: (buf: Uint32Array) => Uint32Array): number | null {
  const taken = new Set(had);
  const open = pool.filter((n) => !taken.has(n));
  if (open.length === 0) return null;
  return open[fairIndex(open.length, random)];
}
