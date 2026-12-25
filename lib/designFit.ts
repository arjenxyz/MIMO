/**
 * Makes a picture from an AI fit: such tools can't make our exact sizes, and they often paint something where a frame
 * must be empty. Everything here works on plain pixels (r, g, b, a), so it can be tested without a browser.
 */
export type Pixels = { data: Uint8ClampedArray; w: number; h: number };
type Colour = [number, number, number];

const far = (d: Uint8ClampedArray, i: number, c: Colour) => Math.hypot(d[i] - c[0], d[i + 1] - c[1], d[i + 2] - c[2]);

/** The one to three flat colours in the middle: a key colour, white, or the two greys of a painted checkerboard. */
export function flatColours({ data, w, h }: Pixels): Colour[] {
  const r = Math.min(w, h) * 0.15;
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
  cleanEdge(p, colours);
  return true;
}

/**
 * The last pixels before an empty part still carry a little of the flat colour, most of all in a JPG or a video: seen as
 * a thin purple line. They take their colour from the pixels further in; how solid they are stays the same.
 */
function cleanEdge({ data, w, h }: Pixels, flat: Colour[], deep = 3) {
  const level = new Uint8Array(w * h);
  let line: number[] = [];
  const round = (at: number, f: (n: number) => void) => {
    const x = at % w;
    if (x) f(at - 1);
    if (x < w - 1) f(at + 1);
    if (at >= w) f(at - w);
    if (at < w * (h - 1)) f(at + w);
  };
  for (let at = 0; at < w * h; at++) {
    if (!data[at * 4 + 3]) continue;
    let edge = false;
    round(at, (n) => (edge ||= !data[n * 4 + 3]));
    if (edge) {
      level[at] = 1;
      line.push(at);
    }
  }
  const lines = [line];
  for (let d = 2; d <= deep + 1; d++) {
    const next: number[] = [];
    for (const at of line)
      round(at, (n) => {
        if (level[n] || !data[n * 4 + 3]) return;
        level[n] = d;
        next.push(n);
      });
    lines.push(next);
    line = next;
  }
  for (let d = deep; d >= 1; d--)
    for (const at of lines[d - 1]) {
      const sum = [0, 0, 0];
      let n = 0;
      const [x, y] = [at % w, (at / w) | 0];
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const o = (y + j) * w + x + i;
          if (x + i < 0 || x + i >= w || y + j < 0 || y + j >= h || level[o] !== d + 1) continue;
          n++;
          for (const k of [0, 1, 2]) sum[k] += data[o * 4 + k];
        }
      if (n) for (const k of [0, 1, 2]) data[at * 4 + k] = sum[k] / n;
      // A very thin line has nothing further in: it keeps its own colour. Only a rest of the flat colour goes.
      else if (flat.some((c) => far(data, at * 4, c) < 170)) data[at * 4 + 3] = 0;
    }
}

/** The ring of a frame, in parts of half the width: `hole` is where it begins and `edge` where it ends, on most sides. */
export function ringOf({ data, w, h }: Pixels): { hole: number; edge: number } {
  const half = Math.min(w, h) / 2;
  const [holes, edges]: [number[], number[]] = [[], []];
  for (let k = 0; k < 180; k++) {
    const [cos, sin] = [Math.cos((k / 90) * Math.PI), Math.sin((k / 90) * Math.PI)];
    const solid = (r: number) => data[(Math.floor(h / 2 + sin * r) * w + Math.floor(w / 2 + cos * r)) * 4 + 3] > 40;
    let r = 0;
    while (r < half - 1 && !solid(r)) r++;
    holes.push(r / half);
    let e = half - 1;
    while (e > r && !solid(e)) e--;
    edges.push((e + 1) / half);
  }
  // A fin or a leaf that sticks out doesn't count.
  const most = (all: number[], part: number) => all.sort((a, b) => a - b)[Math.floor(all.length * part)];
  return { hole: most(holes, 0.6), edge: most(edges, 0.8) };
}

/** The ring may cover this much of the edge of the face, when an AI made it too thick. */
export const COVER = 0.82;
/** How a ring comes to its place: all of it `k` times bigger, and, when it is much too thick, its band made thinner (from → to). */
export type RingPlan = { k: number; band?: { from: [number, number]; to: [number, number] } };
export function planRing({ hole, edge }: { hole: number; edge: number }, face: number): RingPlan {
  if (hole < 0.25 || hole > 0.97 || edge <= hole) return { k: 1 };
  const out = 0.985;
  // Touch the face; but never grow over the edge of the picture.
  const k = Math.min((face / hole) * 0.99, out / edge);
  if (hole * k >= face * COVER) return { k };
  return { k, band: { from: [hole, edge], to: [face * COVER, out] } };
}

/** Draws a ring with a thinner band. What reaches into the middle or sticks out moves along with it. */
export function thinner({ data, w, h }: Pixels, { from, to }: NonNullable<RingPlan["band"]>): Pixels {
  const out = new Uint8ClampedArray(w * h * 4);
  const half = Math.min(w, h) / 2;
  const slope = (from[1] - from[0]) / (to[1] - to[0]);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [dx, dy] = [x + 0.5 - w / 2, y + 0.5 - h / 2];
      const r = Math.hypot(dx, dy) / half;
      const back = r < to[0] ? (r * from[0]) / to[0] : from[0] + (r - to[0]) * slope;
      const k = r ? back / r : 1;
      const [a, b] = [Math.floor(w / 2 + dx * k), Math.floor(h / 2 + dy * k)];
      if (a < 0 || b < 0 || a >= w || b >= h) continue;
      const [to4, from4] = [(y * w + x) * 4, (b * w + a) * 4];
      for (let c = 0; c < 4; c++) out[to4 + c] = data[from4 + c];
    }
  return { data: out, w, h };
}

/** Empties the round middle, up to `r` pixels from the centre, with a soft edge. */
export function cutMiddle({ data, w, h }: Pixels, r: number) {
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const d = Math.hypot(x + 0.5 - w / 2, y + 0.5 - h / 2);
      if (d < r + 1) data[(y * w + x) * 4 + 3] *= Math.max(0, Math.min(1, d - r));
    }
}
