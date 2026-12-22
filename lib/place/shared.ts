/**
 * The pixel wall: one shared picture that everybody draws on, one pixel at a time.
 * These helpers have no React and no network, so they are easy to test.
 */

/** The wall is SIZE x SIZE pixels. The database uses the same number. */
export const SIZE = 64;
/** The most pixels you can keep in your hand. */
export const MAX_PIXELS = 20;
/** Pixels for one right answer. */
export const PIXELS_PER_ANSWER = 2;
/** Seconds between two pixels. */
export const COOLDOWN_S = 3;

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

/** The 16 colours, with their English names. The order is kept in the database, so never change it. */
export const PALETTE: Paint[] = [
  paint("#ffffff", "white"),
  paint("#d4d7d9", "light grey"),
  paint("#898d90", "grey"),
  paint("#222222", "black"),
  paint("#ff99aa", "pink"),
  paint("#e50000", "red"),
  paint("#ff8c00", "orange"),
  paint("#9c6926", "brown"),
  paint("#ffd635", "yellow"),
  paint("#7eed56", "light green"),
  paint("#00a368", "green"),
  paint("#51e9f4", "light blue"),
  paint("#3690ea", "blue"),
  paint("#2450a4", "dark blue"),
  paint("#811e9f", "purple"),
  paint("#e4ab7d", "light brown"),
];

const HEX = "0123456789abcdef";

/** The wall from the database: 4096 characters, row by row; 0–f is a colour, anything else is empty. */
export function decodeBoard(text: string | null | undefined): Uint8Array {
  const out = new Uint8Array(SIZE * SIZE).fill(EMPTY);
  if (!text) return out;
  for (let i = 0; i < Math.min(text.length, out.length); i++) {
    const c = HEX.indexOf(text[i]);
    if (c >= 0) out[i] = c;
  }
  return out;
}

export function inWall(x: number, y: number) {
  return (
    Number.isInteger(x) &&
    Number.isInteger(y) &&
    x >= 0 &&
    y >= 0 &&
    x < SIZE &&
    y < SIZE
  );
}

/** How many squares have a colour. */
export function filled(board: Uint8Array) {
  let n = 0;
  for (const c of board) if (c !== EMPTY) n++;
  return n;
}

/** The nearest of the 16 colours, by how different they look to people (the "redmean" distance). */
export function nearestPaint(r: number, g: number, b: number): number {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < PALETTE.length; i++) {
    const [pr, pg, pb] = PALETTE[i].rgb;
    const rm = (r + pr) / 2;
    const dr = r - pr,
      dg = g - pg,
      db = b - pb;
    const d =
      (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/**
 * A guide: a small picture in the 16 colours that only you see on top of the wall.
 * cells holds a colour for each square, or -1 where the guide is see-through.
 */
export type Guide = {
  w: number;
  h: number;
  x: number;
  y: number;
  cells: number[];
};

/** Turns the pixels of an already small image (RGBA, w x h) into a guide. */
export function guideFromPixels(
  data: ArrayLike<number>,
  w: number,
  h: number,
): Guide {
  const cells: number[] = new Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const a = data[i * 4 + 3];
    cells[i] =
      a < 128
        ? -1
        : nearestPaint(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
  }
  return {
    w,
    h,
    x: Math.max(0, Math.floor((SIZE - w) / 2)),
    y: Math.max(0, Math.floor((SIZE - h) / 2)),
    cells,
  };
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
export function guideDamage(
  g: Guide | null,
  board: Uint8Array,
  done: Set<number>,
): Set<number> {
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
export function nextGuideSquare(
  g: Guide | null,
  board: Uint8Array,
  from: { x: number; y: number } | null,
): { x: number; y: number } | null {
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
    c: g.cells.map((c) => (c < 0 ? "." : HEX[c])).join(""),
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
    if (
      !Number.isInteger(v.w) ||
      !Number.isInteger(v.h) ||
      v.w < 1 ||
      v.h < 1 ||
      v.w > SIZE ||
      v.h > SIZE
    )
      return null;
    if (typeof v.c !== "string" || v.c.length !== v.w * v.h) return null;
    return clampGuide({
      w: v.w,
      h: v.h,
      x: Number(v.x) || 0,
      y: Number(v.y) || 0,
      cells: [...v.c].map((ch) => HEX.indexOf(ch)),
    });
  } catch {
    return null;
  }
}
