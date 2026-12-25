import PIECES from "./paintedPieces.json";

/**
 * The painted sets of the Market: not pixels, but digital paintings. One big picture is cut into a banner and a card,
 * and every part of it that moves is its own layer (public/market/1/<id>/<n>.webp). Where a layer stands and how it
 * moves is in layers.json beside it, in units of a stage that is 960 wide (416 for a frame). Only the colours are in
 * paintedPieces.json, so a page that shows no painting loads nothing of it.
 * When a picture changes, its folder gets a new number, because browsers keep the files (next.config.mjs).
 */
export type Move = {
  /** From side to side: [x, y, seconds, start]. */
  sway?: number[];
  /** Lighter and darker: [least, seconds, start]. */
  glow?: number[];
  /** Across the picture: [from, to, seconds, seconds away, up or down, start]. */
  fly?: number[];
  /** A tile that goes on and on, in units a second: [x, y]; `drift`: [x, seconds]. */
  run?: number[];
  drift?: number[];
  /** Rows that lean, more and more to the free end: [how far, seconds, waves, 1 = the lower end / -1 = the upper end, where it begins]. */
  reeds?: number[];
  /** Columns that hang and shine one after the other: [up and down, seconds, how wide a wave is, least light, how much they grow]. */
  cloth?: number[];
  /** A jellyfish: it draws its bell together and shoots up: [seconds, up, start, how far its legs swing]. */
  swim?: number[];
  side?: number;
  /** Round a point: [seconds, x, y, only seen above]. */
  spin?: number[];
  /** It swings from a point: [part of a turn, seconds, x, y, start]. */
  rock?: number[];
  /** Wings, or a light that turns: it gets narrow and wide again: [least, seconds, x of its middle, start]. */
  flap?: number[];
};
export type Layer = { file: number; x: number; y: number; w: number; h: number; /** It stands on the ground of the card. */ low?: boolean; /** It only makes lighter. */ light?: boolean; alpha?: number; move?: Move };
export type Piece = { dark?: boolean; /** The colour of a card where its words stand. */ paper?: string; /** The colours behind it, from the top to the ground. */ sky?: string[] };
export type Art = { layers: Layer[]; img: (HTMLImageElement | HTMLCanvasElement)[] };
export const PAINTED = PIECES as Record<string, Piece>;
export const PAINTED_IDS = Object.keys(PAINTED);
export const isPainted = (id: string) => id in PAINTED;

const isFrame = (id: string) => id.startsWith("frame-");
/** The moment that a picture shows while it stands still. */
export const poseOf = (id: string) => (isFrame(id) ? 19 : 31);
export const fileOf = (id: string, name: number | string) => `/market/1/${id}/${typeof name === "number" ? `${name}.webp` : name}`;

const TAU = Math.PI * 2;
const mod = (a: number, n: number) => ((a % n) + n) % n;
const ease = (v: number) => {
  const x = Math.min(1, Math.max(0, v));
  return x * x * (3 - 2 * x);
};

/** One layer at one moment. `W`, `H`: the stage. */
function drawLayer(c: CanvasRenderingContext2D, img: HTMLImageElement | HTMLCanvasElement, l: Layer, t: number, W: number, H: number) {
  const m = l.move ?? {};
  const { h } = l;
  let { x, w } = l;
  let y = l.y + (l.low ? H : 0);
  let a = l.alpha ?? 1;
  const wave = (s: number, p = 0) => Math.sin(TAU * (t / s + p));
  if (m.sway) {
    x += m.sway[0] * wave(m.sway[2], m.sway[3]);
    y += m.sway[1] * wave(m.sway[2] * 0.77, (m.sway[3] ?? 0) + 0.2);
  }
  if (m.glow) a *= m.glow[0] + (1 - m.glow[0]) * (0.5 + 0.5 * wave(m.glow[1], m.glow[2]));
  if (m.fly) {
    const [from, to, way, away, climb, start = 0] = m.fly;
    const u = mod(t + start, way + away) / way;
    if (u > 1) return;
    x = from + (to - from) * u;
    y += climb * u + 5 * Math.sin(u * 14);
  }
  // Strips lie on whole pixels of the screen, so no line shows between them.
  const px = c.getTransform().a;
  const on = (v: number) => Math.round(v * px) / px;
  if (m.flap) {
    const [least, s, mid, p = 0] = m.flap;
    const k = least + (1 - least) * (0.5 + 0.5 * wave(s, p));
    x = mid + (x - mid) * k;
    w *= k;
  }
  c.save();
  c.globalCompositeOperation = l.light ? "screen" : "source-over";
  c.globalAlpha = a;
  if (m.run) {
    const s = m.drift ? m.drift[0] * wave(m.drift[1]) : 0;
    for (let i = mod(t * m.run[0], w) - w + s - 40; i < W; i += w) for (let j = mod(t * m.run[1], h) - h; j < H; j += h) c.drawImage(img, i, j, w, h);
  } else if (m.reeds) {
    const [far, s, waves, end, hold = 0] = m.reeds;
    const n = Math.ceil(h / 3);
    const sy = img.height / n;
    for (let i = 0; i < n; i++) {
      const v = Math.max(0, ((end > 0 ? i / n : 1 - i / n) - hold) / (1 - hold));
      const top = on(y + (i * h) / n);
      c.drawImage(img, 0, i * sy, img.width, sy, x + far * v ** 1.4 * Math.sin(TAU * (t / s - v * waves)), top, w, on(y + ((i + 1) * h) / n) - top);
    }
  } else if (m.cloth) {
    const [up, s, long, low, grow = 0.1] = m.cloth;
    const n = Math.ceil(w / 4);
    const sx = img.width / n;
    for (let i = 0; i < n; i++) {
      const u = (i * w) / n / long;
      const k = 1 + grow * Math.sin(TAU * (t / (s * 0.7) + u * 0.8));
      const left = on(x + (i * w) / n);
      c.globalAlpha = a * (low + (1 - low) * (0.5 + 0.3 * Math.sin(TAU * (t / s - u)) + 0.2 * Math.sin(TAU * (t / (s * 0.43) + u * 2.7))));
      c.drawImage(img, i * sx, 0, sx, img.height, left, y + up * Math.sin(TAU * (t / (s * 1.3) + u * 0.6)) - h * (k - 1), on(x + ((i + 1) * w) / n) - left, h * k);
    }
  } else if (m.swim) {
    const [s, up, p = 0, legs = 0] = m.swim;
    const u = mod(t / s + p, 1);
    const q = u < 0.34 ? ease(u / 0.34) : 1 - ease((u - 0.34) / 0.66);
    const b = mod(u - 0.16, 1);
    const lift = b < 0.4 ? ease(b / 0.4) : 1 - ease((b - 0.4) / 0.6);
    const mid = x + w / 2 + (m.side ?? 0) * Math.sin(TAU * (t / (s * 3.1) + p));
    const top = y - up * lift;
    if (!legs) {
      const [kx, ky] = [1 - 0.13 * q, 1 + 0.09 * q];
      c.drawImage(img, mid - (w * kx) / 2, top + h * (1 - ky) * 0.6, w * kx, h * ky);
    } else {
      // The legs come a little later than the bell.
      const n = Math.ceil(h / 3);
      const sy = img.height / n;
      const row = (h / n) * (1 - 0.07 * lift);
      for (let i = 0; i < n; i++) {
        const v = i / n;
        const k = 1 - 0.13 * q * (1 - v) + 0.16 * v * Math.sin(TAU * (u - v * 0.7));
        const at = on(top + i * row);
        c.drawImage(img, 0, i * sy, img.width, sy, mid - (w * k) / 2 + legs * v ** 1.3 * Math.sin(TAU * (t / (s * 1.6) - v * 1.1) + p * 9), at, w * k, on(top + (i + 1) * row) - at);
      }
    }
  } else if (m.spin) {
    const [s, cx, cy, above] = m.spin;
    if (above) c.globalAlpha = a * ease((Math.cos((TAU * t) / s) + 0.42) / 0.3);
    const from = cy + (l.low ? H : 0);
    c.translate(cx, from);
    c.rotate((TAU * t) / s);
    c.drawImage(img, x - cx, y - from, w, h);
  } else if (m.rock) {
    const [r, s, cx, cy, p = 0] = m.rock;
    const from = cy + (l.low ? H : 0);
    c.translate(cx, from);
    c.rotate(TAU * r * wave(s, p));
    c.drawImage(img, x - cx, y - from, w, h);
  } else c.drawImage(img, x, y, w, h);
  c.restore();
}

/** The place of the stage in a canvas: a card is as high as its box and stands on the ground, the others fill it. */
export function stageOf(id: string, width: number, height: number) {
  if (isFrame(id)) return { W: 416, H: 416, k: width / 416, x: 0, y: 0 };
  if (id.startsWith("card-")) return { W: 960, H: (height * 960) / width, k: width / 960, x: 0, y: 0 };
  const k = Math.max(width / 960, height / 360);
  return { W: 960, H: 360, k, x: Math.round((width - 960 * k) / 2), y: Math.round((height - 360 * k) / 2) };
}
export function paintPiece(c: CanvasRenderingContext2D, id: string, art: Art, t: number) {
  const { W, H, k, x, y } = stageOf(id, c.canvas.width, c.canvas.height);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  c.setTransform(k, 0, 0, k, x, y);
  c.imageSmoothingQuality = "high";
  art.layers.forEach((l, i) => drawLayer(c, art.img[i], l, t, W, H));
}

const kept = new Map<string, Promise<HTMLImageElement>>();
/** A picture, asked for once. One that didn't come is asked for again the next time. */
function picture(src: string): Promise<HTMLImageElement> {
  const old = kept.get(src);
  if (old) return old;
  const img = new Image();
  img.src = src;
  const p = img.decode().then(() => img);
  kept.set(src, p);
  p.catch(() => kept.delete(src));
  return p;
}
const arts = new Map<string, Promise<Art>>();
/** Everything a painting needs to move. */
export function artOf(id: string): Promise<Art> {
  const old = arts.get(id);
  if (old) return old;
  const p = fetch(fileOf(id, "layers.json"))
    .then((r) => (r.ok ? (r.json() as Promise<Layer[]>) : Promise.reject(new Error(id))))
    .then(async (layers) => ({ layers, img: await Promise.all(layers.map((l) => picture(fileOf(id, l.file)))) }));
  arts.set(id, p);
  p.catch(() => arts.delete(id));
  return p;
}
export const stillOf = (id: string) => picture(fileOf(id, "still.webp"));

/**
 * All paintings share one clock, about 30 pictures a second. So a card always fits its banner. It stands still when
 * nothing moves. A device that can't keep up gets half as many, so the rest of the page stays quick.
 */
const moving = new Set<(now: number) => void>();
let frame = 0;
let last = 0;
let before = 0;
let late = 0;
let least = 30;
function turn(now: number) {
  frame = requestAnimationFrame(turn);
  const gap = now - before;
  before = now;
  // A long gap is a tab that was away, not a slow device.
  if (gap < 400) late = Math.max(0, late + (gap > 42 ? 1 : -0.5));
  if (late > 40) least = 62;
  if (now - last < least) return;
  last = now;
  moving.forEach((f) => f(now / 1000));
}
export function onPaint(f: (seconds: number) => void): () => void {
  moving.add(f);
  if (!frame) frame = requestAnimationFrame(turn);
  return () => {
    moving.delete(f);
    if (moving.size) return;
    cancelAnimationFrame(frame);
    frame = 0;
  };
}
