/**
 * The pixel wall: one shared picture that everybody draws on, one pixel at a time.
 * These helpers have no React and no network, so they are easy to test.
 */

/** The wall is SIZE x SIZE pixels. The database uses the same number. */
export const SIZE = 256;
/** The most pixels you can keep in your hand. */
export const MAX_PIXELS = 300;
/** Pixels for one right answer. Every third right answer in a row gives the same again. */
export const PIXELS_PER_ANSWER = 10;
export const STREAK_EVERY = 3;
/** Seconds between two pixels. */
export const COOLDOWN_S = 1;
/** The widest guide you can make from a photo. */
export const MAX_GUIDE = 128;

/** An empty square of the wall. */
export const EMPTY = 255;

export type Paint = {
  hex: string;
  name: string;
  rgb: [number, number, number];
};

function paint(hex: string, name: string): Paint {
  const n = parseInt(hex.slice(1), 16);
  return { hex, name, rgb: [(n >> 16) & 255, (n >> 8) & 255, n & 255] };
}

/** The 64 colours: eight families of eight, light to dark, with English names. The order is kept in the database. */
const FAMILIES: [string, string][][] = [
  [["#ffffff", "white"], ["#e4e4e4", "very light grey"], ["#c4c4c4", "light grey"], ["#9a9a9a", "grey"], ["#6e6e6e", "dark grey"], ["#4a4a4a", "very dark grey"], ["#2a2a2a", "almost black"], ["#000000", "black"]],
  [["#ffe0c8", "cream"], ["#f5c6a0", "light skin"], ["#e8a87c", "skin"], ["#c98457", "light brown"], ["#a0623a", "brown"], ["#7a4a2a", "dark brown"], ["#5a3420", "very dark brown"], ["#3b2215", "black brown"]],
  [["#ffd6e0", "very light pink"], ["#ff99aa", "light pink"], ["#ff3881", "pink"], ["#de107f", "dark pink"], ["#ff4500", "orange red"], ["#e50000", "red"], ["#be0039", "dark red"], ["#6d001a", "very dark red"]],
  [["#fff8b8", "very light yellow"], ["#ffe066", "light yellow"], ["#ffd635", "yellow"], ["#ffb800", "gold"], ["#ffa800", "light orange"], ["#ff8c00", "orange"], ["#d46a00", "dark orange"], ["#8a4b00", "very dark orange"]],
  [["#e0ffc0", "very light green"], ["#b8f28a", "light green"], ["#7eed56", "bright green"], ["#3fc63c", "green"], ["#00cc78", "mint green"], ["#00a368", "sea green"], ["#1f7a3a", "dark green"], ["#0f4d2a", "very dark green"]],
  [["#c8fff8", "very light teal"], ["#8ff0e8", "light teal"], ["#51e9f4", "cyan"], ["#00ccc0", "teal"], ["#009eaa", "dark cyan"], ["#00756f", "dark teal"], ["#00525a", "very dark teal"], ["#003840", "black teal"]],
  [["#d8e8ff", "very light blue"], ["#94b3ff", "light blue"], ["#6aa8ff", "sky blue"], ["#3690ea", "blue"], ["#2450a4", "dark blue"], ["#1a3a7a", "very dark blue"], ["#493ac1", "indigo"], ["#0e1a4a", "navy"]],
  [["#f2d8ff", "very light purple"], ["#e4abff", "light purple"], ["#c38cff", "lilac"], ["#6a5cff", "violet"], ["#b44ac0", "purple"], ["#811e9f", "dark purple"], ["#5a1478", "very dark purple"], ["#3a0c50", "black purple"]],
];

export const PALETTE: Paint[] = FAMILIES.flat().map(([hex, name]) => paint(hex, name));
/** Colours in families of eight, for the colour picker. */
export const PALETTE_ROWS = 8;

/** One symbol per colour in the wall text from the database. */
const CODES = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_";

/** The wall from the database: one symbol per square, row by row; '.' (or anything unknown) is empty. */
export function decodeBoard(text: string | null | undefined): Uint8Array {
  const out = new Uint8Array(SIZE * SIZE).fill(EMPTY);
  if (!text) return out;
  const lookup = new Map([...CODES].map((ch, i) => [ch, i]));
  for (let i = 0; i < Math.min(text.length, out.length); i++) {
    const c = lookup.get(text[i]);
    if (c !== undefined) out[i] = c;
  }
  return out;
}

/** Changes from the database: "x.y.c" items split by ","; an empty c is a cleared square. Applied in order. */
export function applyChanges(board: Uint8Array, changes: string): number {
  if (!changes) return 0;
  let n = 0;
  for (const item of changes.split(",")) {
    const [xs, ys, cs] = item.split(".");
    const x = Number(xs), y = Number(ys);
    if (!inWall(x, y)) continue;
    const c = cs === "" || cs === undefined ? EMPTY : Number(cs);
    if (c !== EMPTY && !(Number.isInteger(c) && c >= 0 && c < PALETTE.length)) continue;
    board[y * SIZE + x] = c;
    n++;
  }
  return n;
}

export function inWall(x: number, y: number) {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < SIZE && y < SIZE;
}

/** How many squares have a colour. */
export function filled(board: Uint8Array) {
  let n = 0;
  for (const c of board) if (c !== EMPTY) n++;
  return n;
}

function lin(v: number) {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** A colour in OKLab, where distances match how different colours look to people. */
export function oklab(r: number, g: number, b: number): [number, number, number] {
  const R = lin(r), G = lin(g), B = lin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

const PALETTE_LAB = PALETTE.map((p) => oklab(...p.rgb));

/** The nearest of the wall's colours, as people see colour (OKLab distance). */
export function nearestPaint(r: number, g: number, b: number): number {
  const [L, A, B] = oklab(r, g, b);
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < PALETTE_LAB.length; i++) {
    const [l2, a2, b2] = PALETTE_LAB[i];
    // Hue counts double, so very dark greys stay grey and do not turn navy or brown.
    const d = (L - l2) ** 2 + 4 * ((A - a2) ** 2 + (B - b2) ** 2);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/**
 * A guide: a small picture in the wall's colours that only you see on top of the wall.
 * cells holds a colour for each square, or -1 where the guide is see-through.
 */
export type Guide = {
  w: number;
  h: number;
  x: number;
  y: number;
  cells: number[];
};

/**
 * Turns the pixels of an already small image (RGBA, w x h) into a guide.
 * With dither, the rounding error of each square goes on to its neighbours (Floyd–Steinberg),
 * which keeps soft shades, like skin and sky, closer to the photo.
 */
export function guideFromPixels(data: ArrayLike<number>, w: number, h: number, dither = false): Guide {
  const cells: number[] = new Array(w * h);
  const buf = new Float32Array(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    buf[i * 3] = data[i * 4];
    buf[i * 3 + 1] = data[i * 4 + 1];
    buf[i * 3 + 2] = data[i * 4 + 2];
  }
  const spread = (i: number, er: number, eg: number, eb: number, f: number) => {
    buf[i * 3] += er * f;
    buf[i * 3 + 1] += eg * f;
    buf[i * 3 + 2] += eb * f;
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (data[i * 4 + 3] < 128) {
        cells[i] = -1;
        continue;
      }
      const r = Math.min(255, Math.max(0, buf[i * 3]));
      const g = Math.min(255, Math.max(0, buf[i * 3 + 1]));
      const b = Math.min(255, Math.max(0, buf[i * 3 + 2]));
      const c = nearestPaint(r, g, b);
      cells[i] = c;
      if (!dither) continue;
      const [pr, pg, pb] = PALETTE[c].rgb;
      const er = r - pr, eg = g - pg, eb = b - pb;
      if (x + 1 < w) spread(i + 1, er, eg, eb, 7 / 16);
      if (y + 1 < h) {
        if (x > 0) spread(i + w - 1, er, eg, eb, 3 / 16);
        spread(i + w, er, eg, eb, 5 / 16);
        if (x + 1 < w) spread(i + w + 1, er, eg, eb, 1 / 16);
      }
    }
  return { w, h, x: Math.max(0, Math.floor((SIZE - w) / 2)), y: Math.max(0, Math.floor((SIZE - h) / 2)), cells };
}

/** The guide's colour at a square of the wall, or -1. */
export function guideAt(g: Guide | null, x: number, y: number): number {
  if (!g) return -1;
  const gx = x - g.x,
    gy = y - g.y;
  if (gx < 0 || gy < 0 || gx >= g.w || gy >= g.h) return -1;
  return g.cells[gy * g.w + gx] ?? -1;
}

/** Keeps a guide on the wall. */
export function clampGuide(g: Guide): Guide {
  return {
    ...g,
    x: Math.min(Math.max(0, g.x), Math.max(0, SIZE - g.w)),
    y: Math.min(Math.max(0, g.y), Math.max(0, SIZE - g.h)),
  };
}

/** Squares where the wall is not yet what the guide wants. */
export function guideLeft(g: Guide | null, board: Uint8Array): number {
  if (!g) return 0;
  let n = 0;
  for (let gy = 0; gy < g.h; gy++)
    for (let gx = 0; gx < g.w; gx++) {
      const c = g.cells[gy * g.w + gx];
      const x = g.x + gx,
        y = g.y + gy;
      if (c >= 0 && inWall(x, y) && board[y * SIZE + x] !== c) n++;
    }
  return n;
}

/**
 * Guide squares that were right once (the wall had the guide's colour) and now have another colour:
 * someone changed your picture. `done` holds the wall squares (y * SIZE + x) that were right before.
 * Returns the damaged wall squares and adds the squares that are right now to `done`.
 */
export function guideDamage(g: Guide | null, board: Uint8Array, done: Set<number>): Set<number> {
  const out = new Set<number>();
  if (!g) return out;
  for (let gy = 0; gy < g.h; gy++)
    for (let gx = 0; gx < g.w; gx++) {
      const c = g.cells[gy * g.w + gx];
      const x = g.x + gx,
        y = g.y + gy;
      if (c < 0 || !inWall(x, y)) continue;
      const i = y * SIZE + x;
      if (board[i] === c) done.add(i);
      else if (done.has(i)) out.add(i);
    }
  return out;
}

/** The nearest square (to `from`, or to the guide's top left) where the wall is not yet what the guide wants. */
export function nextGuideSquare(g: Guide | null, board: Uint8Array, from: { x: number; y: number } | null): { x: number; y: number } | null {
  if (!g) return null;
  const fx = from?.x ?? g.x,
    fy = from?.y ?? g.y;
  let best: { x: number; y: number } | null = null;
  let bestD = Infinity;
  for (let gy = 0; gy < g.h; gy++)
    for (let gx = 0; gx < g.w; gx++) {
      const c = g.cells[gy * g.w + gx];
      const x = g.x + gx,
        y = g.y + gy;
      if (c < 0 || !inWall(x, y) || board[y * SIZE + x] === c) continue;
      if (from && x === from.x && y === from.y) continue;
      const d = (x - fx) ** 2 + (y - fy) ** 2 * 1.01;
      if (d < bestD) {
        bestD = d;
        best = { x, y };
      }
    }
  return best;
}

/** A guide as short text for this device's storage, and back. */
export function packGuide(g: Guide): string {
  return JSON.stringify({
    w: g.w,
    h: g.h,
    x: g.x,
    y: g.y,
    c: g.cells.map((c) => (c < 0 ? "." : CODES[c])).join(""),
  });
}

export function unpackGuide(s: string | null): Guide | null {
  if (!s) return null;
  try {
    const v = JSON.parse(s) as {
      w: number;
      h: number;
      x: number;
      y: number;
      c: string;
    };
    if (!Number.isInteger(v.w) || !Number.isInteger(v.h) || v.w < 1 || v.h < 1 || v.w > SIZE || v.h > SIZE) return null;
    if (typeof v.c !== "string" || v.c.length !== v.w * v.h) return null;
    return clampGuide({
      w: v.w,
      h: v.h,
      x: Number(v.x) || 0,
      y: Number(v.y) || 0,
      cells: [...v.c].map((ch) => CODES.indexOf(ch)),
    });
  } catch {
    return null;
  }
}
