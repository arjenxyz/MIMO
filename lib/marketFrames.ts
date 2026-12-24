import { pixelFrame, type PixelName } from "./pixelFriends";

/**
 * The frames of the Market. They move: every frame is STEPS small pictures that begin again without a jump.
 * All of it is our own drawing; one letter or one step is one pixel.
 */

/** A frame is 52 pixels wide; the face fills the round middle of 40. Pictures the developer adds have the same shape. */
export const FRAME = 52;
export const FRAME_SCALE = FRAME / 40;
export const STEPS = 24;
/** How long one round takes, in ms. */
export const ROUND = 2880;

const MID = (FRAME - 1) / 2;
const TAU = Math.PI * 2;
type Pixels = (string | null)[][];
type Colour = (turn: number, r: number) => string | null;
const mod = (n: number, m = 1) => ((n % m) + m) % m;
/** The same "random" number every time. */
const any = (a: number, b = 0) => mod(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
/** Goes up and down `times` times in one round, from -1 to 1. */
const wave = (p: number, times = 1, late = 0) => Math.sin((p * times + late) * TAU);

function blank(): Pixels {
  return Array.from({ length: FRAME }, () => Array<string | null>(FRAME).fill(null));
}
const dot = (m: Pixels, x: number, y: number, c: string, wide = 1, tall = 1) => {
  for (let j = 0; j < tall; j++) for (let i = 0; i < wide; i++) {
    const [a, b] = [Math.round(x) + i, Math.round(y) + j];
    if (m[b] && a >= 0 && a < FRAME) m[b][a] = c;
  }
};
const ball = (m: Pixels, x: number, y: number, r: number, c: string) => {
  for (let j = -Math.ceil(r); j <= r; j++) for (let i = -Math.ceil(r); i <= r; i++) if (i * i + j * j <= r * r) dot(m, x + i, y + j, c);
};
const far = (x: number, y: number) => Math.hypot(x - MID, y - MID);
/** Only outside the face: for things that fly behind the picture. */
const out = (m: Pixels, x: number, y: number, c: string, wide = 1, tall = 1) => {
  for (let j = 0; j < tall; j++) for (let i = 0; i < wide; i++) if (far(Math.round(x) + i, Math.round(y) + j) > 20.5) dot(m, x + i, y + j, c);
};
/** A ring around the face. The colour may change with the way round (0 is the top, 1 is all the way) and the distance. */
function ring(m: Pixels, from: number, to: number, colour: Colour) {
  for (let y = 0; y < FRAME; y++) for (let x = 0; x < FRAME; x++) {
    const r = far(x, y);
    if (r < from || r >= to) continue;
    const c = colour(mod(Math.atan2(x - MID, MID - y) / TAU), r);
    if (c) m[y][x] = c;
  }
}
const at = (turn: number, r: number): [number, number] => [MID + Math.sin(turn * TAU) * r, MID - Math.cos(turn * TAU) * r];
const art = (m: Pixels, rows: string[], x: number, y: number, colours: Record<string, string>) => rows.forEach((row, j) => [...row].forEach((l, i) => l !== "." && dot(m, x + i, y + j, colours[l])));
const flip = (rows: string[]) => rows.map((r) => [...r].reverse().join(""));
/** Two tones, light on the upper left, so the ring looks round. */
const tones = (light: string, base: string, dark: string): Colour => (turn, r) => (r > 22 ? dark : turn > 0.55 && turn < 0.95 ? light : base);
/** A small star that opens and closes. `open`: 0 to 1. */
function star(m: Pixels, x: number, y: number, open: number, c = "#ffffff", glow = "#fff0a0") {
  if (open < 0.25) return;
  if (open > 0.7) for (const [a, b] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) dot(m, x + a, y + b, glow);
  if (open > 0.45) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) dot(m, x + a, y + b, c);
  dot(m, x, y, c);
}
/** Mimo or a friend, with its feet at `foot`. */
function who(m: Pixels, name: PixelName, x: number, foot: number, tick: number, turned = false) {
  const { rows, colors } = pixelFrame(name, { act: "stand", tick });
  const cut = name === "mimo" ? rows.map((r) => r.slice(6, 20)) : rows;
  art(m, turned ? flip(cut) : cut, x, foot - cut.length, colors);
}
/** Something that swims or flies around the face: `at` its nose, `f` steps forward and `o` steps out. */
const body = (m: Pixels, turn: number, r: number, way: 1 | -1) => {
  const [x, y] = at(turn, r);
  const [sin, cos] = [Math.sin(turn * TAU), Math.cos(turn * TAU)];
  return (f: number, o: number, c: string) => dot(m, x + cos * f * way + sin * o, y + sin * f * way - cos * o, c);
};

/** A drawing that looks to the right, turned to the place where it is on the ring. Its point `px`, `py` lies on the ring. */
function sprite(m: Pixels, turn: number, r: number, rows: string[], px: number, py: number, colours: Record<string, string>) {
  const [x0, y0] = at(turn, r);
  const [sin, cos] = [Math.sin(turn * TAU), Math.cos(turn * TAU)];
  for (let y = 0; y < FRAME; y++) for (let x = 0; x < FRAME; x++) {
    const [dx, dy] = [x - x0, y - y0];
    const l = rows[Math.round(py + dy * cos - dx * sin)]?.[Math.round(px + dx * cos + dy * sin)];
    if (l && l !== ".") m[y][x] = colours[l];
  }
}
const DRAGON = [
  "yy............",
  ".yyy..y.......",
  "..yyyyy.......",
  "..gggggg......",
  "GgggggggG..G..",
  "GgggWWgggggggg",
  "GgggWKggggngng",
  "GgggKKgggggggg",
  "GbbgggggwgwgwG",
  ".bbbbbbrrrrrr.",
  "..bbbbbbbbbbb.",
];

/** `t` counts from 0 to STEPS, `p` is the same from 0 to 1. */
const FRAMES: Record<string, (t: number, p: number) => Pixels> = {
  "frame-flowers"(t, p) {
    const m = blank();
    ring(m, 19.2, 22.4, (a) => (Math.floor(a * 40) % 2 ? "#57a03f" : "#86c95a"));
    for (let i = 0; i < 20; i++) {
      const [x, y] = at(i / 20 + 0.025, 23.2);
      dot(m, x - 0.5, y - 0.5, "#6fb84c", 2, 2);
    }
    const colours = ["#ff9ec0", "#ffffff", "#ffb35c", "#b9a4ff", "#ff7f8e"];
    for (let i = 0; i < 10; i++) {
      const [x, y] = at(i / 10, 22);
      const c = colours[i % 5];
      // One after the other they open wide.
      const wide = wave(p, 1, -i / 10) > 0.35 ? 1 : 0;
      dot(m, x - 1, y - 2 - wide, c, 3, 5 + wide * 2);
      dot(m, x - 2 - wide, y - 1, c, 5 + wide * 2, 3);
      if (wide) dot(m, x - 2, y - 2, c, 5, 5);
      dot(m, x, y, "#ffd84f");
      dot(m, x - 1, y, "#f0ac2e");
    }
    // A butterfly goes around.
    const [x, y] = at(p, 22.5 + wave(p, 3) * 1.5);
    const shut = t % 4 > 1;
    for (const s of [-1, 1]) dot(m, x + (s < 0 ? (shut ? -1 : -3) : 1), y - 2, "#58b8ff", shut ? 1 : 3, 3);
    for (const s of [-1, 1]) dot(m, x + (s < 0 ? (shut ? -1 : -2) : 1), y + 1, "#2b6fe0", shut ? 1 : 2, 2);
    dot(m, x, y - 2, "#23285a", 1, 5);
    return m;
  },
  "frame-frog"(t) {
    const m = blank();
    ring(m, 19.2, 23.4, tones("#a5e68c", "#86d275", "#4f9f57"));
    const c = { d: "#4f9f57", g: "#86d275", W: "#ffffff", K: "#15171e" };
    // It looks to one side, to the other side, and blinks.
    const look = t < 8 ? 3 : t < 16 ? 4 : 5;
    const shut = t === 11 || t === 12 || t === 22;
    const pupil = [..."dgWWWWWgd"].map((l, i) => (i === look || i === look + 1 ? "K" : l)).join("");
    const eye = shut ? ["..ddddd..", ".dgggggd.", "dgggggggd", "dgggggggd", "dgKKKKKgd", "dgggggggd", ".dgggggd."] : ["..ddddd..", ".dgggggd.", "dggWWWggd", pupil, pupil, "dggWWWggd", ".dgggggd."];
    art(m, eye, 7, 1, c);
    art(m, eye, 36, 1, c);
    // Two hands hold the picture; now and then the fingers tap.
    for (const x of [9, 35]) art(m, [".gg.gg..", "gggggggg", "dggdggdg"], x, 42 - (t >= 17 && t < 21 && t % 2 && x > 20 ? 1 : 0), c);
    return m;
  },
  "frame-cat"(t, p) {
    const m = blank();
    ring(m, 19.2, 23.4, (a, r) => (r > 22.4 ? "#c96f2c" : Math.floor(a * 24) % 3 === 0 ? "#d9843a" : "#f7a34f"));
    const ear = ["o...........", "ooo.........", "oaoo........", "oaaaoo......", "oappaaoo....", "oapppaaaoo..", "oappppaaaaoo", "oaappppaaaao", ".oaapppaaaao"];
    const c = { o: "#c96f2c", a: "#f7a34f", p: "#ffb7b0" };
    const twitch = (a: number) => (t === a || t === a + 2 ? 1 : 0);
    art(m, ear, 6 + twitch(6), 1 + twitch(6), c);
    art(m, flip(ear), 34 - twitch(15), 1 + twitch(15), c);
    // The tail comes round the side and swings.
    for (let i = 0; i < 17; i++) {
      const loose = (16 - i) / 16;
      const [x, y] = at(0.33 + i * 0.012 + wave(p, 2) * loose * 0.03, 23.2 + loose * loose * (1.4 + wave(p, 2, 0.15) * 1.4));
      dot(m, x - 1, y - 1, i < 4 ? "#fff1dc" : i % 5 === 0 ? "#d9843a" : "#f7a34f", 3, 3);
    }
    return m;
  },
  "frame-snow"(_, p) {
    const m = blank();
    // Flakes fall behind the picture.
    const flake = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]];
    for (let i = 0; i < 16; i++) {
      const x = 1 + any(i, 1) * 50 + wave(p, 1, any(i, 2)) * 1.5;
      const y = mod(any(i, 3) + p * (1 + (i % 2))) * 56 - 2;
      for (const [a, b] of i % 3 ? [[0, 0], [1, 0], [0, 1], [1, 1]] : flake) out(m, Math.round(x) + a, Math.round(y) + b, i % 4 ? "#ffffff" : "#d3eaff");
    }
    ring(m, 19.2, 23, (a, r) => (r > 22 ? "#5a8fd8" : mod(Math.floor(a * 30) + 0) % 2 ? "#9fd0ff" : "#c9e6ff"));
    // Light runs over the ice.
    ring(m, 20, 22, (a) => (mod(a - p) < 0.05 ? "#ffffff" : null));
    // Snow lies on the upper half and hangs down a little.
    for (let i = 0; i < 46; i++) {
      const [x, y] = at(mod(0.77 + (i / 46) * 0.46), 23);
      dot(m, x - 1, y - 2, "#ffffff", 3, 3 + ((i * 7) % 5 === 0 ? 2 : 0) + (i % 9 === 4 ? 1 : 0));
    }
    return m;
  },
  "frame-flame"(_, p) {
    const m = blank();
    // Sparks go up.
    for (let i = 0; i < 9; i++) {
      const q = mod(any(i, 7) + p * (1 + (i % 2)));
      const x = MID + (any(i, 8) - 0.5) * 46 + wave(p, 1, any(i)) * 2;
      out(m, x, 26 - q * 27, q > 0.6 ? "#ff8a2c" : "#ffd03c", q > 0.7 ? 1 : 2, q > 0.7 ? 1 : 2);
    }
    for (let y = 0; y < FRAME; y++) for (let x = 0; x < FRAME; x++) {
      const [dx, dy] = [x - MID, y - MID];
      const r = Math.hypot(dx, dy);
      if (r < 19.2) continue;
      const turn = Math.atan2(dx, -dy);
      const up = 1 + Math.cos(turn);
      // The tongues climb on both sides and flicker. They are long at the top and short at the bottom.
      const side = Math.abs(turn);
      const lick = Math.max(0, Math.sin(side * 9 + p * TAU * 2)) * 0.65 + Math.max(0, Math.sin(side * 15 + p * TAU * 3 + (dx > 0 ? 1.5 : 0))) * 0.45;
      const deep = (r - 20) / (2.2 + up * 0.8 + lick * (0.7 + up * 1.5));
      if (deep < 1) m[y][x] = deep < 0.25 ? "#fff0a0" : deep < 0.5 ? "#ffd03c" : deep < 0.76 ? "#ff8a2c" : "#e8452c";
    }
    return m;
  },
  "frame-crown"(_, p) {
    const m = blank();
    ring(m, 19.2, 23.6, (a, r) => (mod(a - p) < 0.045 || mod(a - p + 0.07) < 0.02 ? "#fffbe0" : r > 22.6 ? "#b9781c" : r < 21 ? "#ffe98c" : a > 0.55 && a < 0.9 ? "#ffe05c" : "#f5bd34"));
    for (let i = 1; i < 8; i++) {
      const [x, y] = at(i / 8, 21.8);
      dot(m, x - 1, y - 1, "#b9781c", 4, 4);
      dot(m, x, y, i % 2 ? "#ff5e7c" : "#58b8ff", 2, 2);
      dot(m, x, y, "#ffffff");
    }
    art(m, [
      ".........r.........",
      "........rrr........",
      "r........o........r",
      "rr......oyo......rr",
      "oo.....oyyyo.....oo",
      "oyo...oyyyyyo...oyo",
      "oyyo.oyylyyyyo.oyyo",
      "oyyyoyylyyyyyyoyyyo",
      "oylyyylyybyyyyyyyyo",
      "oylyryyybbbyyyryyyo",
      "oyyyyyyyybyyyyyyyyo",
      "ooooooooooooooooooo",
    ], 16, 0, { o: "#b9781c", y: "#ffcf3c", l: "#fff0a0", r: "#ff5e7c", b: "#58b8ff" });
    const spots = [[25, 1], [6, 10], [45, 12], [3, 35], [47, 38], [17, 4], [34, 3], [12, 46]];
    spots.forEach(([x, y], i) => star(m, x, y, wave(p, 1, i * 0.37), "#ffffff", "#fff0a0"));
    return m;
  },

  "frame-rainbow"(_, p) {
    const m = blank();
    const colours = ["#ff5e6c", "#ff9a3c", "#ffd84f", "#7fd36a", "#4fb6ff", "#7f8cf5", "#c77df0"];
    const light = ["#ff9aa4", "#ffc07e", "#ffeb9c", "#b3eba4", "#9dd8ff", "#b4bdff", "#e3b4fa"];
    ring(m, 19.2, 24, (a, r) => (r > 21.4 ? colours : light)[Math.floor(mod(a * 2 - p + r * 0.012) * 7)]);
    // Two clouds at the ends.
    for (const [x, late] of [[8, 0], [43, 0.5]] as const) {
      const y = 43 + Math.round(wave(p, 1, late) * 0.8);
      for (const [c, d] of [["#cfe0ff", 1], ["#ffffff", 0]] as const) {
        ball(m, x - 4, y + 1 + d, 3, c);
        ball(m, x, y - 1 + d, 4, c);
        ball(m, x + 4, y + 1 + d, 2.6, c);
      }
    }
    [[7, 9], [45, 11], [26, 1], [2, 27], [50, 29]].forEach(([x, y], i) => star(m, x, y, wave(p, 1, i * 0.29)));
    return m;
  },
  "frame-hearts"(_, p) {
    const m = blank();
    const small = [".a.a.", "aaaaa", "aaaaa", ".aaa.", "..a.."];
    const tiny = ["a.a", "aaa", ".a."];
    // They rise on both sides and get small.
    for (let i = 0; i < 12; i++) {
      const q = mod(i / 12 + p);
      const side = i % 2 ? 1 : -1;
      const [, y] = [0, 48 - q * 50];
      const wide = Math.sqrt(Math.max(0, 22 ** 2 - (y - MID) ** 2));
      const x = MID + side * (Math.max(wide, 9) + 1.4 + any(i) * 1.5 + wave(q, 2) * 0.8);
      const rows = q < 0.72 ? small : tiny;
      art(m, rows, Math.round(x) - (rows === small ? 2 : 1), Math.round(y) - 2, { a: ["#ff5e7c", "#ff9ec0", "#ff3f66"][i % 3] });
    }
    const beat = Math.max(0, wave(p, 2)) ** 3;
    ring(m, 19.2, 22 + beat, (a, r) => (r > 21.2 + beat ? "#e0436b" : a > 0.55 && a < 0.95 ? "#ffc2d6" : "#ff8fb0"));
    // The big one beats at the bottom.
    const big = [".aaa.aaa.", "aWWaaaaab", "aWaaaaaab", "aaaaaaaab", ".aaaaaab.", "..aaaab..", "...aab...", "....b...."];
    const huge = [".aaaa.aaaa.", "aaWWaaaaaab", "aWWaaaaaaab", "aWaaaaaaaab", "aaaaaaaaaab", ".aaaaaaaab.", "..aaaaaab..", "...aaaab...", "....aab....", ".....b....."];
    const now = beat > 0.4 ? huge : big;
    art(m, now, 26 - Math.ceil(now[0].length / 2), 47 - Math.floor(now.length / 2), { a: "#ff3f66", W: "#ffd3df", b: "#c42350" });
    return m;
  },
  "frame-blossom"(_, p) {
    const m = blank();
    ring(m, 19.2, 21.6, (a) => (a > 0.55 && a < 0.95 ? "#ffd9e6" : "#ffb9d0"));
    // A branch grows over the top from the left.
    for (let i = 0; i <= 60; i++) {
      const [x, y] = at(0.6 + (i / 60) * 0.58, 22.6 + Math.sin(i / 7) * 0.9);
      const thick = i < 24 ? 3 : i < 44 ? 2 : 1;
      dot(m, x - 1, y - 1, "#6b4030", thick, thick);
      if (i % 4 < 2) dot(m, x - 1, y - 1, "#96603f");
    }
    const bloom = (turn: number, r: number, i: number) => {
      const [x, y] = at(turn, r + wave(p, 1, i * 0.23) * 0.5);
      const [a, b] = i % 3 ? ["#ffb3cd", "#ff86ad"] : ["#ffe3ee", "#ffb3cd"];
      dot(m, x - 1, y - 3, a, 3, 7);
      dot(m, x - 3, y - 1, a, 7, 3);
      dot(m, x - 2, y - 2, a, 5, 5);
      for (const [q, w] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) dot(m, x + q, y + w, b);
      dot(m, x, y - 1, "#ffd84f", 1, 3);
      dot(m, x - 1, y, "#ffd84f", 3);
    };
    [[0.64, 22], [0.71, 23.5], [0.79, 22], [0.855, 24], [0.92, 22.4], [0.985, 23.4], [0.05, 22], [0.12, 23.4], [0.175, 22.4]].forEach(([a, r], i) => bloom(a, r, i));
    // Petals fall on the right and at the bottom.
    for (let i = 0; i < 11; i++) {
      const q = mod(any(i, 5) + p);
      const x = 4 + any(i, 6) * 46 + wave(q, 2) * 2.5;
      const y = 4 + q * 47;
      const flat = wave(q, 3) > 0;
      out(m, x, y, i % 2 ? "#ff86ad" : "#ffc2d6", flat ? 3 : 2, flat ? 1 : 2);
    }
    return m;
  },
  "frame-koi"(_, p) {
    const m = blank();
    ring(m, 19.2, 25.4, (a, r) => {
      const ripple = Math.sin(a * TAU * 5 + r * 2.2 - p * TAU);
      const edge = 24.7 + Math.sin(a * TAU * 9 + p * TAU) * 0.6;
      return r > edge ? null : r > edge - 1 ? "#bfe9ff" : ripple > 0.82 ? "#a5e0fb" : r < 20.4 ? "#2f8fc9" : "#49aede";
    });
    // Lily pads stay where they are.
    for (const [a, flower] of [[0.13, true], [0.6, false]] as const) {
      const [x, y] = at(a, 23);
      ball(m, x, y, 3.4, "#3f9a52");
      ball(m, x - 0.5, y - 0.5, 2.6, "#67c06a");
      dot(m, x + 1, y, "#49aede", 3);
      if (flower) {
        ball(m, x - 1, y - 1, 1.5, "#ff9ec0");
        dot(m, x - 1, y - 1, "#ffe98c");
      }
    }
    const fish = (turn: number, main: string, spot: string) => {
      const put = (i: number) => body(m, turn - i * 0.0072, 22.3 + Math.sin(p * TAU * 4 - i * 0.45) * (0.2 + i * 0.07), 1);
      for (let i = 22; i >= 0; i--) {
        const b = put(i);
        const half = i < 2 ? 1 : i < 11 ? 2 : i < 16 ? 1 : i < 18 ? 0 : (i - 16) * 0.55;
        for (let o = -half; o <= half; o += 0.5) b(0, o, i > 17 ? "#ffd9c4" : (i > 3 && i < 7) || (i > 10 && i < 14) ? spot : main);
        if (i === 6) for (const o of [-3, 3]) for (const f of [0, -1]) b(f, o, "#ffd9c4");
      }
      const head = put(1);
      head(0, 1.3, "#15171e");
      head(0, -1.3, "#15171e");
    };
    fish(mod(p), "#fffaf2", "#ff6a3c");
    fish(mod(p + 0.5), "#ff9a3c", "#fff0dc");
    return m;
  },
  "frame-thunder"(t, p) {
    const m = blank();
    ring(m, 19.2, 23, (a, r) => (r > 22 ? "#1b1f5a" : Math.floor(mod(a - p) * 12) % 3 === 0 ? "#5a63d8" : "#3a40a4"));
    // Lightning runs around the ring and changes its way.
    const step = Math.floor(t / 2);
    for (let k = 0; k < 3; k++) {
      const from = mod(k / 3 + p);
      let last: [number, number] | null = null;
      for (let i = 0; i <= 10; i++) {
        const next = at(from + i * 0.019, 21.6 + (any(i + k * 20, step) - 0.5) * 5.2);
        if (last) for (let q = 0; q <= 6; q++) {
          const [x, y] = [last[0] + ((next[0] - last[0]) * q) / 6, last[1] + ((next[1] - last[1]) * q) / 6];
          dot(m, x, y, i > 7 ? "#ffffff" : i > 3 ? "#fff0a0" : "#ffd03c");
        }
        last = next;
      }
    }
    // Two dark clouds, each with its own bolt.
    const bolt = ["..aa", ".aa.", "aaaa", ".aa.", ".a..", "a..."];
    const cloud = (x: number, y: number, late: number, turned: boolean) => {
      const on = mod(t + late, STEPS);
      if (on < 5) art(m, turned ? flip(bolt) : bolt, x - 2, y + 4 + (on > 1 ? 1 : 0), { a: on % 4 < 2 ? "#ffe14d" : "#ffffff" });
      for (const [c, d] of [["#4a5390", 1], [on < 3 ? "#b9c3f5" : "#8791cf", 0]] as const) {
        ball(m, x - 4, y + 1 + d, 2.6, c);
        ball(m, x, y - 1 + d, 3.6, c);
        ball(m, x + 4, y + 1 + d, 3, c);
      }
    };
    cloud(8, 7 + Math.round(wave(p) * 0.6), 0, true);
    cloud(43, 8 + Math.round(wave(p, 1, 0.5) * 0.6), 13, false);
    return m;
  },
  "frame-friends"(t, p) {
    const m = blank();
    ring(m, 19.2, 23.6, (a, r) => {
      const top = Math.sin(a * TAU * 8 - p * TAU) * 0.8;
      return r > 22.7 + top ? null : r > 21.6 + top ? "#dff0ff" : Math.sin(a * TAU * 6 + r + p * TAU) > 0.7 ? "#8fc6ff" : "#4f8df5";
    });
    // They look over the edge, each in its corner.
    const up = (late: number) => Math.round(Math.max(0, wave(p, 1, late)) * 1.4);
    who(m, "duck", 0, 15 - up(0.5), 40 + t);
    who(m, "mimo", 37, 16 - up(0), 40 + t);
    who(m, "frog", 0, 51 - up(0.25), 40 + t);
    [[26, 1], [2, 26], [49, 27]].forEach(([x, y], i) => star(m, x, y, wave(p, 1, i * 0.33), "#ffffff", "#e9ff5e"));
    return m;
  },
  "frame-space"(t, p) {
    const m = blank();
    ring(m, 19.2, 24.4, (a, r) => (r > 23.6 ? "#4a3f9e" : Math.sin(a * TAU * 3 + r * 0.9 - p * TAU) > 0.35 ? "#3a2f86" : Math.sin(a * TAU * 2 - r + p * TAU) > 0.6 ? "#5b3fa6" : "#1d1a55"));
    for (let i = 0; i < 26; i++) {
      const [x, y] = at(any(i, 11), 20.4 + any(i, 12) * 3);
      if (wave(p, 1, any(i, 13)) > -0.4) dot(m, x, y, i % 4 ? "#dfe6ff" : "#fff0a0");
    }
    // A planet with a ring, and a small moon that goes around it.
    const [px, py] = [8, 43];
    const moon = p * TAU;
    const small = () => ball(m, px + Math.cos(moon) * 8, py + Math.sin(moon) * 3 - Math.cos(moon) * 2, 1.4, "#e8ecff");
    if (Math.sin(moon) < 0) small();
    ball(m, px, py, 5.4, "#d9603c");
    ball(m, px - 0.8, py - 0.8, 4.4, "#ff9a5c");
    dot(m, px - 4, py - 2, "#ffc48a", 6);
    dot(m, px - 3, py + 2, "#e87a48", 7);
    for (let i = -8; i <= 8; i++) dot(m, px + i, py + 1 - i * 0.28, Math.abs(i) > 6 ? "#c9a4ff" : "#ead9ff");
    if (Math.sin(moon) >= 0) small();
    // The rocket flies around, with fire behind it.
    const b = body(m, p + 0.1, 22.4, 1);
    for (let i = 0; i < 7; i++) {
      const wide = i < 3 ? 1 : 0;
      if (i < 4 + (t % 2) * 2) for (let o = -wide; o <= wide; o++) body(m, p + 0.1 - (5 + i) * 0.0071, 22.4, 1)(0, o, i < 2 ? "#fff0a0" : i < 4 ? "#ffb03c" : "#ff6a3c");
    }
    for (let f = -4; f <= 5; f += 0.5) {
      const half = f > 4 ? 0 : f > 2.5 ? 1 : 2;
      for (let o = -half; o <= half; o += 0.5) b(f, o, f > 2.4 ? "#ff5e6c" : o < -1 ? "#c3cbe8" : "#ffffff");
    }
    for (const o of [-3, 3]) for (const f of [-4, -3, -2]) b(f, o, "#ff5e6c");
    for (const [f, o] of [[0, 0], [1, 0], [0, 1], [1, 1]]) b(f, o - 0.5, "#4f8df5");
    return m;
  },
  "frame-dragon"(t, p) {
    const m = blank();
    ring(m, 19.2, 20.8, (a) => (mod(a - p) > 0.85 ? "#ffcf6e" : "#8f5a1c"));
    // The dragon is longer than half of the ring, and its back goes up and down.
    const len = 104;
    const place = (i: number) => body(m, p - i * 0.0071, 22.4 + Math.sin(i * 0.21 + p * TAU * 2) * 0.9, 1);
    for (let i = len; i >= 0; i--) {
      const b = place(i);
      const half = i < 6 ? 1.8 : i < 60 ? 2.3 : 2.3 * (1 - (i - 60) / 48);
      for (let o = -half; o <= half; o += 0.5) b(0, o, o < -half * 0.45 ? "#ffe09a" : o > half * 0.5 ? "#1f9a72" : i % 5 < 1 ? "#1f9a72" : "#35c98f");
      if (i % 6 === 2 && i < 92) for (let k = 0; k < 2.4; k += 0.5) b(-k * 0.6, half + 0.4 + k * 0.7, "#ff6a4c");
    }
    // Fire at the end of the tail.
    const tail = place(len);
    for (const [f, o, c] of [[0, 0, "#ffd03c"], [-1, 0, "#ffd03c"], [-2, 0, "#ff8a2c"], [-1, 1, "#ff8a2c"], [-1, -1, "#ff8a2c"], [-3, t % 2, "#ff6a4c"]] as const) tail(f, o, c);
    // Legs.
    for (const i of [20, 24, 58, 62]) {
      const b = place(i);
      for (const f of [0, 1]) for (const o of [-2.6, -3.2]) b(f, o, "#1f9a72");
    }
    sprite(m, p, 20.8, DRAGON, 4, 6, { g: "#35c98f", G: "#1f9a72", y: "#ffcf6e", b: "#ffe09a", W: "#ffffff", K: "#15171e", n: "#0f5c44", r: "#e8452c", w: "#ffffff" });
    // A little fire, once in a round.
    const h = body(m, p, 20.8, 1);
    if (t > 13 && t < 21) for (let k = 0; k < Math.min(t - 13, 6); k++) for (let o = -k * 0.4; o <= k * 0.4; o += 0.5) h(10 + k, -1 + o, k < 2 ? "#fff0a0" : k < 4 ? "#ffb03c" : "#ff6a3c");
    return m;
  },
};
export const FRAME_IDS = Object.keys(FRAMES);
export const drawFrame = (id: string, t = 0): Pixels | null => FRAMES[id]?.(t, t / STEPS) ?? null;

/** One step as a small picture of 52 × 52, painted when it is needed for the first time. */
const painted = new Map<string, HTMLCanvasElement>();
function stepOf(id: string, t: number): HTMLCanvasElement | null {
  const key = `${id} ${t}`;
  const old = painted.get(key);
  if (old) return old;
  const m = drawFrame(id, t);
  const el = document.createElement("canvas");
  el.width = el.height = FRAME;
  const c = el.getContext("2d");
  if (!m || !c) return null;
  const data = c.createImageData(FRAME, FRAME);
  m.forEach((row, y) => row.forEach((colour, x) => {
    if (!colour) return;
    const n = parseInt(colour.slice(1), 16);
    data.data.set([n >> 16, (n >> 8) & 255, n & 255, 255], (y * FRAME + x) * 4);
  }));
  c.putImageData(data, 0, 0);
  painted.set(key, el);
  return el;
}
export function paintFrame(el: HTMLCanvasElement, id: string, t: number) {
  const c = el.getContext("2d");
  const step = stepOf(id, t % STEPS);
  if (!c || !step) return;
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, el.width, el.height);
  c.drawImage(step, 0, 0, el.width, el.height);
}

/** All frames that move share one clock. It stands still when nothing moves. */
const moving = new Set<() => void>();
let clock: ReturnType<typeof setInterval> | undefined;
export function onStep(f: () => void): () => void {
  moving.add(f);
  clock ??= setInterval(() => !document.hidden && moving.forEach((g) => g()), ROUND / STEPS);
  return () => {
    moving.delete(f);
    if (moving.size) return;
    clearInterval(clock);
    clock = undefined;
  };
}
