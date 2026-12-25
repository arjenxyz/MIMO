/**
 * Makes a picture from an AI fit: such tools can't make our exact sizes, and they often paint something where a frame
 * must be empty. Everything here works on plain pixels (r, g, b, a), so it can be tested without a browser.
 */
export type Pixels = { data: Uint8ClampedArray; w: number; h: number };
type Colour = [number, number, number];

const far = (d: Uint8ClampedArray, i: number, c: Colour) => Math.hypot(d[i] - c[0], d[i + 1] - c[1], d[i + 2] - c[2]);

/** The one to three flat colours in the middle: a key colour, white, or the two greys of a painted checkerboard. */
export function flatColours({ data, w, h }: Pixels): Colour[] {
  const r = Math.min(w, h) * 0.24;
  const step = Math.max(1, Math.round(r / 40));
  const found: { sum: Colour; n: number }[] = [];
  let all = 0;
  for (let y = Math.round(h / 2 - r); y < h / 2 + r; y += step)
    for (let x = Math.round(w / 2 - r); x < w / 2 + r; x += step) {
      const i = (y * w + x) * 4;
      if (data[i + 3] < 128) continue;
      all++;
      const near = found.find((f) => far(data, i, [f.sum[0] / f.n, f.sum[1] / f.n, f.sum[2] / f.n]) < 26);
      if (near) {
        near.n++;
        for (const k of [0, 1, 2] as const) near.sum[k] += data[i + k];
      } else if (found.length < 40) found.push({ sum: [data[i], data[i + 1], data[i + 2]], n: 1 });
    }
  const big = found.filter((f) => f.n > all * 0.12).sort((a, b) => b.n - a.n).slice(0, 3);
  // A drawing or a face in the middle has many colours: nothing there is a background.
  if (!all || big.reduce((n, f) => n + f.n, 0) < all * 0.8) return [];
  return big.map((f) => f.sum.map((v) => Math.round(v / f.n)) as Colour);
}

const NEAR = 58;
const SOFT = 120;
/** Takes the flat colour out of the middle and out of the outside, and nowhere else: a white petal inside the ring stays white. */
export function clearFlat(p: Pixels): boolean {
  const { data, w, h } = p;
  const colours = flatColours(p);
  if (!colours.length) return false;
  const off = (at: number) => Math.min(...colours.map((c) => far(data, at * 4, c)));
  const seen = new Uint8Array(w * h);
  const todo: number[] = [];
  const add = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const at = y * w + x;
    if (seen[at] || (data[at * 4 + 3] > 40 && off(at) > NEAR)) return;
    seen[at] = 1;
    todo.push(at);
  };
  add(w >> 1, h >> 1);
  for (let x = 0; x < w; x++) {
    add(x, 0);
    add(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    add(0, y);
    add(w - 1, y);
  }
  while (todo.length) {
    const at = todo.pop()!;
    const [x, y] = [at % w, (at / w) | 0];
    add(x + 1, y);
    add(x - 1, y);
    add(x, y + 1);
    add(x, y - 1);
  }
  // The edge is a mix of the drawing and the flat colour: take the flat part out of it.
  for (let at = 0; at < seen.length; at++) {
    if (!seen[at]) continue;
    const [x, y] = [at % w, (at / w) | 0];
    for (let j = -2; j <= 2; j++)
      for (let i = -2; i <= 2; i++) {
        const [a, b] = [x + i, y + j];
        const n = b * w + a;
        if (a < 0 || b < 0 || a >= w || b >= h || seen[n]) continue;
        const d = off(n);
        if (d >= SOFT) continue;
        const c = colours.reduce((m, v) => (far(data, n * 4, v) < far(data, n * 4, m) ? v : m));
        const part = (d - NEAR) / (SOFT - NEAR);
        for (const k of [0, 1, 2] as const) data[n * 4 + k] = Math.max(0, Math.min(255, (data[n * 4 + k] - c[k] * (1 - part)) / Math.max(0.2, part)));
        data[n * 4 + 3] = Math.round(255 * part);
        seen[n] = 2;
      }
  }
  for (let at = 0; at < seen.length; at++) if (seen[at] === 1) data[at * 4 + 3] = 0;
  return true;
}

/** How far the empty middle goes, from 0 to 1 of half the width: the place where the ring begins on most sides. */
export function holeSize({ data, w, h }: Pixels): number {
  const half = Math.min(w, h) / 2;
  const reach: number[] = [];
  for (let k = 0; k < 180; k++) {
    const [cos, sin] = [Math.cos((k / 90) * Math.PI), Math.sin((k / 90) * Math.PI)];
    let r = 0;
    while (r < half - 1 && data[(Math.floor(h / 2 + sin * r) * w + Math.floor(w / 2 + cos * r)) * 4 + 3] <= 40) r++;
    reach.push(r / half);
  }
  // An ear or a leaf that comes over the edge doesn't count.
  return reach.sort((a, b) => a - b)[Math.floor(reach.length * 0.6)];
}

/** Empties the round middle, up to `r` pixels from the centre, with a soft edge. */
export function cutMiddle({ data, w, h }: Pixels, r: number) {
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const d = Math.hypot(x + 0.5 - w / 2, y + 0.5 - h / 2);
      if (d < r + 1) data[(y * w + x) * 4 + 3] *= Math.max(0, Math.min(1, d - r));
    }
}
