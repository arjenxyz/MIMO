import type { Sky } from "./meadow";

/**
 * The home page's picture: a sky with a hot-air balloon for each word the learner has started,
 * and a pond under it. The menus use the same fish, ducks and water. Everything here is SVG text
 * made of numbers and the colours below; nothing a person typed goes into it.
 */
export type PondLook = {
  sky: [string, string, string];
  hills: [string, string];
  /** Far and near clouds. */
  clouds: [string, string];
  /** Waves behind and in front, then the water from the surface down to the floor. */
  waves: [string, string];
  water: [string, string, string];
  /** The hill far away under water, the sand, and the ground under the sand. */
  deep: string;
  sand: string;
  floor: string;
  /** From the water line up: how high the sun or the moon stands, 0–1. */
  sun: number;
};

export const POND: Record<Sky, PondLook> = {
  morning: {
    sky: ["#2c49dc", "#6f86f4", "#ffd3c2"],
    hills: ["#a4aefa", "#7f90f3"],
    clouds: ["#8b9ef8", "#ffe6dc"],
    waves: ["#b4bffc", "#5872ea"],
    water: ["#3f5be0", "#2c46cb", "#2136ae"],
    deep: "#1b2c93",
    sand: "#ffb9a6",
    floor: "#101a66",
    sun: 0.5,
  },
  day: {
    sky: ["#1c53dc", "#3b78ee", "#d6ebff"],
    hills: ["#8db4fb", "#6a98f5"],
    clouds: ["#86b2fa", "#d8eaff"],
    waves: ["#9cc6ff", "#4a86f3"],
    water: ["#2f66e6", "#2456cf", "#1a40b4"],
    deep: "#17348f",
    sand: "#ffb09c",
    floor: "#0b1f66",
    sun: 0.73,
  },
  evening: {
    sky: ["#1d2a9e", "#5650d2", "#ffab90"],
    hills: ["#7b68dc", "#564ec6"],
    clouds: ["#6f69e0", "#ffc4ae"],
    waves: ["#a795f2", "#4a4fd0"],
    water: ["#3846c8", "#2a38b4", "#1f2c9c"],
    deep: "#192485",
    sand: "#f29a86",
    floor: "#0e1550",
    sun: 0.3,
  },
  night: {
    sky: ["#0a0f42", "#151f70", "#3448b8"],
    hills: ["#2b3da6", "#22318e"],
    clouds: ["#22308c", "#4055c4"],
    waves: ["#5468d6", "#2a3ca2"],
    water: ["#22318e", "#1b2878", "#151f66"],
    deep: "#111a5a",
    sand: "#8d7fc0",
    floor: "#080c34",
    sun: 0.74,
  },
};

const n = (v: number) => String(Math.round(v * 10) / 10);

export type Balloon = { colour: keyof typeof SILK; x: number; y: number; s: number };
const SILK = {
  red: ["#e30a17", "#f4525c", "#b80812"],
  coral: ["#ff8a70", "#ffb09c", "#e0634e"],
  white: ["#ffffff", "#dfe6ff", "#cbd5ff"],
  lime: ["#e9ff5e", "#f4ffa8", "#c4db3b"],
  lilac: ["#a9b7ff", "#cfd7ff", "#8294f5"],
  pink: ["#ffb3c4", "#ffd6df", "#f08aa2"],
};

/** Where the balloons hang, in % of the picture; the first words get the first places. None is behind the greeting. */
export const WIDE_SKY: Balloon[] = [
  { colour: "coral", x: 62, y: 45, s: 0.9 },
  { colour: "lime", x: 94, y: 64, s: 0.52 },
  { colour: "pink", x: 17, y: 69, s: 0.58 },
  { colour: "white", x: 71.5, y: 61, s: 0.5 },
  { colour: "lime", x: 54, y: 36, s: 0.32 },
  { colour: "lilac", x: 86.5, y: 48, s: 0.4 },
  { colour: "coral", x: 5, y: 59, s: 0.34 },
  { colour: "white", x: 38, y: 57, s: 0.28 },
  { colour: "pink", x: 71, y: 29, s: 0.26 },
  { colour: "lime", x: 24, y: 54, s: 0.22 },
  { colour: "lilac", x: 55, y: 66, s: 0.28 },
  { colour: "coral", x: 97, y: 38, s: 0.26 },
  { colour: "white", x: 9.5, y: 80, s: 0.24 },
  { colour: "coral", x: 77.5, y: 41, s: 0.18 },
  { colour: "pink", x: 48, y: 50, s: 0.18 },
  { colour: "lilac", x: 13, y: 51, s: 0.16 },
];
export const TALL_SKY: Balloon[] = [
  { colour: "coral", x: 88, y: 56, s: 0.54 },
  { colour: "lime", x: 66, y: 40, s: 0.28 },
  { colour: "pink", x: 9, y: 53, s: 0.34 },
  { colour: "lilac", x: 49, y: 50, s: 0.24 },
  { colour: "white", x: 94, y: 80, s: 0.26 },
  { colour: "lime", x: 7, y: 78, s: 0.2 },
  { colour: "coral", x: 26, y: 50, s: 0.16 },
  { colour: "pink", x: 74, y: 55, s: 0.16 },
];
/** The balloons of fading words, in % from the left; the third hangs a little higher. */
export const WIDE_FADING = [31, 80.5, 46];
export const TALL_FADING = [27, 67, 47];

export function drawBalloon(colour: Balloon["colour"]): string {
  const [a, b, c] = SILK[colour];
  return `<path d="M-17 62L-10 92M17 62L10 92M0 66V92" stroke="#0b1f66" stroke-width="2"/><path d="M0-62C44-62 62-30 60-2 58 30 30 48 19 66H-19C-30 48-58 30-60-2-62-30-44-62 0-62Z" fill="${a}"/><path d="M0-62C20-62 28-30 27-2 26 30 14 48 9 66H-9C-14 48-26 30-27-2-28-30-20-62 0-62Z" fill="${b}"/><path d="M0-62C44-62 62-30 60-2 58 30 30 48 19 66H9C14 48 42 30 43-2 44-30 30-62 0-62Z" fill="${c}"/><rect x="-14" y="90" width="28" height="20" rx="5" fill="#c04c3c"/><rect x="-16" y="88" width="32" height="6" rx="3" fill="#ffb09c"/>`;
}

/** The balloon of a word that is being forgotten: pale, soft and mended. */
export const FADING_BALLOON = `<g transform="rotate(9)"><path d="M-14 50L-9 86M14 50L9 86" stroke="#5a69b8" stroke-width="2"/><path d="M-6-40C30-50 58-24 52 2 48 22 26 30 26 40 20 52 16 50 17 56H-16C-18 44-44 40-50 12-54-10-36-34-6-40Z" fill="#c3b4de"/><path d="M-6-40C12-42 24-20 22 2 20 26 10 40 8 56H-8C-12 40-24 26-24 6-24-16-16-36-6-40Z" fill="#d9cdec"/><path d="M30-12q12 10 4 22M-38 0q4 14 16 18" fill="none" stroke="#9886bc" stroke-width="3" stroke-linecap="round"/><rect x="-28" y="6" width="17" height="15" rx="2" fill="#a9b7ff" stroke="#9886bc" stroke-width="2" stroke-dasharray="3 3"/><rect x="-13" y="84" width="26" height="18" rx="5" fill="#9886bc"/></g>`;

/** After sunset a word is a star; a fading one has lost its light. */
const STAR = "M0-18C2-6 6-2 18 0 6 2 2 6 0 18-2 6-6 2-18 0-6-2-2-6 0-18Z";
export const WORD_STAR = `<circle r="17" fill="#e9ff5e" opacity=".16"/><path d="${STAR}" fill="#f4ffa8"/>`;
export const FADING_STAR = `<path d="${STAR}" fill="#8f9be6" fill-opacity=".45" stroke="#c3cdff" stroke-width="1.6" stroke-dasharray="3 3" stroke-linejoin="round"/>`;

export const CLOUD = `<rect x="-60" y="-18" width="120" height="36" rx="18"/><circle cx="-18" cy="-20" r="24"/><circle cx="18" cy="-14" r="18"/>`;

const SCALES = { coral: ["#ff8a70", "#e0634e"], lime: ["#e9ff5e", "#c4db3b"], white: ["#ffffff", "#a9b7ff"], pink: ["#ffb3c4", "#f08aa2"] };
export type FishColour = keyof typeof SCALES;
/** A fish that looks to the right, in a 100 × 44 box around 0,0 (from -60,-22). */
export function drawFish(colour: FishColour): string {
  const [a, b] = SCALES[colour];
  return `<path class="pond-tail" d="M-28 0L-54-16V16Z" fill="${b}"/><path d="M-6-15C0-24 12-22 16-14Z" fill="${b}"/><ellipse rx="36" ry="17" fill="${a}"/><path d="M-6-15q14 15 0 30" fill="none" stroke="${b}" stroke-width="5"/><circle cx="22" cy="-4" r="3.4" fill="#0b1f66"/>`;
}

const PETALS = { pink: ["#ffb3c4", "#f08aa2"], coral: ["#ff8a70", "#e0634e"], lime: ["#e9ff5e", "#c4db3b"] };
/** A lily pad, with or without a flower, in a 130 × 88 box (from -65,-62). */
export function drawPad(flower?: keyof typeof PETALS, light = false): string {
  const [c, e] = light ? ["#c4db3b", "#a5bc2a"] : ["#a5bc2a", "#7d9b2f"];
  const pad = `<ellipse cy="8" rx="62" ry="17" fill="#0b1f66" opacity=".22"/><path d="M0 0L58-8A62 17 0 1 1 34-14Z" fill="${e}" transform="translate(0 3)"/><path d="M0 0L58-8A62 17 0 1 1 34-14Z" fill="${c}"/>`;
  return flower ? pad + drawFlower(flower) : pad;
}

/** The flower of a pad, in a 100 × 66 box (from -44,-58). */
export function drawFlower(colour: keyof typeof PETALS): string {
  const [a, b] = PETALS[colour];
  return `<g transform="translate(6 -2) scale(.9)"><path d="M0 0C-40 0-46-22-44-30-24-28-8-14 0 0ZM0 0C40 0 46-22 44-30 24-28 8-14 0 0Z" fill="${b}"/><path d="M0 0C-30-6-32-36-26-46-10-38-2-20 0 0ZM0 0C30-6 32-36 26-46 10-38 2-20 0 0Z" fill="${a}"/><path d="M0 0C-16-16-12-46 0-58 12-46 16-16 0 0Z" fill="#fff"/></g>`;
}

export const DUCK = `<path d="M-34-10C-26-4-20-8-14-10L20-10C28 2 16 12 0 12-20 12-32 4-34-10Z" fill="#fff"/><path d="M-12-6C-4-14 12-12 14-4 8 4-6 6-12-6Z" fill="#cbd5ff"/><path d="M10-8C6-18 8-26 10-30A12 12 0 1 1 28-22C24-16 26-10 22-4Z" fill="#fff"/><path d="M29-32C36-32 38-28 37-26 32-24 28-25 27-27Z" fill="#ff8a70"/><circle cx="22" cy="-32" r="2.6" fill="#0b1f66"/><path d="M12-24q8 5 14-1" stroke="#a5bc2a" stroke-width="4" fill="none"/>`;

export const DRAGONFLY = `<g class="pond-wings"><ellipse cx="-3" cy="-9" rx="6" ry="12" transform="rotate(-24 -3 -9)" fill="#dff0ff" opacity=".85"/><ellipse cx="7" cy="-9" rx="6" ry="12" transform="rotate(20 7 -9)" fill="#bcdcff" opacity=".85"/></g><path d="M-24 6L8 0" stroke="#ff8a70" stroke-width="4.5" stroke-linecap="round"/><path d="M-18 5l1-4M-11 4l1-4" stroke="#c04c3c" stroke-width="2"/><circle cx="12" cy="-1" r="6" fill="#e0634e"/><circle cx="15" cy="-3" r="2.4" fill="#fff"/>`;

/** A water plant that grows up from 0,0; put it in a box 60 wide and `h` high (from -26,-h). */
export function drawWeed(h: number, bend = 14): string {
  const b = bend;
  return `M0 0c${n(-b)} ${n(-h * 0.25)} ${n(b * 1.4)} ${n(-h * 0.45)} 0 ${n(-h * 0.7)} ${n(-b * 0.6)} ${n(-h * 0.12)} 0 ${n(-h * 0.22)} ${n(b * 0.5)} ${n(-h * 0.29)} ${n(b * 1.3)} ${n(h * 0.2)} ${n(b * 1.6)} ${n(h * 0.35)} ${n(b * 0.8)} ${n(h * 0.51)} ${n(-b * 0.8)} ${n(h * 0.2)} ${n(b * 0.6)} ${n(h * 0.3)} ${n(b * 0.7)} ${n(h * 0.48)}Z`;
}

/** Reeds side by side, 20 apart, growing up from y = 0. */
export function drawReeds(heights: number[]): string {
  return heights
    .map(
      (h, i) =>
        `<g class="pond-reed" style="animation-delay:-${n(i * 0.9)}s"><path d="M${i * 20} 0Q${i * 20 + 4} ${n(-h / 2)} ${i * 20} ${-h}" stroke="#17389f" stroke-width="4" fill="none"/><rect x="${i * 20 - 6}" y="${-h - 6}" width="12" height="40" rx="6" fill="#e0634e"/><path d="M${i * 20} 0q-14-46-16-74 20 24 22 74Z" fill="#1c44be"/></g>`,
    )
    .join("");
}

/** Mimo's home, a flower pot turned upside down; it stands on y = 0. */
export const HOUSE = `<path d="M26-128h20v-34h-20z" fill="#e0634e"/><rect x="21" y="-168" width="30" height="10" rx="4" fill="#ffb09c"/><path d="M-46-138Q-46-146-38-146H38Q46-146 47-138L62-30H-62Z" fill="#ff8a70"/><path d="M24-146H38Q46-146 47-138L62-30H36Z" fill="#e0634e"/><rect x="-74" y="-34" width="148" height="44" rx="8" fill="#e0634e"/><rect x="-74" y="-34" width="148" height="9" rx="4.5" fill="#ffb09c"/><path d="M-34 6V-62a22 22 0 0 1 44 0V6Z" fill="#1d30ae"/><path d="M-28 6V-61a16 16 0 0 1 32 0V6Z" fill="#2b44d6"/><circle cx="-2" cy="-30" r="3.4" fill="#e9ff5e"/><circle cx="32" cy="-92" r="15" fill="#c04c3c"/><circle class="pond-glow" cx="32" cy="-92" r="10.5" fill="#e9ff5e"/><path d="M31-103h2v22h-2zM21-93h22v2h-22z" fill="#c04c3c"/><path d="M-10-146V-166" stroke="#7d9b2f" stroke-width="5"/><path d="M-10-164C-36-192-50-176-48-168-34-158-20-158-10-164ZM-10-164C8-192 28-182 28-172 14-160 2-158-10-164Z" fill="#c4db3b"/>`;

export const SHELL = `<path d="M0-34C24-34 34-12 34 4H-34C-34-12-24-34 0-34Z" fill="#ff8a70"/><path d="M0-34V4M-12-31L-20 4M12-31L20 4" stroke="#e0634e" stroke-width="3"/>`;

/** One wave line that repeats every 120, filled down to `h`, so it can slide without a seam. */
export function drawWave(w: number, h: number, tall: number): string {
  let d = `M0 ${h}V${tall}`;
  for (let i = 0; i * 60 <= w; i++) d += `Q${i * 60 + 30} ${i % 2 ? tall * 2 : 0} ${i * 60 + 60} ${tall}`;
  return `${d}V${h}Z`;
}

/** A soft line of hills or sand, filled down to `h`. */
export function drawRidge(w: number, h: number, y: number, tall: number, phase: number, long: number): string {
  let d = `M0 ${h}`;
  for (let x = 0; x <= w + 16; x += 16) d += `L${x} ${n(y + tall * Math.sin(x / long + phase) + tall * 0.35 * Math.sin(x / (long * 0.47) + phase * 2))}`;
  return `${d}V${h}Z`;
}

/** Small stars for the evening and the night, as [x %, y %, size]. The same ones every time. */
const spread = (i: number) => {
  const v = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
export const STARS: [number, number, number][] = Array.from({ length: 54 }, (_, i) => [spread(i) * 100, spread(i + 90) * 66, 1.2 + spread(i + 200) * 1.3]);
