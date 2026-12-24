import { PAL_COLORS, palFrame, type Pose } from "./pixelPal";
import type { Sky } from "./meadow";

/**
 * A pixel picture for the top of The Dock's channels: a reader and Mimo on a hill, under big clouds.
 * Everything is drawn from our own numbers and letters; one letter is one pixel.
 */
export const HILL_H = 71;

const READER_COLORS: Record<string, string> = {
  O: "#2b1b3d", // outline
  H: "#5b3a86", // hair
  h: "#8059b3", // light on the hair
  D: "#432a68", // hair in the shade
  F: "#f8cfae", // skin
  f: "#e3a585",
  P: "#ff8a70", // cheeks
  C: "#ff8a70", // hoodie
  c: "#d9604c",
  T: "#ffb09c", // light on the hoodie
  N: "#3a55c9", // trousers
  n: "#273b98",
  W: "#ffffff",
  w: "#b9c6ea", // lines in the book
  L: "#e9ff5e", // sprout, book cover
  G: "#a5bc2a",
};
const HEAD = [
  "............LLL..LL...........",
  ".............LLGLL............",
  "............OOOGOOO...........",
  "..........OOhhhhHHHOO.........",
  ".........OhhhhHHHHHHHO........",
  "........OhhhHHHHHHHHHHO.......",
  "........OhHHHHHHHHHHHHDO......",
  "........OHHHHHHHHHHHHHDO......",
  "........OHFHHFHHHHHHHHDDO.....",
  "........OFFFFFFHHfFHHHDDO.....",
];
const FACE = {
  open: [".........OFFOFFFFFfFHHHDDO.....", ".........OFFOFFFFFfFHHHDDO.....", "........OFFFFPPFFFFHHHHDDO....."],
  shut: [".........OFFFFFFFFfFHHHDDO.....", ".........OOOFFFFFFfFHHHDDO.....", "........OFFFFPPFFFFHHHHDDO....."],
};
const NECK = [".........OFFFPPFFFHHHHHDDO.....", ".........OFOOFFFFfHHHHDDO......", "..........OfffffffHHHHDDO......", "...........OOOfffOHHDDDO......."];
const BODY = [
  "............OTTTCCOOOOO.......",
  "...........OTTCCCCCCCccO......",
  "..........OTTCCCCCCCCCccO.....",
  ".........OTTCOCCCCCCCCccO.....",
  "WWWW.WWWWOTCCOCCCCCCCCcccO....",
  "WwwWWWwwWOTCCOCCCCCCCCcccO....",
  "WWWWOWWWWOCCCOCCCCCCCCcccO....",
  "WwwWOWwwWFOCCOCCCCCCCCcccO....",
  "WWWWOWWWWFFOOCCCCCCCCccccO....",
  "LLLLOLLLLFFOCCCCCCCCccccO.....",
  "...OOONNNNNNNNOOOCCccccOO.....",
  "..ONNNNNNNNNNNNNNOOOOOnnO.....",
  ".ONNNNNNOOOONNNNNNNNNnnnO.....",
  "OWWOONNNNNNNOOONNNNNnnnO......",
  "OWWWWOOOOONNNNNOOOOOOOO.......",
  ".OOOOO....OOWWWWO.............",
];

/** A number from 0 to 1 that is always the same for the same place. */
const spot = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

export type HillLook = {
  sky: string[];
  cloud: [string, string, string];
  far: string;
  grass: [string, string, string, string];
  veil?: string;
  /** Stars and fireflies. */
  stars?: boolean;
  /** Small things in the air: petals and leaves fall, lights go up. */
  fall?: { colours: string[]; way: "down" | "up" };
};
type Look = HillLook;
const DAY_GRASS: Look["grass"] = ["#a9d65c", "#6fb548", "#57a03f", "#418737"];
const LOOKS: Record<Sky, Look> = {
  morning: { sky: ["#2f66e6", "#5b8ff5", "#92b8fb", "#ffd9c9"], cloud: ["#ffffff", "#ffe6dc", "#f9c9bd"], far: "#8fcf9a", grass: DAY_GRASS },
  day: { sky: ["#1d55dc", "#2f6cea", "#4f8df5", "#7db0fb"], cloud: ["#ffffff", "#dcebff", "#b4d2fb"], far: "#86cf9d", grass: DAY_GRASS },
  evening: { sky: ["#2b2f9e", "#5a48b8", "#a868b6", "#ff9c84"], cloud: ["#ffc9b8", "#e79bb0", "#b57bb8"], far: "#5b7fa0", grass: ["#8fb765", "#558a52", "#437649", "#336140"] },
  night: { sky: ["#0b1650", "#13226b", "#1c2f86", "#2a429f"], cloud: ["#5569b8", "#4157a6", "#334792"], far: "#24427d", grass: ["#4d8a72", "#2f6560", "#265653", "#1c4448"], veil: "rgba(16,26,96,.26)" },
};

/** The colour over the picture, for a phone with a notch. */
export const HILL_SKY = { morning: LOOKS.morning.sky[0], day: LOOKS.day.sky[0], evening: LOOKS.evening.sky[0], night: LOOKS.night.sky[0] };

/** Puffs of the big cloud: across, down, how big. The right end is 0 so it stays beside the hill on every width. */
const PUFFS: [number, number, number][] = [
  [-128, 66, 20], [-112, 60, 15], [-98, 52, 11], [-84, 47, 12], [-70, 42, 10], [-57, 46, 13], [-44, 38, 9], [-34, 34, 9], [-22, 32, 11], [-8, 30, 8], [4, 34, 13],
];

/** Paints one picture. `w` is the width in pixels of the drawing, `tick` counts up. */
export function paintHill(c: CanvasRenderingContext2D, { w, sky, tick, hat, look: own }: { w: number; sky: Sky; tick: number; hat?: Pose["hat"]; look?: HillLook }) {
  const look = own ?? LOOKS[sky];
  const dark = own ? Boolean(own.stars) : sky === "evening" || sky === "night";
  const night = sky === "night";
  const px = (x: number, y: number, colour: string, wide = 1, tall = 1) => {
    c.fillStyle = colour;
    c.fillRect(Math.round(x), Math.round(y), wide, tall);
  };
  const rows = (art: string[], x: number, y: number, colours: Record<string, string>) =>
    art.forEach((row, j) => [...row].forEach((l, i) => l !== "." && px(x + i, y + j, colours[l])));

  // Sky in four bands with a rough edge between them.
  for (let y = 0; y < HILL_H; y++) {
    // The edges are under the name and its line, so the words stay easy to read.
    const band = y < 25 ? 0 : y < 34 ? 1 : y < 44 ? 2 : 3;
    const edge = y === 23 || y === 24 || y === 32 || y === 33 || y === 42 || y === 43;
    px(0, y, look.sky[band], w);
    if (edge) for (let x = (y % 2) * 2; x < w; x += 4) px(x, y, look.sky[band + 1], 2);
  }
  // Stars, but none behind the name.
  if (dark) for (let i = 0; i < 26; i++) if ((tick + i * 7) % 50 > 5 && (spot(i, 2) * 36 > 27 || spot(i, 1) * w > 84)) px(spot(i, 1) * w, spot(i, 2) * 36, i % 4 ? "#aebdf5" : "#f4ffa8");

  // The big cloud grows and moves very slowly.
  const drift = Math.sin(tick / 70) * 3;
  const inside = (x: number, y: number, grow: number, low: number) => PUFFS.some(([a, b, r]) => (x - (w + a + drift)) ** 2 + (y - b - low) ** 2 < (r - grow) ** 2);
  for (let y = 14; y < HILL_H; y++)
    for (let x = 0; x < w; x++) if (inside(x, y, 0, 0) || inside(x, y, -2, 14)) px(x, y, inside(x, y, 1, 13) ? look.cloud[2] : inside(x, y, 1, 4) ? look.cloud[1] : look.cloud[0]);
  // A small one passes by.
  const small = ((tick * 0.12 + 20) % (w + 60)) - 30;
  for (const [a, b, l] of [[5, 0, 5], [2, 1, 11], [0, 2, 17], [-3, 3, 22]]) px(small + a, 30 + b, look.cloud[b === 3 ? 1 : 0], l);

  // The hill, light on its edge.
  const top = (x: number) => {
    const t = (x + 10) / (w + 10);
    return Math.round(66 - 27 * Math.sin(Math.min(1, t) * 1.45) ** 1.6);
  };
  for (let x = 0; x < w; x++) {
    const back = Math.round(63 - 6 * Math.sin(x / 26 + 0.6) - 2 * Math.sin(x / 9));
    px(x, back, look.far, 1, HILL_H - back);
  }
  for (let x = 0; x < w; x++) {
    const y0 = top(x);
    for (let y = y0; y < HILL_H; y++) {
      const deep = y - y0;
      const patch = Math.sin(x / 7 + y / 2.6) + Math.sin(x / 13 - y / 4);
      px(x, y, deep < 2 || (deep === 2 && x % 3) ? look.grass[0] : patch > 1.15 ? look.grass[1] : patch < -1.2 ? look.grass[3] : look.grass[2]);
    }
    // Blades on the edge bend in the wind.
    if (spot(x, 9) > 0.72) px(x + (Math.sin(tick / 6 + x / 8) > 0.3 ? 1 : 0), y0 - 1, look.grass[0]);
  }
  for (let i = 0; i < 60; i++) {
    const x = Math.floor(spot(i, 5) * w);
    const y = top(x) + 5 + Math.floor(spot(i, 6) * 26);
    if (y < HILL_H - 1) px(x, y, ["#ffe08a", "#ffffff", "#ffb3c4"][i % 3], i % 4 ? 1 : 2);
  }

  // The blanket: leaning squares in lime and white.
  const right = w - 3;
  const bx = right - 66;
  for (let j = 0; j < 14; j++)
    for (let i = 0; i < 62; i++) {
      const x = bx + i + Math.round((13 - j) * 0.55);
      const edge = j === 13 || i === 0 || i === 61;
      const a = Math.floor(i / 6) % 2;
      const b = Math.floor(j / 3.5) % 2;
      px(x, 56 + j, edge ? "#c9d8f5" : a && b ? "#ff8a70" : a || b ? "#ffc2b3" : "#ffffff");
    }

  // Mimo listens; the reader breathes, blinks and turns a page now and then.
  const mimo = palFrame({ act: night ? "sleep" : "stand", tick, hat });
  px(right - 57, 65, "#c4685a", 15, 2);
  rows(mimo, right - 64, 45, PAL_COLORS);
  const shut = night || tick % 34 === 12;
  const down = tick % 18 < 7 ? 1 : 0;
  const rx = right - 34;
  px(rx + 1, 66, "#c4685a", 25, 2);
  rows(BODY, rx, 51, READER_COLORS);
  const blow = Math.sin(tick / 5) > 0.35;
  const head = [...HEAD.map((r) => r), ...FACE[shut ? "shut" : "open"], ...NECK];
  rows(head, rx, 34 + down, READER_COLORS);
  // The ends of the hair move in the wind.
  px(rx + 24, 47 + down, READER_COLORS.O, blow ? 2 : 1);
  if (blow) px(rx + 24, 46 + down, READER_COLORS.D);
  const turn = tick % 60;
  if (!night && turn < 6) px(rx + 7 - turn, 53 - Math.round(Math.sin((turn / 5) * 3.14) * 2), "#ffffff", 2, 4);

  if (look.veil) px(0, 0, look.veil, w, HILL_H);
  if (look.fall)
    for (let i = 0; i < 16; i++) {
      const gone = (tick * (0.25 + spot(i, 21) * 0.3) + spot(i, 22) * HILL_H) % HILL_H;
      const y = look.fall.way === "down" ? gone : HILL_H - 1 - gone;
      const x = (spot(i, 23) * w + Math.sin(tick / 11 + i) * 4 + w) % w;
      // Not behind the name.
      if (y > 26) px(x, y, look.fall.colours[i % look.fall.colours.length], i % 3 && look.fall.way === "down" ? 2 : 1);
    }
  if (dark)
    // Fireflies.
    for (let i = 0; i < 7; i++) if ((tick + i * 9) % 30 > 9) px(spot(i, 12) * w + Math.sin(tick / 9 + i) * 3, 44 + spot(i, 13) * 20 + Math.cos(tick / 7 + i) * 2, "#e9ff5e");
}
