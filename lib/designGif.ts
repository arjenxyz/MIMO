import { GIFEncoder, applyPalette, quantize } from "gifenc";
import type { Pixels } from "./designFit";
import type { ItemKind } from "./market";
import { SHEET } from "./designPrompt";

/** Puts moving pictures together, from the places of a sheet or the moments of a video. Plain pixels, so it can be tested. */

/** The places of a sheet, on a picture of any size, read like a book. A little of every edge is left out: tools like to draw a line there. */
export function places(kind: ItemKind, w: number, h: number): { x: number; y: number; w: number; h: number }[] {
  const { cols, rows } = SHEET[kind];
  const [cw, ch] = [w / cols, h / rows];
  return Array.from({ length: cols * rows }, (_, i) => ({ x: (i % cols) * cw, y: Math.floor(i / cols) * ch, w: cw, h: ch }));
}
export const sheetShape = (kind: ItemKind, w: number, h: number) => Math.abs(w / h / (SHEET[kind].w / SHEET[kind].h) - 1) < 0.07;

export function greys({ data, w, h }: Pixels): Float32Array {
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = 0.3 * data[i * 4] + 0.59 * data[i * 4 + 1] + 0.11 * data[i * 4 + 2];
  return out;
}
/** How different two small grey pictures are, with the second one moved. Big differences count less: they are what moves. */
function apart(a: Float32Array, b: Float32Array, w: number, h: number, dx = 0, dy = 0): number {
  let sum = 0;
  let n = 0;
  const [mx, my] = [Math.abs(dx), Math.abs(dy)];
  for (let y = my; y < h - my; y++)
    for (let x = mx; x < w - mx; x++) {
      sum += Math.min(48, Math.abs(a[y * w + x] - b[(y + dy) * w + x + dx]));
      n++;
    }
  return n ? sum / n : 0;
}
/** Do these places show the same picture? A normal picture has a sky above and a ground below. */
export const alike = (all: Float32Array[], w: number, h: number) => all.slice(1).every((b) => apart(all[0], b, w, h) < 9);
/** A video that ends where it began goes round by itself: its last moment is much nearer to the first than its furthest one. */
export function closes(all: Float32Array[], w: number, h: number): boolean {
  const from = all.map((x) => apart(all[0], x, w, h));
  return from[from.length - 1] <= Math.max(...from) * 0.35;
}
/** Picture tools never draw twice in exactly the same place: how far the second one has slipped. */
export function slip(a: Float32Array, b: Float32Array, w: number, h: number, far: number): { x: number; y: number } {
  let best = { x: 0, y: 0, d: apart(a, b, w, h) - 0.05 };
  for (let y = -far; y <= far; y++)
    for (let x = -far; x <= far; x++) {
      const d = apart(a, b, w, h, x, y);
      if (d < best.d) best = { x, y, d };
    }
  return { x: best.x, y: best.y };
}

/** Forwards and then backwards, without showing the ends two times. */
export const thereAndBack = (n: number) => [...Array(n).keys(), ...Array.from({ length: Math.max(0, n - 2) }, (_, i) => n - 2 - i)];

/** Small differences are only noise: such a pixel keeps the colour it had, so the still parts are really still. */
export function calm(before: Uint8ClampedArray, now: Uint8ClampedArray, noise: number) {
  for (let i = 0; i < now.length; i += 4) {
    const solid = now[i + 3] >= 128;
    if (solid !== before[i + 3] >= 128) continue;
    if (!solid || Math.abs(now[i] - before[i]) + Math.abs(now[i + 1] - before[i + 1]) + Math.abs(now[i + 2] - before[i + 2]) <= noise) for (let k = 0; k < 4; k++) now[i + k] = before[i + k];
  }
}

/** The GIF. `clear`: it has empty parts, so every step stands alone; otherwise only what changed is written. */
export function gif(steps: Uint8ClampedArray[], w: number, h: number, delay: number, colours: number, clear: boolean): Uint8Array {
  // One palette for all steps, made from some pixels of each.
  const every = Math.max(1, Math.floor((steps.length * w * h) / 160_000));
  const some: number[] = [];
  steps.forEach((s, n) => {
    for (let i = n % every; i < w * h; i += every) if (s[i * 4 + 3] >= 128) some.push(s[i * 4], s[i * 4 + 1], s[i * 4 + 2], 255);
  });
  const palette = quantize(new Uint8ClampedArray(some.length ? some : [0, 0, 0, 255]), colours - 1, { format: "rgb565" }).map((c) => c.slice(0, 3));
  const nothing = palette.length;
  const table = [...palette, [0, 0, 0]];
  const out = GIFEncoder();
  steps.forEach((s, n) => {
    const index = applyPalette(s, palette, "rgb565");
    const before = n && !clear ? steps[n - 1] : null;
    for (let i = 0; i < index.length; i++) {
      const at = i * 4;
      if (s[at + 3] < 128 || (before && s[at] === before[at] && s[at + 1] === before[at + 1] && s[at + 2] === before[at + 2])) index[i] = nothing;
    }
    out.writeFrame(index, w, h, { palette: n ? undefined : table, delay, transparent: true, transparentIndex: nothing, dispose: clear ? 2 : 1, repeat: 0 });
  });
  out.finish();
  return out.bytes();
}
