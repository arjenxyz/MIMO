import type { DockPicture } from "./dockPictures";
import { pixelFrame, pixelStrips, type PixelLook, type PixelName } from "./pixelFriends";
import { HILL_H, spot } from "./pixelHill";

/**
 * More pictures for the top of The Dock's channels, next to the hill and the pier. All drawn from our own numbers:
 * one step is one pixel, the picture is 71 high and as wide as its box, and everything is placed from the right.
 * The name stands over the upper left, so nothing bright is drawn in the first 25 rows there.
 */
const H = HILL_H;
type Rgb = string;
const mod = (n: number, m: number) => ((n % m) + m) % m;
export type Pen = {
  w: number;
  /** A box of one colour. */
  p: (x: number, y: number, colour: Rgb, wide?: number, tall?: number) => void;
  disc: (x: number, y: number, r: number, colour: Rgb, from?: number, to?: number) => void;
  art: (rows: string[], x: number, y: number, colours: Record<string, Rgb>) => void;
  /** Mimo or a friend, with its feet at `foot` and its left side at `x`. */
  who: (name: PixelName, x: number, foot: number, tick: number, act?: PixelLook["act"], flip?: boolean) => void;
};
export type Scene = {
  id: DockPicture | `banner-${string}` | `bot-${string}` | `room-${string}`;
  /** Four bands of the sky, or of the wall inside. The first two are behind the name. */
  sky: [Rgb, Rgb, Rgb, Rgb];
  /** What stands still: painted once. */
  back: (g: Pen) => void;
  /** What moves. */
  live: (g: Pen, tick: number) => void;
};

export function pen(c: CanvasRenderingContext2D, w: number): Pen {
  const p: Pen["p"] = (x, y, colour, wide = 1, tall = 1) => {
    if (wide < 1 || tall < 1) return;
    c.fillStyle = colour;
    c.fillRect(Math.round(x), Math.round(y), Math.round(wide), Math.round(tall));
  };
  return {
    w,
    p,
    disc(x, y, r, colour, from = -Infinity, to = Infinity) {
      for (let j = Math.ceil(-r); j <= r; j++) {
        if (y + j < from || y + j > to) continue;
        const half = Math.floor(Math.sqrt(r * r - j * j));
        p(x - half, y + j, colour, half * 2 + 1);
      }
    },
    art: (rows, x, y, colours) => rows.forEach((row, j) => [...row].forEach((l, i) => l !== "." && p(x + i, y + j, colours[l]))),
    who(name, x, foot, tick, act = "stand", flip = false) {
      const { rows, colors } = pixelFrame(name, { act, tick });
      // Mimo's drawing has empty sides, for flying and sleeping.
      const cut = name === "mimo" ? 6 : 0;
      const wide = rows[0].length - cut * 2;
      const full = rows.map((r) => r.slice(cut, cut + wide));
      for (const s of pixelStrips(full)) p(x + (flip ? wide - s.x - s.w : s.x), foot - rows.length + s.y, colors[s.c], s.w);
    },
  };
}

export function sky({ w, p }: Pen, bands: Scene["sky"]) {
  for (let y = 0; y < H; y++) {
    const band = y < 25 ? 0 : y < 34 ? 1 : y < 44 ? 2 : 3;
    p(0, y, bands[band], w);
    if ([23, 24, 32, 33, 42, 43].includes(y)) for (let x = (y % 2) * 2; x < w; x += 4) p(x, y, bands[band + 1], 2);
  }
}
/** Ground with a light edge and patches. `t`: light, base, dark. */
export function land({ w, p }: Pen, top: (x: number) => number, [light, base, dark]: [Rgb, Rgb, Rgb], from = 0) {
  for (let x = Math.max(0, Math.round(from)); x < w; x++) {
    const y0 = Math.round(top(x));
    p(x, y0, base, 1, H - y0);
    p(x, y0, light, 1, x % 3 ? 2 : 3);
    for (let y = y0 + 4; y < H; y++) if (Math.sin(x / 7 + y / 2.6) + Math.sin(x / 13 - y / 4) < -1.1) p(x, y, dark);
  }
}
/** Far hills or mountains in one colour. */
export const far = ({ w, p }: Pen, top: (x: number) => number, colour: Rgb, to = H) => {
  for (let x = 0; x < w; x++) {
    const y = Math.round(top(x));
    if (to > y) p(x, y, colour, 1, to - y);
  }
};
export function cloud({ p }: Pen, x: number, y: number, big: number, light: Rgb, dark: Rgb) {
  const puffs = [[0, 0, 4], [6, -3, 6], [13, -1, 5], [18, 1, 3]].map((q) => q.map((n) => n * big));
  for (let j = -9 * big; j <= 2 * big; j++) {
    const run = (r0: number) => {
      for (let i = -4 * big; i <= 21 * big; i++) if (puffs.some(([a, b, r]) => (i - a) ** 2 + (j - b) ** 2 < (r - r0) ** 2)) p(x + i, y + j, r0 ? light : dark);
    };
    run(0);
    if (j < 0) run(0.9);
  }
}
function pine({ p }: Pen, x: number, foot: number, tall: number, light: Rgb, dark: Rgb, snow?: Rgb) {
  p(x, foot - 3, "#6b4030", 2, 3);
  for (let j = 0; j < tall; j++) {
    const half = Math.floor((j % 6) * 0.7 + j / 4.4) + 1;
    p(x + 1 - half, foot - 3 - tall + j, dark, half * 2);
    p(x + 1 - half, foot - 3 - tall + j, snow && j % 6 < 2 ? snow : light, half);
  }
}
export function tree({ p, disc }: Pen, x: number, foot: number, r: number, [light, base, dark]: [Rgb, Rgb, Rgb], tall = 9, trunk = "#7a4a35") {
  p(x - 1, foot - tall, trunk, 3, tall);
  const y = foot - tall - r + 3;
  disc(x, y, r, dark);
  disc(x - 1, y - 1, r - 1, base);
  disc(x - Math.round(r / 3), y - Math.round(r / 3), Math.round(r / 2), light);
  for (let i = 0; i < r * 3; i++) {
    const a = spot(i, r) * 6.28;
    const d = spot(i, r + 1) * (r - 1);
    p(x + Math.cos(a) * d, y + Math.sin(a) * d, i % 2 ? light : dark, 2);
  }
}
/** Small light things in the sky, but none behind the name. */
export function stars({ w, p }: Pen, tick: number, n = 26, low = 36) {
  for (let i = 0; i < n; i++) if ((tick + i * 7) % 50 > 5 && (spot(i, 2) * low > 27 || spot(i, 1) * w > 84)) p(spot(i, 1) * w, spot(i, 2) * low, i % 4 ? "#aebdf5" : "#f4ffa8");
}
/** Things that fall: snow, leaves, petals. They begin under the name. */
export function fall({ w, p }: Pen, tick: number, n: number, colours: Rgb[], speed = 0.3, sway = 4) {
  for (let i = 0; i < n; i++) {
    const y = 27 + ((tick * (speed + spot(i, 21) * speed) + spot(i, 22) * 44) % 44);
    p(mod(spot(i, 23) * w + Math.sin(tick / 11 + i) * sway - tick * speed * 0.4, w), y, colours[i % colours.length], i % 3 ? 2 : 1);
  }
}
/** Water with lines of light that move. */
export function water({ w, p }: Pen, tick: number, top: number, base: Rgb, light: Rgb, to = H) {
  p(0, top, base, w, to - top);
  for (let y = top + 1; y < to; y += 3) for (let i = 0; i < w / 18; i++) p(((spot(i, y) * w + Math.sin(tick / 9 + y) * 3 + w) % w) - 3, y, light, 3 + Math.floor(spot(y, i) * 6));
}
export const flower = ({ p }: Pen, x: number, y: number, c: Rgb) => {
  p(x, y - 1, c, 1, 3);
  p(x - 1, y, c, 3);
  p(x, y, "#ffe08a");
};

export const DAY: Scene["sky"] = ["#1d55dc", "#2f6cea", "#4f8df5", "#7db0fb"];
export const NIGHT: Scene["sky"] = ["#0b1650", "#13226b", "#1c2f86", "#2a429f"];
export const DUSK: Scene["sky"] = ["#2b2f9e", "#5a48b8", "#a868b6", "#ff9c84"];
const GRASS: [Rgb, Rgb, Rgb] = ["#a9d65c", "#57a03f", "#418737"];

export const SCENES: Scene[] = [
  {
    id: "beach", sky: DAY,
    back(g) {
      const { w, p, disc } = g;
      cloud(g, w - 112, 42, 1, "#ffffff", "#dcebff");
      p(0, 47, "#2f8fe0", w, 24);
      land(g, (x) => 63 - 8 * Math.sin(Math.min(1, x / w) * 1.5), ["#fff0c2", "#ffdf9a", "#f2c777"]);
      // The palm leans over the sand.
      for (let j = 0; j < 27; j++) p(w - 14 - Math.round((j / 10) ** 1.7), 60 - j, j % 4 ? "#a8683f" : "#8a5230", 3);
      const [a, b] = [w - 19, 32];
      for (const [dx, dy] of [[-13, 5], [-14, -1], [12, 5], [13, -1], [-4, 9]]) for (let k = 0; k <= 13; k++) p(a + (dx * k) / 13, b - Math.sin((k / 13) * 3.14) * 4 + (dy * k) / 13, k % 3 ? "#3f9c4c" : "#6fc35a", 2, 3);
      disc(a + 1, b + 2, 1.5, "#7a4a35");
      // A sunshade with stripes.
      p(w - 60, 44, "#ffffff", 1, 20);
      for (let j = 0; j < 7; j++) for (let i = -3 - j * 1.6; i <= 3 + j * 1.6; i++) p(w - 60 + i, 38 + j, Math.floor((i + 30) / 4) % 2 ? "#ff8a70" : "#ffffff");
      p(w - 72, 65, "#e9ff5e", 25, 2);
      p(w - 72, 67, "#c4d640", 25);
    },
    live(g, t) {
      const { w, p } = g;
      water(g, t, 47, "#2f8fe0", "#8fd0ff", 53);
      for (let x = 0; x < w; x++) p(x, 53 + Math.round(Math.sin(x / 7 + t / 8) * 0.8), x % 9 < 6 ? "#ffffff" : "#bfe4ff");
      land(g, (x) => 64 - 8 * Math.sin(Math.min(1, x / w) * 1.5), ["#fff0c2", "#ffdf9a", "#f2c777"], w - 36);
      g.who("duck", w - 98 + Math.sin(t / 20) * 3, 55 + (t % 14 < 7 ? 0 : 1), t);
      p(w - 100 + Math.sin(t / 20) * 3, 54, "#8fd0ff", 20);
      for (let j = 0; j < 27; j++) p(w - 14 - Math.round((j / 10) ** 1.7), 60 - j, j % 4 ? "#a8683f" : "#8a5230", 3);
      g.who("mimo", w - 66, 66, t);
      g.who("frog", w - 36, 67, t);
    },
  },
  {
    id: "rain", sky: ["#2b4590", "#3a589f", "#5273b0", "#7694c4"],
    back(g) {
      const { w } = g;
      cloud(g, w - 46, 40, 2, "#b9c8e6", "#93a7cf");
      cloud(g, w - 104, 38, 1, "#a5b7dc", "#8499c4");
      far(g, (x) => 55 - 4 * Math.sin(x / 19), "#4f8076");
      land(g, () => 59, ["#8cc36a", "#4e8f4a", "#3b7540"]);
      tree(g, w - 90, 61, 9, ["#7fb964", "#4e8f4a", "#38703f"]);
    },
    live(g, t) {
      const { w, p } = g;
      // Puddles with rings.
      for (const [x, y, l] of [[w - 60, 67, 20], [w - 118, 65, 14]]) {
        p(x, y, "#86a9da", l, 2);
        const r = mod(t + x, 12);
        p(x + l / 2 - r / 2, y, "#dce9ff", 1 + r);
      }
      g.who("snail", w - 86, 68, t);
      g.who("frog", w - 34, 67, t);
      // The umbrella goes up and down with the frog.
      const y = 34 + (t % 14 < 5 ? 1 : 0);
      p(w - 19, y + 6, "#e8edf8", 1, 22);
      for (let j = 0; j < 9; j++) {
        const half = Math.round(Math.sqrt(1 - ((8 - j) / 9) ** 2) * 17);
        for (let i = -half; i <= half; i++) p(w - 24 + i, y + j, Math.floor((i + 34) / 7) % 2 ? "#ff8a70" : "#e9ff5e");
      }
      for (let i = 0; i < 46; i++) {
        const x = mod(spot(i, 3) * w - t * 0.8, w);
        const d = 26 + ((spot(i, 4) * 45 + t * 4) % 45);
        // It is dry under the umbrella.
        if (!(x > w - 42 && x < w - 6 && d > 33)) p(x, d, "#c9dcff", 1, 3);
      }
    },
  },
  {
    id: "snow", sky: NIGHT,
    back(g) {
      const { w, p } = g;
      far(g, (x) => 50 - 6 * Math.sin(x / 21) - 3 * Math.sin(x / 7), "#3b52a0");
      for (const [x, h] of [[w - 124, 18], [w - 112, 24], [w - 8, 26]]) pine(g, x, 60, h, "#4d8a7c", "#2c5e60", "#e6eeff");
      land(g, (x) => 60 - 2 * Math.sin(x / 24), ["#ffffff", "#dbe5ff", "#c0cff5"]);
      // The cabin.
      for (let j = 0; j < 17; j++) p(w - 50, 45 + j, j % 4 === 3 ? "#7a4630" : "#a7633f", 32);
      for (let j = 0; j < 13; j++) p(w - 35 - Math.round(j * 1.6) - 1, 33 + j, j < 11 ? "#ffffff" : "#c0cff5", 4 + Math.round(j * 3.2));
      p(w - 26, 31, "#8a4a3c", 5, 9);
      p(w - 27, 30, "#ffffff", 7, 2);
      p(w - 31, 51, "#5e3424", 8, 11);
      p(w - 25, 57, "#ffe08a");
    },
    live(g, t) {
      const { w, p } = g;
      stars(g, t);
      p(w - 46, 50, t % 23 < 2 ? "#ffc95e" : "#ffe08a", 10, 7);
      p(w - 42, 50, "#7a4630", 1, 7);
      p(w - 46, 53, "#7a4630", 10);
      for (let i = 0; i < 4; i++) {
        const k = (t / 3 + i * 5) % 20;
        p(w - 24 + Math.sin((k + i) / 3) * 2, 29 - k * 0.35, "#93a5dd", 2 + (k > 9 ? 1 : 0), 2);
      }
      // A snowman and Mimo.
      g.disc(w - 66, 61, 5, "#ffffff");
      g.disc(w - 66, 53, 3.4, "#ffffff");
      p(w - 68, 52, "#15171e");
      p(w - 65, 52, "#15171e");
      p(w - 67, 54, "#ff8a4c", 3);
      p(w - 69, 56, "#ee5a5a", 7);
      p(w - 70, 48, "#1c2f66", 9);
      p(w - 68, 44, "#1c2f66", 5, 4);
      g.who("mimo", w - 92, 66, t);
      fall(g, t, 34, ["#ffffff", "#dfe8ff"]);
    },
  },
  {
    id: "autumn", sky: ["#2a55c4", "#4a78d8", "#86aceb", "#f6d3b0"],
    back(g) {
      const { w, p } = g;
      far(g, (x) => 53 - 4 * Math.sin(x / 17), "#d99a5b");
      const RED: [Rgb, Rgb, Rgb] = ["#ff9a5c", "#e8633f", "#bf4433"];
      const GOLD: [Rgb, Rgb, Rgb] = ["#ffdf73", "#f5b13d", "#d58a2a"];
      tree(g, w - 116, 60, 10, GOLD, 10);
      tree(g, w - 84, 61, 8, RED, 9);
      land(g, () => 59, ["#e9c765", "#c79a45", "#a97c38"]);
      tree(g, w - 16, 62, 15, RED, 13, "#6b3d2c");
      p(w - 66, 55, "#8a5230", 30, 2);
      p(w - 66, 59, "#a7633f", 30, 2);
      for (const x of [w - 63, w - 40]) p(x, 55, "#5e3424", 2, 11);
      for (let i = 0; i < 40; i++) p(spot(i, 5) * w, 62 + spot(i, 6) * 8, ["#e8633f", "#ffdf73", "#f5b13d"][i % 3], 2);
    },
    live(g, t) {
      const { w } = g;
      g.who("badger", w - 58, 59, t);
      g.who("snail", w - 104, 68, t);
      fall(g, t, 18, ["#e8633f", "#ffdf73", "#f5b13d"], 0.25, 7);
    },
  },
  {
    id: "blossom", sky: ["#2d5fd8", "#5b87ea", "#a3bff7", "#ffd6e2"],
    back(g) {
      const { w, p, disc } = g;
      // A quiet mountain with snow.
      for (let x = 0; x < w; x++) {
        const d = Math.abs(x - (w - 100));
        const y = 33 + Math.round(d * 0.62);
        if (y < 60) p(x, y, "#7c95dc", 1, 60 - y);
        if (y < 42) p(x, y, "#ffffff", 1, Math.max(1, 43 - y - (x % 4)));
      }
      far(g, (x) => 57 - 3 * Math.sin(x / 15), "#8fcf9a");
      land(g, (x) => 61 - 5 * Math.sin((x / w) * 1.5), GRASS);
      for (let j = 0; j < 26; j++) p(w - 24 + Math.round(Math.sin(j / 8) * 3), 63 - j, "#6b4030", j < 6 ? 6 : 4);
      for (let k = 0; k < 12; k++) { p(w - 24 - k, 44 - k / 2, "#6b4030", 3, 2); p(w - 18 + k, 42 - k / 2, "#6b4030", 3, 2); }
      for (const [a, b, r] of [[-42, 40, 7], [-32, 34, 8], [-20, 32, 7], [-8, 35, 9], [-26, 42, 6], [0, 42, 7], [-19, 38, 6]]) disc(w + a, b, r, "#e987ab");
      for (const [a, b, r] of [[-43, 39, 6], [-33, 33, 7], [-21, 31, 6], [-9, 34, 8], [-27, 41, 5], [-1, 41, 6], [-19, 37, 5]]) disc(w + a, b, r, "#ffb3cd");
      for (let i = 0; i < 46; i++) p(w - 48 + spot(i, 31) * 48, 27 + spot(i, 32) * 18, i % 3 ? "#ffdbe8" : "#e987ab", 2);
      for (let i = 0; i < 26; i++) p(w - 74 + spot(i, 33) * 74, 62 + spot(i, 34) * 8, "#ffdbe8", 2);
    },
    live(g, t) {
      const { w } = g;
      g.who("mimo", w - 58, 67, t);
      g.who("snail", w - 86, 68, t);
      fall(g, t, 22, ["#ffb3cd", "#ffdbe8", "#ffffff"], 0.22, 6);
    },
  },
  {
    id: "camp", sky: NIGHT,
    back(g) {
      const { w, p, disc } = g;
      disc(w - 96, 34, 6, "#f4f7d8");
      disc(w - 93, 32, 5, NIGHT[1]);
      for (let i = 0; i < 12; i++) pine(g, i * 14 - 4, 58, 14 + Math.floor(spot(i, 3) * 12), "#1f4a6a", "#173a58");
      land(g, () => 58, ["#4d8a72", "#2a5c58", "#204b4b"]);
      // The tent.
      for (let j = 0; j < 23; j++) {
        const half = Math.round(j * 0.85);
        p(w - 22 - half, 38 + j, "#ff8a70", half * 2 + 1);
        p(w - 22 + 1, 38 + j, "#d9604c", half);
        if (j > 6) p(w - 22 - Math.round((j - 6) * 0.4), 38 + j, "#ffd98a", Math.round((j - 6) * 0.8) + 1);
      }
      p(w - 22, 35, "#a7633f", 1, 4);
    },
    live(g, t) {
      const { w, p, disc } = g;
      stars(g, t, 30);
      // Light around the fire, then the fire.
      const x = w - 62;
      for (let i = 0; i < 40; i++) p(x + (spot(i, 1) - 0.5) * 46, 61 + spot(i, 2) * 8, t % 6 < 3 ? "#5f8f5a" : "#6d9a5c", 3);
      p(x - 7, 65, "#6b4030", 15, 2);
      p(x - 5, 63, "#8a5230", 11, 2);
      const f = [0, 2, 1, 3][Math.floor(t / 2) % 4];
      for (const [r, c] of [[5, "#ee5a3a"], [3.6, "#ff9a3c"], [2, "#ffe08a"]] as const) {
        disc(x, 60, r, c, 0, 63);
        for (let j = 0; j < r * 2; j++) p(x - Math.round(r - j / 2) / 2 + (j > r ? (f % 2 ? 1 : -1) : 0), 59 - j - (r > 3 ? f : 0), c, Math.max(1, Math.round(r - j / 2)));
      }
      for (let i = 0; i < 6; i++) p(x + Math.sin(t / 4 + i * 2) * 5, 52 - ((t * 0.7 + i * 5) % 24), "#ffb04c");
      g.who("badger", w - 92, 68, t);
      g.who("frog", w - 52, 69, t, "stand", true);
    },
  },
  {
    id: "city", sky: ["#141a55", "#26277a", "#4a3a98", "#8f5aa8"],
    back(g) {
      const { w, p } = g;
      for (let i = 0, x = -3; x < w; i++) {
        const wide = 9 + Math.floor(spot(i, 7) * 8);
        const y = 34 + Math.floor(spot(i, 8) * 14);
        p(x, y, i % 2 ? "#2a2f7c" : "#343a8e", wide, H - y);
        x += wide + 1;
      }
      for (let i = 0, x = -6; x < w; i++) {
        const wide = 13 + Math.floor(spot(i, 17) * 9);
        const y = 42 + Math.floor(spot(i, 18) * 10);
        p(x, y, i % 2 ? "#151b52" : "#1b2263", wide, H - y);
        if (i % 3 === 1) p(x + 5, y - 6, "#151b52", 1, 6);
        x += wide + 2;
      }
      // The roof where they sit.
      p(w - 76, 61, "#7a3f58", 76, 10);
      p(w - 78, 59, "#b0607a", 78, 3);
      for (let i = 0; i < 12; i++) p(w - 74 + i * 7, 65 + (i % 2) * 3, "#94506a", 4);
      p(w - 14, 45, "#8c93c9", 2, 14);
      p(w - 19, 45, "#8c93c9", 12);
      p(w - 17, 48, "#8c93c9", 8);
    },
    live(g, t) {
      const { w, p } = g;
      stars(g, t, 22, 32);
      for (let i = 0; i < 70; i++) {
        const x = Math.floor(spot(i, 11) * w);
        const y = 45 + Math.floor(spot(i, 12) * 24);
        if ((x < w - 78 || y < 57) && (Math.floor(t / 20) + i) % 9 && (x < w - 22 || y > 60)) p(x, y, i % 5 ? "#ffd98a" : "#9fd0ff", 2, 2);
      }
      p(w - 14, 44, t % 16 < 8 ? "#ff5e6c" : "#8a3f58", 2);
      g.who("mimo", w - 66, 59, t);
      g.who("duck", w - 44, 59, t);
      // A plane.
      const x = ((t * 0.5) % (w + 40)) - 10;
      p(x, 28, "#dfe6ff", 3);
      p(x + 3, 28, t % 8 < 4 ? "#ff5e6c" : "#5a5fae");
    },
  },
  {
    id: "space", sky: ["#0c0f38", "#12154a", "#1a1c5c", "#262770"],
    back(g) {
      const { w, p, disc } = g;
      // The Earth.
      disc(w - 100, 41, 9, "#3f8df0");
      for (const [a, b, l] of [[-105, 36, 6], [-106, 38, 8], [-104, 40, 5], [-97, 42, 5], [-98, 44, 6], [-96, 46, 3], [-94, 36, 2]]) p(w + a, b, "#7fd07a", l, 2);
      p(w - 104, 33, "#ffffff", 7);
      p(w - 107, 43, "#cfe6ff", 6);
      land(g, (x) => 60 - 3 * Math.sin(x / 23 + 1), ["#e8eaf8", "#b9bedd", "#9aa0c8"]);
      for (const [a, b, r] of [[-88, 65, 5], [-54, 68, 4], [-118, 67, 3]]) { p(w + a - r, b, "#8d93be", r * 2 + 1, 2); p(w + a - r + 1, b + 2, "#d6d9ee", r * 2 - 1); }
      // The rocket.
      for (let j = 0; j < 26; j++) {
        const half = j < 9 ? Math.round(Math.sqrt(j / 9) * 5) : 5;
        p(w - 19 - half, 32 + j, j < 8 ? "#ff8a70" : "#ffffff", half * 2 + 1);
        p(w - 19 + half - 1, 32 + j, j < 8 ? "#d9604c" : "#c5cdee", 2);
      }
      disc(w - 19, 45, 3, "#2b43d8");
      disc(w - 19, 45, 1.6, "#9fd0ff");
      for (const s of [-1, 1]) for (let j = 0; j < 9; j++) p(w - 19 + (s < 0 ? -6 - j / 2 : 6), 51 + j, "#ff8a70", 1 + Math.floor(j / 2));
      p(w - 22, 58, "#5a5f8f", 7, 2);
    },
    live(g, t) {
      const { w, p } = g;
      stars(g, t, 44, 56);
      const up = Math.round(Math.abs(Math.sin(t / 14)) * 9);
      p(w - 70, 66, "#8d93be", 12);
      g.who("mimo", w - 71, 66 - up, t);
      // A flag.
      p(w - 46, 48, "#ffffff", 1, 17);
      for (let i = 0; i < 9; i++) p(w - 45 + i, 48 + (Math.sin(t / 4 + i / 2) > 0 ? 1 : 0), i % 9 < 8 ? "#e9ff5e" : "#c4d640", 1, 6);
      const s = t % 90;
      if (s < 14) p(w - 20 - s * 3, 26 + s, "#ffffff", 3);
    },
  },
  {
    id: "sea", sky: ["#0d3f8f", "#1255a8", "#1a6fbe", "#2389cc"],
    back(g) {
      const { w, p, disc } = g;
      for (let i = 0; i < 4; i++) for (let j = 0; j < 40; j++) if (j > 1) p(w - 88 + i * 24 - j / 2, 25 + j, "#2a83cf", 5);
      far(g, (x) => 57 - 6 * Math.sin(x / 15 + 2), "#165a9c");
      land(g, (x) => 64 - 2 * Math.sin(x / 18), ["#ffeebb", "#f0d28c", "#d9b56b"]);
      // Coral and a shell.
      for (const [a, c] of [[-14, "#ff8a70"], [-104, "#ff9ec0"]] as const)
        for (const [dx, h] of [[-8, 9], [-4, 15], [0, 12], [4, 17], [8, 10]]) {
          p(w + a + dx, 65 - h, c, 3, h);
          disc(w + a + dx + 1, 65 - h, 1.6, c);
        }
      p(w - 42, 66, "#ffffff", 7, 3);
      p(w - 41, 65, "#ffd6e2", 5);
    },
    live(g, t) {
      const { w, p, disc } = g;
      for (const a of [-30, -34, -120, -84]) for (let j = 0; j < 18; j++) p(w + a + Math.round(Math.sin(j / 4 + t / 9 + a) * 2), 65 - j, j % 3 ? "#3fae6e" : "#69cf86", 2);
      const fish = (n: number, y: number, c: Rgb, d: Rgb, v: number) => {
        const x = ((t * v + n) % (w + 40)) - 20;
        const wag = t % 6 < 3 ? 0 : 1;
        p(x, y - 1, c, 8, 4);
        p(x + 1, y - 2, c, 5, 6);
        p(x + 3, y - 2, d, 2, 6);
        p(x - 3, y - 2 + wag, d, 3, 5 - wag);
        p(x + 6, y - 1, "#15171e");
      };
      fish(10, 34, "#ffd84f", "#ff8a4c", 0.45);
      fish(90, 42, "#ff8a70", "#ffffff", 0.3);
      fish(50, 56, "#b9a7ff", "#7f68d8", 0.36);
      // Mimo in a small yellow submarine.
      const y = 44 + Math.round(Math.sin(t / 10) * 2);
      const x = w - 66;
      disc(x + 14, y + 5, 11, "#f5c62f");
      p(x + 3, y - 1, "#ffd84f", 32, 13);
      disc(x + 32, y + 5, 7, "#ffd84f");
      p(x + 4, y + 9, "#d99f1e", 32, 3);
      p(x + 16, y - 8, "#ffd84f", 8, 8);
      p(x + 19, y - 13, "#d99f1e", 2, 6);
      p(x + 19, y - 13, "#d99f1e", 6, 2);
      disc(x + 25, y + 4, 5, "#d99f1e");
      disc(x + 25, y + 4, 4, "#bfe9ff");
      p(x + 22, y + 3, "#8fa0ff", 7, 5);
      p(x + 24, y + 1, "#a5c23a", 3, 2);
      p(x + 23, y + 4, "#15171e");
      p(x + 27, y + 4, "#15171e");
      p(x - 1, y + 1 + (t % 4 < 2 ? 0 : 2), "#d99f1e", 3, t % 4 < 2 ? 9 : 5);
      for (let i = 0; i < 12; i++) p(spot(i, 8) * w + Math.sin(t / 6 + i) * 2, 66 - ((t * (0.4 + spot(i, 9) * 0.5) + i * 9) % 40), "#bfe9ff", i % 3 ? 1 : 2, i % 3 ? 1 : 2);
    },
  },
  {
    id: "balloons", sky: ["#2f55cf", "#5f86ea", "#9dbcf8", "#ffe0c9"],
    back(g) {
      const { w } = g;
      cloud(g, w - 124, 51, 1, "#ffffff", "#ffe6dc");
      cloud(g, w - 26, 49, 1, "#ffffff", "#ffe6dc");
      far(g, (x) => 58 - 5 * Math.sin(x / 20 + 1), "#8fcf9a");
      land(g, (x) => 65 - 3 * Math.sin(x / 26), GRASS);
      for (let i = 0; i < 6; i++) tree(g, 8 + i * 27, 68, 3 + (i % 2), ["#7fc35a", "#4d9a48", "#38803d"], 4);
    },
    live(g, t) {
      const { w, p, disc } = g;
      const balloon = (x: number, y0: number, r: number, a: Rgb, b: Rgb, c: Rgb, rider?: PixelName) => {
        const y = y0 + Math.round(Math.sin(t / 13 + x) * 2);
        disc(x, y, r, a);
        for (let j = -r + 1; j < r + 5; j++) {
          const half = j < r * 0.5 ? Math.sqrt(Math.max(0, r * r - j * j)) : Math.max(2, r * 0.87 - (j - r * 0.5) * 0.8);
          p(x - half, y + j, a, Math.floor(half * 2) + 1);
          p(x - half * 0.55, y + j, b, Math.max(1, Math.round(half * 0.45)));
          p(x + half * 0.2, y + j, b, Math.max(1, Math.round(half * 0.45)));
          p(x + half * 0.75, y + j, c, Math.max(1, Math.round(half * 0.25)));
        }
        if (rider) {
          g.who(rider, x - 7, y + r + 20, t);
          p(x - 6, y + r + 5, "#6b4030", 1, 9);
          p(x + 6, y + r + 5, "#6b4030", 1, 9);
          p(x - 7, y + r + 14, "#c98a4b", 15, 7);
          for (let i = 0; i < 7; i++) p(x - 7 + i * 2, y + r + 15 + (i % 2) * 2, "#a7683a");
        } else p(x - 1, y + r + 6, "#a7683a", 3, 3);
      };
      balloon(w - 92, 42, 6, "#ffffff", "#ffb3c4", "#dcc9e8");
      balloon(w - 118, 35, 4, "#e9ff5e", "#ffffff", "#c4d640");
      balloon(w - 14, 38, 5, "#7f8cf5", "#c9d0ff", "#5a66d6");
      balloon(w - 52, 36, 10, "#ff8a70", "#ffffff", "#d9604c", "frog");
      for (let i = 0; i < 3; i++) {
        const x = ((t * 0.4 + i * 9) % (w + 30)) - 15;
        p(x, 30 + i * 2 + (t % 8 < 4 ? 0 : 1), "#2b3f94", 2);
        p(x + 3, 30 + i * 2 + (t % 8 < 4 ? 0 : 1), "#2b3f94", 2);
      }
    },
  },
  {
    id: "train", sky: DAY,
    back(g) {
      const { w, p } = g;
      cloud(g, w - 58, 38, 1, "#ffffff", "#dcebff");
      for (let x = 0; x < w; x++) {
        const y = 42 + Math.round(Math.abs(((x + 12) % 52) - 26) * 0.7);
        p(x, y, "#5f86d6", 1, H - y);
        if (y < 47) p(x, y, "#ffffff", 1, 47 - y - (x % 3));
      }
      far(g, (x) => 58 - 3 * Math.sin(x / 13), "#6fb56a");
      p(0, 66, "#4a9ae8", w, 5);
      // The bridge.
      p(0, 58, "#a8412f", w, 3);
      p(0, 61, "#7f2f24", w);
      for (let x = (w % 24) - 24; x < w; x += 24) {
        p(x, 61, "#a8412f", 4, 10);
        for (let k = 0; k < 10; k++) for (const a of [x + 4 + k, x + 23 - k]) p(a, 61 + Math.round(5 - Math.sqrt(100 - (k - 9.5) ** 2) / 2), "#a8412f", 1, 2);
      }
    },
    live(g, t) {
      const { w, p, disc } = g;
      for (let i = 0; i < 9; i++) p((spot(i, 3) * w + Math.sin(t / 8 + i) * 3) % w, 68 + (i % 2) * 2, "#bfe0ff", 6);
      const shake = t % 6 < 3 ? 0 : 1;
      const x = w - 112;
      const y = 40 + shake;
      const wheels = (a: number, n: number) => {
        for (let i = 0; i < n; i++) { disc(a + i * 8, 55, 2.5, "#1c2350"); p(a + i * 8 + (t % 4 < 2 ? -1 : 0), 55, "#b9c6ea", 2); }
      };
      // Two cars with friends at the windows, and the engine.
      const riders: PixelName[] = ["duck", "frog"];
      for (const [i, a] of [0, 33].entries()) {
        p(x + a, y + 2, i ? "#2b43d8" : "#ff8a70", 31, 12);
        p(x + a - 1, y, i ? "#1d2f9e" : "#c04c3c", 33, 3);
        p(x + a, y + 11, i ? "#1d2f9e" : "#d9604c", 31, 3);
        p(x + a + 31, y + 10, "#1c2350", 3, 2);
        for (const b of [3, 17]) p(x + a + b, y + 4, "#cfe9ff", 11, 6);
        const f = pixelFrame(riders[i], { act: "stand", tick: t });
        const rows = f.rows.slice(0, 6).map((r) => r.slice(i ? 1 : 0, i ? 12 : 11));
        g.art(rows, x + a + 17, y + 4, f.colors);
        wheels(x + a + 5, 3);
      }
      p(x + 66, y - 5, "#2f9e6a", 13, 19);
      p(x + 65, y - 7, "#1f7a50", 16, 3);
      p(x + 69, y - 2, "#cfe9ff", 7, 6);
      p(x + 79, y + 3, "#2f9e6a", 18, 11);
      p(x + 79, y + 5, "#5cc48e", 18, 2);
      p(x + 88, y - 4, "#1c2350", 4, 7);
      p(x + 87, y - 5, "#1c2350", 6, 2);
      p(x + 97, y + 6, "#ffe08a", 2, 3);
      p(x + 97, y + 11, "#c04c3c", 4, 3);
      wheels(x + 70, 4);
      for (let i = 0; i < 6; i++) {
        const k = (t * 0.5 + i * 4) % 24;
        disc(x + 89 - k * 1.7, Math.max(29, 32 - k / 6), 1.5 + k / 9, k > 14 ? "#cfe0fb" : "#ffffff");
      }
    },
  },
  {
    id: "library", sky: ["#3a2347", "#432a52", "#4c305c", "#543664"],
    back(g) {
      const { w, p } = g;
      const books = ["#ff8a70", "#e9ff5e", "#7f8cf5", "#86d275", "#ffd84f", "#ffb3c4", "#58b8ff", "#ffffff"];
      const quiet = ["#6d4a78", "#5f4a86", "#74506a", "#5a5288"];
      for (const [row, y] of [4, 25, 45].entries()) {
        for (let x = 1, i = 0; x < w; i++) {
          const wide = 2 + Math.floor(spot(i, row + 3) * 3);
          const tall = 11 + Math.floor(spot(i, row + 13) * 5);
          if (spot(i, row + 23) > 0.1) {
            // Behind the name the books are dark.
            p(x, y + 17 - tall, (row === 0 ? quiet : books)[Math.floor(spot(i, row + 33) * (row ? 8 : 4))], wide, tall);
            if (row) p(x, y + 20 - tall, "rgba(30,16,50,.35)", wide);
          }
          x += wide + (i % 7 === 6 ? 3 : 0);
        }
        p(0, y + 17, "#8a5a44", w, 3);
        p(0, y + 20, "#2b1a38", w);
      }
      p(0, 64, "#a8704e", w, 7);
      p(0, 64, "#c98a63", w);
      // An armchair, a lamp and a rug.
      p(w - 84, 67, "#7f8cf5", 76, 3);
      p(w - 82, 68, "#c9d0ff", 72);
      p(w - 50, 42, "#d9604c", 24, 25);
      p(w - 48, 40, "#ff8a70", 20, 16);
      p(w - 54, 52, "#ff8a70", 7, 15);
      p(w - 29, 52, "#d9604c", 7, 15);
      p(w - 47, 57, "#ffb09c", 18, 6);
      p(w - 13, 42, "#e8d9b0", 1, 26);
      p(w - 17, 67, "#e8d9b0", 9, 2);
    },
    live(g, t) {
      const { w, p } = g;
      for (let j = 0; j < 8; j++) p(w - 16 - j / 2, 34 + j, t % 41 === 3 ? "#ffe9a8" : "#ffe08a", 7 + Math.floor(j / 2) * 2);
      p(w - 24, 42, "rgba(255,230,150,.16)", 24, 22);
      g.who("badger", w - 44, 60, t);
      // Its book; a page turns.
      p(w - 45, 55, "#ffffff", 7, 5);
      p(w - 37, 55, "#ffffff", 7, 5);
      p(w - 38, 54, "#c04c3c", 1, 7);
      p(w - 45, 60, "#c04c3c", 15);
      const k = t % 50;
      if (k < 6) p(w - 32 - k * 2, 54 - Math.round(Math.sin(k / 2) * 2), "#dfe6ff", 3, 5);
      g.who("snail", w - 82, 68, t);
      for (let i = 0; i < 8; i++) p(w - 40 + Math.sin(t / 15 + i * 3) * 26, 36 + ((i * 7 + t * 0.1) % 26), "rgba(255,240,190,.55)");
    },
  },
  {
    id: "desert", sky: ["#3b3aa6", "#8a4fae", "#e27a86", "#ffc07a"],
    back(g) {
      const { w, p, disc } = g;
      disc(w - 92, 47, 10, "#ffe9a0");
      far(g, (x) => 55 - 5 * Math.sin(x / 22 + 2), "#e08a5a");
      // Two pyramids.
      for (const [a, h] of [[-46, 25], [-20, 16]]) for (let j = 0; j < h; j++) { p(w + a - j, 60 - h + j, "#ffcf87", j * 2 + 1); p(w + a + Math.round(j * 0.3), 60 - h + j, "#d98f52", Math.max(1, Math.round(j * 0.7))); }
      land(g, (x) => 60 - 3 * Math.sin(x / 19), ["#ffe2a3", "#f4b866", "#dc9a4e"]);
      for (const [a, h] of [[-112, 20], [-6, 15]]) {
        const x = w + a;
        p(x, 65 - h, "#3f9c5c", 4, h);
        p(x, 65 - h, "#6cc47a", 1, h);
        p(x - 5, 65 - h * 0.7, "#3f9c5c", 3, 6);
        p(x - 4, 65 - h * 0.7 + 5, "#3f9c5c", 5, 3);
        p(x + 6, 65 - h * 0.85, "#3f9c5c", 3, 6);
        p(x + 3, 65 - h * 0.85 + 5, "#3f9c5c", 5, 3);
        p(x + 1, 64 - h, "#ff9ec0", 2);
      }
    },
    live(g, t) {
      const { w, p } = g;
      // The snail travels very slowly and leaves a line in the sand.
      const x = w - 66 + Math.round((t * 0.04) % 26);
      p(w - 84, 68, "#dc9a4e", x - w + 88);
      g.who("snail", x, 69, t, "stand", true);
      for (let i = 0; i < 10; i++) p((spot(i, 3) * w + t * 1.2) % w, 62 + spot(i, 4) * 8, "#ffe9bd", 3);
    },
  },
  {
    id: "lights", sky: ["#081244", "#0c1b58", "#12296c", "#1c3b82"],
    back(g) {
      const { w, p, disc } = g;
      for (let x = 0; x < w; x++) {
        const y = 44 + Math.round(Math.abs(((x + 30) % 46) - 23) * 0.6 + 2 * Math.sin(x / 3));
        p(x, y, "#2b4a94", 1, H - y);
        if (y < 50) p(x, y, "#c6d8ff", 1, 50 - y - (x % 3));
      }
      land(g, (x) => 60 - 2 * Math.sin(x / 21), ["#f2f7ff", "#cfdcfb", "#adbff0"]);
      // An igloo.
      disc(w - 28, 62, 15, "#9fb4ea", 0, 63);
      disc(w - 28, 62, 14, "#f2f7ff", 0, 63);
      for (const [y, l] of [[52, 18], [57, 26]]) p(w - 28 - l / 2, y, "#adbff0", l);
      for (const [a, y] of [[-32, 48], [-24, 48], [-36, 53], [-28, 53], [-20, 53], [-40, 58], [-16, 58]]) p(w + a, y, "#adbff0", 1, 4);
      disc(w - 40, 63, 7, "#cfdcfb", 0, 64);
      disc(w - 40, 63, 5, "#ffcf6e", 0, 64);
    },
    live(g, t) {
      const { w, p } = g;
      stars(g, t, 30);
      for (const [k, c] of [["#5df0b0", 0.42], ["#7fe0ff", 0.3], ["#c79bff", 0.26]].entries()) {
        const [hex, a] = c as [string, number];
        const n = parseInt(hex.slice(1), 16);
        for (let x = 0; x < w; x += 2) {
          const y = 27 + k * 3 + Math.sin(x / 15 + t / 22 + k * 2) * 4;
          const tall = 9 + Math.sin(x / 5 + t / 9 + k) * 4;
          p(x, y, `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`, 2, Math.round(tall));
          p(x, y + tall, `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a / 2.5})`, 2, 5);
        }
      }
      g.who("badger", w - 84, 67, t);
      g.who("mimo", w - 66, 68, t);
    },
  },
  {
    id: "farm", sky: DAY,
    back(g) {
      const { w, p, disc } = g;
      cloud(g, w - 120, 40, 1, "#ffffff", "#dcebff");
      far(g, (x) => 54 - 4 * Math.sin(x / 18), "#86cf9d");
      land(g, () => 58, GRASS);
      // Rows of young plants.
      for (let j = 0; j < 4; j++) {
        p(0, 61 + j * 3, "#a7683a", w - 58, 2);
        for (let x = 2 + (j % 2) * 3; x < w - 60; x += 6) { p(x, 59 + j * 3, "#6fc35a", 3); p(x + 1, 60 + j * 3, "#3f8c3c"); }
      }
      // The barn.
      p(w - 40, 45, "#d9503f", 34, 18);
      for (let j = 0; j < 10; j++) p(w - 23 - 8 - j, 35 + j, j < 2 ? "#ffffff" : "#d9503f", 16 + j * 2);
      for (let j = 0; j < 11; j++) { p(w - 32 - j, 34 + j, "#8a4a3c", 2, 2); p(w - 15 + j, 34 + j, "#8a4a3c", 2, 2); }
      p(w - 31, 33, "#8a4a3c", 17, 2);
      p(w - 31, 50, "#ffffff", 16, 13);
      p(w - 30, 51, "#b03c30", 14, 12);
      for (let k = 0; k < 12; k++) { p(w - 30 + k * 1.15, 51 + k, "#ffffff", 2); p(w - 18 - k * 1.15, 51 + k, "#ffffff", 2); }
      disc(w - 23, 42, 2.6, "#ffffff");
      disc(w - 23, 42, 1.5, "#6b2a22");
      // The tower of the windmill.
      for (let j = 0; j < 22; j++) p(w - 72 - j / 6, 40 + j, j % 6 < 3 ? "#ffffff" : "#e6ebf8", 6 + Math.floor(j / 3));
      p(w - 73, 37, "#8a4a3c", 8, 4);
    },
    live(g, t) {
      const { w, p } = g;
      const a = t / 14;
      for (let k = 0; k < 4; k++) for (let r = 2; r < 14; r++) p(w - 69 + Math.cos(a + k * 1.571) * r, 40 + Math.sin(a + k * 1.571) * r, r % 4 ? "#ffd98a" : "#c98a4b", 2, 2);
      p(w - 70, 39, "#6b2a22", 3, 3);
      g.who("duck", w - 60 + Math.round(Math.sin(t / 26) * 4), 69, t, "stand", Math.cos(t / 26) > 0);
      for (const [i, d] of [0, 9].entries()) {
        const x = w - 98 + d + Math.round(Math.sin(t / 26 - i) * 3);
        p(x, 64, "#ffe98c", 4, 3);
        p(x + 2, 62, "#ffe98c", 3, 3);
        p(x + 5, 63, "#ff8a4c");
        p(x + 3, 62, "#15171e");
        p(x + 1 + (t % 6 < 3 ? 0 : 1), 67, "#ff8a4c");
      }
    },
  },
  {
    id: "castle", sky: DUSK,
    back(g) {
      const { w, p } = g;
      cloud(g, w - 116, 42, 1, "#ffc9b8", "#e79bb0");
      far(g, (x) => 57 - 5 * Math.sin(x / 16), "#6f6db0");
      const stone = (x: number, y: number, wide: number, tall: number) => {
        p(x, y, "#e9e3f5", wide, tall);
        p(x + wide - 2, y, "#b9b0d8", 2, tall);
        for (let i = 0; i < wide; i += 4) p(x + i, y - 2, "#e9e3f5", 2, 2);
        for (let i = 0; i < (wide * tall) / 30; i++) p(x + spot(i, x) * (wide - 4), y + 2 + spot(i, y) * (tall - 3), "#cfc6e6", 2);
      };
      const roof = (x: number, y: number, wide: number, c: Rgb, d: Rgb) => {
        for (let j = 0; j < wide; j++) { p(x + wide / 2 - j / 2, y - wide + j, c, j + 1); p(x + wide / 2, y - wide + j, d, Math.ceil(j / 2)); }
      };
      stone(w - 58, 47, 40, 17);
      stone(w - 66, 42, 11, 22);
      stone(w - 23, 42, 11, 22);
      stone(w - 45, 39, 14, 10);
      roof(w - 68, 42, 14, "#ff8a70", "#d9604c");
      roof(w - 25, 42, 14, "#ff8a70", "#d9604c");
      p(w - 43, 55, "#5a3a6a", 9, 10);
      p(w - 42, 53, "#5a3a6a", 7, 2);
      land(g, (x) => 65 - 4 * Math.sin((x / w) * 2.4), ["#a5c868", "#558a52", "#437649"]);
      for (let j = 0; j < 8; j++) p(w - 43 - j, 62 + j, "#e8cfa8", 9 + j);
    },
    live(g, t) {
      const { w, p } = g;
      for (const [i, [a, b]] of ([[-62, 48], [-19, 48], [-39, 43], [-52, 53], [-28, 53]] as const).entries()) p(w + a, b, (t + i * 13) % 60 < 3 ? "#ffc95e" : "#ffe08a", 3, 4);
      const flag = (x: number, y: number, c: Rgb) => {
        p(x, y, "#ffffff", 1, 9);
        for (let i = 0; i < 7; i++) p(x + 1 + i, y + (Math.sin(t / 4 - i / 1.6) > 0 ? 1 : 0), c, 1, 4);
      };
      flag(w - 38, 28, "#e9ff5e");
      g.who("mimo", w - 100, 68, t);
      g.who("frog", w - 82, 69, t);
      for (let i = 0; i < 6; i++) if ((t + i * 9) % 30 > 9) p(spot(i, 12) * w, 56 + spot(i, 13) * 12 + Math.sin(t / 8 + i) * 2, "#e9ff5e");
    },
  },
  {
    id: "lighthouse", sky: DUSK,
    back(g) {
      const { w, p } = g;
      cloud(g, w - 108, 40, 1, "#ffc9b8", "#e79bb0");
      p(0, 52, "#3a4aa8", w, 19);
    },
    live(g, t) {
      const { w, p, disc } = g;
      // The light goes around.
      const a = Math.cos(t / 14);
      for (let k = 4; k < 60; k++) if (Math.abs(a) > 0.15) p(w - 23 + Math.sign(a) * k * Math.abs(a), 32 - k / 9, "rgba(255,240,150,.38)", 2, 2 + Math.round(k / 5));
      water(g, t, 52, "#3a4aa8", "#ff9c84");
      // A small boat with the duck.
      const x = w - 104 + Math.sin(t / 30) * 6;
      const y = 60 + (t % 14 < 7 ? 0 : 1);
      g.who("duck", x + 4, y, t);
      p(x + 21, y - 19, "#ffffff", 1, 20);
      for (let j = 0; j < 14; j++) p(x + 22, y - 18 + j, j % 6 < 3 ? "#ffffff" : "#e9ff5e", 1 + Math.floor(j * 0.7));
      p(x, y - 3, "#ff8a70", 33, 2);
      p(x + 2, y - 1, "#c04c3c", 29, 3);
      p(x + 4, y + 2, "#ffd6c4", 25);
      // The rock and the tower.
      disc(w - 26, 72, 19, "#4b4478");
      disc(w - 8, 72, 15, "#3d3768");
      disc(w - 30, 71, 15, "#645c98");
      for (let j = 0; j < 23; j++) {
        const half = 4 + Math.floor(j / 7);
        p(w - 23 - half, 37 + j, Math.floor(j / 5) % 2 ? "#ff6f5c" : "#ffffff", half * 2 + 1);
        p(w - 23 + half - 1, 37 + j, Math.floor(j / 5) % 2 ? "#c04c3c" : "#d0cbe8", 2);
      }
      p(w - 29, 35, "#2a2f6a", 13, 2);
      p(w - 26, 30, a > 0.6 || a < -0.6 ? "#ffffc9" : "#ffe08a", 7, 5);
      p(w - 27, 28, "#c04c3c", 9, 2);
      p(w - 25, 27, "#c04c3c", 5);
      g.who("mimo", w - 50, 62, t);
      for (let i = 0; i < 3; i++) {
        const b = w - 70 + i * 13 + Math.sin(t / 18 + i) * 5;
        p(b - 2, 38 + i * 3 + (t % 10 < 5 ? 0 : 1), "#ffffff", 2);
        p(b + 1, 38 + i * 3 + (t % 10 < 5 ? 0 : 1), "#ffffff", 2);
      }
    },
  },
  {
    id: "garden", sky: DAY,
    back(g) {
      const { w, p } = g;
      cloud(g, w - 74, 38, 1, "#ffffff", "#dcebff");
      far(g, (x) => 55 - 4 * Math.sin(x / 21 + 1), "#86cf9d");
      // A white fence.
      for (let x = 1; x < w; x += 7) { p(x, 50, "#ffffff", 4, 14); p(x + 1, 49, "#ffffff", 2); p(x + 3, 50, "#c9d8f5", 1, 14); }
      p(0, 54, "#ffffff", w, 2);
      p(0, 56, "#c9d8f5", w);
      land(g, () => 61, GRASS);
      for (let i = 0; i < 15; i++) flower(g, 4 + spot(i, 4) * (w - 8), 65 + spot(i, 5) * 4, ["#ff8a70", "#ffffff", "#ffb3c4", "#b9a7ff"][i % 4]);
    },
    live(g, t) {
      const { w, p, disc } = g;
      for (const [i, [a, h, r]] of ([[-122, 26, 5], [-104, 32, 6], [-38, 27, 5], [-22, 35, 7], [-7, 28, 5]] as const).entries()) {
        const sway = Math.round(Math.sin(t / 12 + i) * 1.2);
        for (let j = 0; j < h; j++) p(w + a + Math.round((sway * j) / h), 67 - j, "#3f8c3c", 2);
        p(w + a - 5, 67 - h * 0.4, "#57a03f", 5, 2);
        p(w + a + 2, 67 - h * 0.55, "#57a03f", 5, 2);
        const [x, y] = [w + a + sway, 67 - h];
        for (let k = 0; k < 10; k++) disc(Math.round(x + Math.cos(k * 0.628) * (r - 1)), Math.round(y + Math.sin(k * 0.628) * (r - 1)), 1.7, k % 2 ? "#ffd84f" : "#ffb52e");
        disc(x, y, r - 2.4, "#7a4a35");
        p(x - 1, y - 1, "#a8683f");
        p(x + 1, y + 1, "#a8683f");
      }
      g.who("badger", w - 66, 68, t);
      g.who("snail", w - 92, 69, t);
      // Bees.
      for (let i = 0; i < 3; i++) {
        const x = w - 60 + i * 20 + Math.sin(t / 9 + i * 2) * 14;
        const y = 38 + i * 4 + Math.cos(t / 6 + i) * 4;
        p(x, y, "#ffd84f", 4, 2);
        p(x + 1, y, "#15171e", 1, 2);
        p(x + 1, y - 1 - (t % 2), "#ffffff", 2);
      }
    },
  },
  {
    id: "waterfall", sky: DAY,
    back(g) {
      const { w, p, disc } = g;
      cloud(g, w - 118, 40, 1, "#ffffff", "#dcebff");
      far(g, (x) => 53 - 5 * Math.sin(x / 17), "#7cc79a");
      land(g, (x) => 57 + 2 * Math.sin(x / 15), GRASS);
      // The rocks, with grass on top.
      for (let x = w - 66; x < w; x++) {
        const y = 32 + Math.round(Math.sin(x / 9) * 1.5) + (x < w - 60 ? (w - 60 - x) * 3 : 0);
        p(x, y, "#7d86b8", 1, 64 - y);
        p(x, y, "#a9d65c", 1, 2);
        p(x, y + 2, "#57a03f", 1, 1 + (x % 3));
      }
      for (let i = 0; i < 44; i++) p(w - 60 + spot(i, 3) * 57, 38 + spot(i, 4) * 22, i % 2 ? "#99a2d0" : "#636ca0", 3 + (i % 4), 2);
      tree(g, w - 10, 33, 6, ["#7fc35a", "#4d9a48", "#38803d"], 5);
      p(0, 63, "#3f9ae8", w, 8);
      for (const [a, r] of [[-74, 4], [-8, 5], [-66, 3]]) { disc(w + a, 65, r, "#636ca0"); disc(w + a - 1, 64, r - 1.5, "#99a2d0"); }
    },
    live(g, t) {
      const { w, p, disc } = g;
      p(w - 45, 33, "#6fc0ff", 22, 32);
      for (let i = 0; i < 34; i++) p(w - 45 + (i * 7) % 22, 33 + ((i * 11 + t * 2) % 28), i % 3 ? "#ffffff" : "#a9dcff", 1 + (i % 2), 4);
      for (let i = 0; i < 9; i++) disc(w - 45 + i * 2.7, 64 + Math.round(Math.sin(t / 2 + i * 2)), 2, i % 2 ? "#ffffff" : "#d6eeff");
      // A rainbow in the mist.
      for (const [k, c] of ["255,110,110", "255,200,90", "240,255,110", "120,220,140", "120,170,255"].entries())
        for (let a = 0; a < 60; a++) p(w - 62 + Math.cos(3.14 + a / 19) * (27 - k), 64 + Math.sin(3.14 + a / 19) * (27 - k), `rgba(${c},.55)`);
      for (let i = 0; i < 9; i++) p(mod(spot(i, 3) * w + Math.sin(t / 8 + i) * 3, w), 66 + (i % 3) * 2, "#bfe4ff", 6);
      const x = w - 106 + Math.sin(t / 24) * 5;
      g.who("duck", x, 68 + (t % 14 < 7 ? 0 : 1), t, "stand", true);
      p(x - 1, 68, "#bfe4ff", 17);
      g.who("frog", w - 82, 62, t);
    },
  },
  {
    id: "market", sky: NIGHT,
    back(g) {
      const { w, p } = g;
      far(g, (x) => 46 - 4 * Math.sin(x / 14), "#22357f");
      p(0, 62, "#4b4478", w, 9);
      p(0, 62, "#645c98", w);
      for (let i = 0; i < 24; i++) p(spot(i, 3) * w, 64 + spot(i, 4) * 6, "#5a5288", 6);
      const stall = (x: number, a: Rgb, b: Rgb) => {
        p(x + 1, 40, "#8a5230", 2, 24);
        p(x + 33, 40, "#8a5230", 2, 24);
        p(x + 3, 42, "#2b1f4e", 30, 14);
        p(x + 3, 42, "#ffcf6e", 30, 1);
        for (let i = 0; i < 38; i++) {
          const c = Math.floor(i / 5) % 2 ? a : b;
          p(x - 1 + i, 36, c, 1, 6);
          if (i % 5 !== 0 && i % 5 !== 4) p(x - 1 + i, 42, c, 1, 2);
        }
        p(x, 55, "#c98a4b", 36, 3);
        p(x + 1, 58, "#8a5230", 34, 7);
        for (let i = 3; i < 34; i += 6) p(x + i, 59, "#a7683a", 1, 6);
      };
      stall(w - 84, "#ff8a70", "#ffffff");
      stall(w - 40, "#7f8cf5", "#ffffff");
      // Fruit on one, books on the other.
      for (const [i, c] of ["#ff5e6c", "#ffd84f", "#86d275", "#ff9a3c"].entries()) { p(w - 65 + i * 4, 53, c, 3, 2); p(w - 64 + i * 4, 52, c); }
      for (const [i, c] of ["#e9ff5e", "#ff8a70", "#58b8ff", "#ffb3c4", "#86d275"].entries()) p(w - 21 + i * 3, 49 + (i % 2), c, 2, 6 - (i % 2));
    },
    live(g, t) {
      const { w, p } = g;
      stars(g, t, 26, 34);
      // Paper lanterns on a line.
      for (let x = 0; x < w; x++) p(x, 28 + Math.round(Math.sin(((x % 44) / 44) * 3.14) * 3), "#4157a6");
      for (let i = 0, x = w - 11; x > 0; i++, x -= 22) {
        const y = 29 + Math.round(Math.sin((((x + 2) % 44) / 44) * 3.14) * 3);
        const c = ["#ff8a70", "#ffd84f", "#ff9ec0"][i % 3];
        p(x - 1, y - 1, "rgba(255,220,130,.22)", 7, 7);
        p(x, y, (t + i * 11) % 50 < 2 ? "#ffffff" : c, 5, 5);
        p(x + 1, y - 1, "#c04c3c", 3);
        p(x + 1, y + 5, "#c04c3c", 3);
      }
      // Two sellers behind the counters: only the upper part shows.
      for (const [name, x] of [["frog", w - 80], ["duck", w - 36]] as const) {
        const f = pixelFrame(name, { act: "stand", tick: t });
        g.art(f.rows.slice(0, 9), x, 46, f.colors);
      }
      for (let i = 0; i < 3; i++) {
        const k = (t / 3 + i * 5) % 14;
        p(w - 58 + Math.sin(k / 2 + i) * 2, 50 - k / 2, "rgba(255,255,255,.4)", 2);
      }
      g.who("badger", w - 108, 69, t);
      g.who("mimo", w - 54, 70, t);
    },
  },
];

/** Paints what stands still. */
export function paintBack(c: CanvasRenderingContext2D, s: Scene, w: number) {
  const g = pen(c, w);
  sky(g, s.sky);
  s.back(g);
}
