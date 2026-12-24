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

  "frame-honey"(t, p) {
    const m = blank();
    ring(m, 19.2, 24.6, (a, r) => (r > 23.9 || r < 20 ? "#d98a1c" : a > 0.55 && a < 0.95 ? "#ffd65c" : "#ffc02e"));
    // Cells of honey fill up one after the other.
    for (let i = 0; i < 22; i++) {
      const [x, y] = at(i / 22, 22);
      const full = wave(p, 1, i * 0.41);
      ball(m, x, y, 1.5, full > 0.3 ? "#fff0a0" : full > -0.5 ? "#f09a1c" : "#b8641a");
      if (full > 0.3) dot(m, x, y, "#ffffff");
    }
    // Honey runs down.
    for (const [a, long, late] of [[0.38, 5, 0], [0.44, 7, 0.3], [0.57, 6, 0.6], [0.63, 4, 0.8]]) {
      const [x, y] = at(a, 23);
      const now = long * (0.65 + 0.35 * wave(p, 1, late));
      dot(m, x - 1, y, "#ffb020", 3, Math.round(now));
      dot(m, x, y + Math.round(now), "#ffb020");
      dot(m, x - 1, y, "#ffe07a", 1, 2);
    }
    for (const late of [0, 0.5]) {
      const b = [t % 2 ? "..ww..." : ".......", t % 2 ? "..www.." : ".www...", ".kykyy.", "kykykyK", ".kykyy."];
      sprite(m, mod(p + late), 22.4 + wave(p, 3, late) * 1.2, b, 3, 3, { w: "#ffffff", k: "#3a2f28", y: "#ffe14d", K: "#15171e" });
    }
    return m;
  },
  "frame-pizza"(_, p) {
    const m = blank();
    ring(m, 19.2, 25, (a, r) => {
      const edge = 24.2 + Math.sin(a * TAU * 11) * 0.5;
      return r > edge ? null : r > edge - 1 ? "#b8692c" : r > 22 ? (a > 0.55 && a < 0.95 ? "#f7c67c" : "#e8a552") : Math.sin(a * TAU * 9 + 1) > 0.55 ? "#e8503f" : "#ffd45c";
    });
    // The pizza turns: everything on it goes around.
    for (let i = 0; i < 16; i++) {
      const a = i / 16 + p / 4;
      const [x, y] = at(a, 20.9);
      const kind = i % 4;
      if (kind === 0) {
        ball(m, x, y, 1.9, "#c8342c");
        dot(m, x - 1, y - 1, "#f0705c");
      } else if (kind === 1) {
        dot(m, x - 1, y, "#4fa04c", 3);
        dot(m, x, y - 1, "#7fd36a", 1, 2);
      } else if (kind === 2) {
        dot(m, x - 1, y - 1, "#2b2340", 3, 3);
        dot(m, x, y, "#ffd45c");
      } else dot(m, x - 1, y - 1, "#fff4e0", 3, 2);
    }
    // Cheese drips, steam goes up.
    for (const [a, late] of [[0.42, 0], [0.5, 0.4], [0.59, 0.7]]) {
      const [x, y] = at(a, 23.5);
      dot(m, x, y, "#ffd45c", 2, 2 + Math.round((1 + wave(p, 1, late)) * 1.4));
    }
    for (const [i, x] of [16, 26, 36].entries()) for (let k = 0; k < 4; k++) if (mod(p * 2 + i / 3 - k / 6) < 0.6) out(m, x + Math.round(wave(p, 2, k / 4 + i / 3)), 4 - k, "#ffffff");
    return m;
  },
  "frame-donut"(_, p) {
    const m = blank();
    ring(m, 19.2, 25, (a, r) => {
      const drip = 23.4 + Math.sin(a * TAU * 7) * 0.9 + Math.sin(a * TAU * 3 + 1) * 0.5;
      return r > drip ? (r > 24.4 ? "#a8683f" : "#d9975c") : r > drip - 0.9 ? "#e85f96" : a > 0.6 && a < 0.9 && r > 21 && r < 22 ? "#ffd3e4" : "#ff8fbb";
    });
    // A wave of light runs over the sprinkles.
    const colours = ["#ffffff", "#58c8f0", "#ffd84f", "#7fd36a", "#b98cff"];
    for (let i = 0; i < 30; i++) {
      const [x, y] = at(i / 30, 20.4 + any(i, 3) * 2.2);
      const lit = mod(i / 30 - p) < 0.16;
      dot(m, x, y, lit ? "#ffffff" : colours[i % 5], i % 2 ? 2 : 1, i % 2 ? 1 : 2);
      if (lit) star(m, x, y, 0.5);
    }
    return m;
  },
  "frame-panda"(t, p) {
    const m = blank();
    const ear = ["..kkkk..", ".kkkkkk.", "kkkppkkk", "kkppppkk", "kkkppkkk", "kkkkkkkk"];
    const c = { k: "#2b2f45", p: "#6b7090" };
    const up = t === 5 || t === 7 ? 1 : 0;
    art(m, ear, 5, 3 - up, c);
    art(m, ear, 39, 3 - (t === 14 || t === 16 ? 1 : 0), c);
    ring(m, 19.2, 23.4, tones("#ffffff", "#f1f3fb", "#aab0c9"));
    // It holds a bamboo stick and eats it.
    const bite = Math.round(wave(p, 3));
    for (let i = 0; i < 34; i++) {
      const [x, y] = [9 + i, 47 - Math.round(i * 0.06)];
      dot(m, x + bite, y, i % 9 === 0 ? "#3f8f3c" : "#7fcf5a", 1, 3);
      dot(m, x + bite, y + 2, "#57a84a");
    }
    for (const [x, y, s] of [[14, 45, -1], [39, 44, 1], [43, 45, 1]]) for (let k = 0; k < 4; k++) dot(m, x + bite + s * k, y - k, "#8fdc6a", 2);
    for (const x of [13, 32]) art(m, [".kkkkk.", "kkkkkkk", "kkkkkkk", ".kkkkk."], x, 45, c);
    return m;
  },
  "frame-bunny"(t, p) {
    const m = blank();
    // Two long ears; one of them falls to the side and comes up again.
    const ear = (side: number, bend: number) => {
      const [x0, y0] = at(side * 0.1, 21);
      for (const [wide, colour] of [[2.7, "#d9b9ca"], [2.1, "#ffffff"], [0.9, "#ffb3cd"]] as const) for (let i = 0; i < 13; i += 0.5) {
        if (wide < 1 && (i < 3 || i > 10)) continue;
        const lean = 0.62 + bend * Math.max(0, i - 4) * 0.13;
        ball(m, x0 + side * Math.sin(lean) * i, y0 - Math.cos(lean) * i, wide - (i > 10 ? 0.6 : 0), colour);
      }
    };
    ear(-1, Math.max(0, wave(p, 1)));
    ear(1, Math.max(0, wave(p, 1, 0.5)));
    ring(m, 19.2, 23.2, tones("#ffffff", "#fbf3f7", "#d9b9ca"));
    for (const x of [11, 33]) art(m, [".www.w.", "wwwwwww", "wpwpwpw"], x, 43 - (t % 8 < 4 && x > 20 ? 1 : 0), { w: "#ffffff", p: "#ffb3cd" });
    // Carrots jump around the ring.
    for (let i = 0; i < 5; i++) {
      const [x, y] = at(0.3 + i * 0.1, 23.6 + Math.max(0, wave(p, 2, i / 5)) * 1.4);
      art(m, ["L.L", ".L.", "ooo", "oao", ".o."], x - 1, y - 2, { L: "#6fc35a", o: "#ff8a3c", a: "#ffb87a" });
    }
    return m;
  },
  "frame-ghosts"(t, p) {
    const m = blank();
    ring(m, 19.2, 22.6, (a, r) => (r > 21.8 ? "#2b1b52" : Math.sin(a * TAU * 6 + p * TAU) > 0.2 ? "#6f4bb8" : "#543795"));
    const one = ["..www..", ".wwwww.", "wwKwKww", "wwKwKww", "wPwwwPw", "wwwwwww", t % 4 < 2 ? "w.ww.ww" : "ww.ww.w"];
    for (let i = 0; i < 4; i++) sprite(m, mod(p / 2 + i / 4), 22 + wave(p, 2, i / 4), one, 3, 6, { w: i % 2 ? "#d9ccff" : "#ffffff", K: "#23184a", P: "#ffb3cd" });
    // Pumpkins glow on both sides of the bottom.
    for (const x of [4, 40]) art(m, ["...g....", ".oaooao.", "oYYooYYo", "ooaooaoo", "oYoYYoYo", ".oYYYYo."], x, 44, { g: "#57a03f", o: "#ff8a3c", a: "#e06a20", Y: wave(p, 2, x / 50) > -0.4 ? "#ffe14d" : "#ffb03c" });
    return m;
  },
  "frame-train"(t, p) {
    const m = blank();
    // Rails, and small trees next to them.
    ring(m, 19.2, 21, (a, r) => (r < 20 ? "#b98a5c" : Math.floor(a * 48) % 2 ? "#7a4a35" : "#c3cbe8"));
    for (let i = 0; i < 9; i++) {
      const [x, y] = at(i / 9 + 0.05, 23.8);
      ball(m, x, y, 1.7, i % 2 ? "#57a84a" : "#7fcf5a");
    }
    const wheels = t % 2 ? "k.k.k.k" : ".k.k.k.";
    const go = (late: number, rows: string[], colours: Record<string, string>) => sprite(m, mod(p - late), 21, rows, 4, 5, { k: "#23285a", ...colours });
    ["#ffb03c", "#7fd36a", "#b98cff"].forEach((c, i) => go(0.085 + i * 0.078, [".......", ".e...e.", "ccccccc", "ccccccc", "ccccccc", wheels], { c, e: "#ffe98c" }));
    go(0, ["rrr...r..", ".b....r..", "wwb..bbb.", "bbbbbbbbY", "bbbbbbbbb", `${wheels}k.`], { r: "#e8503f", b: "#4f8df5", w: "#fff0a0", Y: "#ffe14d" });
    // Smoke stays behind.
    for (let i = 1; i < 5; i++) {
      const [x, y] = at(p - i * 0.035 + 0.02, 25 + i * 0.4);
      ball(m, x, y, 0.8 + i * 0.25, i > 2 ? "#dfe5f5" : "#ffffff");
    }
    return m;
  },
  "frame-shark"(t, p) {
    const m = blank();
    ring(m, 19.2, 26, (a, r) => {
      const top = 22.6 + Math.sin(a * TAU * 10 - p * TAU * 2) * 0.8;
      return r > top ? null : r > top - 1 ? "#e4f7ff" : Math.sin(a * TAU * 7 + r * 2 + p * TAU) > 0.75 ? "#7fd0f5" : "#2f8fd9";
    });
    // The fin comes nearer, and the duck swims away.
    sprite(m, mod(p + 0.62), 21.4, ["......", "...d..", "..dd..", ".ddl..", "dddl..", "WdddWW"], 3, 5, { d: "#5a6b8c", l: "#8c9dbd", W: "#ffffff" });
    sprite(m, mod(p + 0.36), 21.4, ["......", "...d..", "..dd..", ".ddl..", "dddl..", "WdddWW"], 3, 5, { d: "#5a6b8c", l: "#8c9dbd", W: "#ffffff" });
    const up = t % 6 < 3 ? 0 : 0.8;
    sprite(m, mod(p + 0.84), 21.6 + up, ["...yyy.", "...yKyr", "y..yyyr", "yyyyyy.", "yooyyy.", ".yyyy.."], 3, 5, { y: "#ffd84f", o: "#f0ac2e", K: "#15171e", r: "#ff8a4c" });
    sprite(m, mod(p + 0.1), 21.6, ["..rrr..", ".rwrwr.", "rwrwrwr", "...k...", ".gKgKg.", "ggggggg"], 3, 5, { r: "#ff5e6c", w: "#ffffff", k: "#5a3d2e", g: "#86d275", K: "#15171e" });
    return m;
  },
  "frame-music"(_, p) {
    const m = blank();
    // Bars around the picture dance to the music.
    const n = 44;
    ring(m, 19.2, 26, (a, r) => {
      const i = Math.floor(a * n);
      if (r < 20.6) return "#2a1650";
      if (mod(a * n) > 0.62) return null;
      const high = 1.4 + (1 + wave(p, 2 + (i % 3), any(i, 5))) * 1.5 + (1 + wave(p, 1, i / 11)) * 0.7;
      return r - 20.6 > high ? null : ["#4fb6ff", "#8f6cff", "#ff5e9c", "#ffb03c"][Math.floor(mod(a * 4 + p) * 4) % 4];
    });
    for (let i = 0; i < 4; i++) {
      const q = mod(p + i / 4);
      const [x0, y0] = [[5, 14], [42, 12], [4, 50], [43, 50]][i];
      if (q < 0.75) art(m, ["..aa", "..a.", "..a.", "aaa.", "aaa."], x0 + Math.round(wave(q, 2) * 1), y0 - Math.round(q * 12), { a: ["#ff5e9c", "#ffb03c", "#4fb6ff", "#8f6cff"][i] });
    }
    return m;
  },
  "frame-neon"(_, p) {
    const m = blank();
    // Two lights follow each other in a dark tube.
    ring(m, 19.2, 25, (a, r) => {
      const [x, y] = [mod(p - a), mod(p + 0.5 - a)];
      const one = Math.max(0, 1 - x * 2.2);
      const two = Math.max(0, 1 - y * 2.2);
      const hot = Math.max(one, two);
      if (r > 21 && r < 22.6) return hot > 0.86 ? "#ffffff" : hot < 0.12 ? "#26305c" : one > two ? (hot > 0.45 ? "#4ff0ff" : "#2496c9") : hot > 0.45 ? "#ff5ee0" : "#b02fa0";
      if (r < 20.4) return "#151a38";
      const glow = 0.35 + Math.abs(r - 21.8) * 0.22;
      return hot > glow ? (one > two ? "#1c6f9e" : "#7f2a80") : r < 23.6 ? "#151a38" : null;
    });
    for (let i = 0; i < 4; i++) {
      const [x, y] = at(i / 4 + 0.125, 22);
      dot(m, x - 1, y - 1, "#8c95c4", 3, 3);
      dot(m, x, y, "#dfe5ff");
    }
    star(m, ...at(p, 22), 0.6, "#ffffff", "#4ff0ff");
    star(m, ...at(p + 0.5, 22), 0.6, "#ffffff", "#ff5ee0");
    return m;
  },
  "frame-robot"(t, p) {
    const m = blank();
    ring(m, 19.2, 23.6, (a, r) => (r > 22.8 ? "#5f7199" : r < 20 ? "#8fa2c9" : a > 0.55 && a < 0.95 ? "#eef3ff" : "#c9d5ee"));
    // Lights go on one after the other.
    for (let i = 0; i < 12; i++) {
      const [x, y] = at(i / 12 + 0.04, 21.4);
      const on = mod(p * 12 - i, 12) < 3;
      dot(m, x - 0.5, y - 0.5, on ? "#4ff0c8" : "#4a5a82", 2, 2);
    }
    // The antenna sends, and two ears turn.
    dot(m, 25, 2, "#8fa2c9", 2, 4);
    ball(m, 25.5, 1.4, 1.4, t % 12 < 6 ? "#ff5e6c" : "#ffb0b8");
    for (let k = 1; k < 4; k++) if (mod(p * 2 - k / 5) < 0.4) for (const s of [-1, 1]) dot(m, 25.5 + s * (k * 2.4 + 1) - 0.5, 1, "#4ff0c8", 1, 1 + k);
    const turn = t % 4;
    for (const x of [0, 48]) {
      dot(m, x, 20, "#5f7199", 4, 12);
      for (let j = 0; j < 12; j++) if ((j + turn) % 4 < 2) dot(m, x + 1, 20 + j, "#c9d5ee", 2);
    }
    // Hands hold the picture.
    const grip = t > 15 && t < 20 ? 1 : 0;
    for (const x of [10, 35]) art(m, ["dd...dd", "mm...mm", "mmmmmmm", ".mmmmm.", "..ddd.."], x, 44 - (x > 20 ? grip : 0), { m: "#c9d5ee", d: "#5f7199" });
    return m;
  },
  "frame-aurora"(_, p) {
    const m = blank();
    ring(m, 19.2, 26, (a, r) => {
      const high = 21.6 + (1 + Math.sin(a * TAU * 4 + p * TAU)) * 1.3 + (1 + Math.sin(a * TAU * 7 - p * TAU * 2)) * 0.7;
      if (r > high) return null;
      const deep = (r - 19.2) / (high - 19.2);
      const purple = Math.sin(a * TAU * 2 + p * TAU) > 0.1;
      if (Math.sin(a * TAU * 30) > 0.75 && deep > 0.4) return null;
      return deep < 0.25 ? "#eafff4" : deep < 0.55 ? (purple ? "#c9a4ff" : "#7ff5c0") : deep < 0.8 ? (purple ? "#9a6cf0" : "#3fd6a0") : purple ? "#6a48c0" : "#22a08a";
    });
    [[4, 6], [46, 8], [3, 44], [47, 45], [26, 1], [49, 26], [1, 24]].forEach(([x, y], i) => star(m, x, y, wave(p, 1, i * 0.31), "#ffffff", "#bfeaff"));
    return m;
  },
  "frame-autumn"(t, p) {
    const m = blank();
    ring(m, 19.2, 21.8, (a, r) => (r > 21 ? "#5a3626" : Math.floor(a * 60 + r) % 4 ? "#8a5638" : "#a86c46"));
    const leaf = ["..a..", "a.a.a", "aabaa", ".aba.", "..b.."];
    const c = [["#ff8a3c", "#d9602a"], ["#ffc83c", "#e09a20"], ["#e8503f", "#b8342e"], ["#c98a3c", "#96602a"]];
    for (let i = 0; i < 15; i++) {
      const [x, y] = at(i / 15 + wave(p, 1, i / 5) * 0.006, 22.2 + (i % 2) * 1.2);
      const [a, b] = c[i % 4];
      art(m, i % 3 ? leaf : [...leaf].reverse(), Math.round(x) - 2, Math.round(y) - 2, { a, b });
    }
    // Some leaves fly around with the wind.
    for (let i = 0; i < 6; i++) {
      const [x, y] = at(p + i / 6, 24.6 + wave(p, 2, i / 6) * 1.6);
      const flat = mod(t + i * 2, 6) < 3;
      dot(m, x, y, c[(i + 1) % 4][0], flat ? 3 : 2, flat ? 2 : 3);
      dot(m, x + 1, y + 1, c[(i + 1) % 4][1]);
    }
    return m;
  },
  "frame-wings"(_, p) {
    const m = blank();
    // Feathers at both sides go up and down.
    const beat = wave(p, 2);
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++) {
      const from = 0.31 - k * 0.03;
      const long = 9 - Math.abs(k - 3.4) * 1.1;
      const lift = 0.5 + k * 0.17 + beat * 0.22;
      const [x0, y0] = at(s > 0 ? from : 1 - from, 20.6);
      for (let i = 0; i < long; i += 0.5) {
        const [x, y] = [x0 + s * Math.cos(lift) * i, y0 - Math.sin(lift) * i];
        dot(m, x - 0.5, y - 0.5, i > long - 1.6 ? "#b9c8f0" : k % 2 ? "#ffffff" : "#e8eeff", 2, 2);
      }
    }
    ring(m, 19.2, 22, (a, r) => (r > 21.2 ? "#d9a63c" : mod(a - p) < 0.06 ? "#ffffff" : a > 0.55 && a < 0.95 ? "#fff3bf" : "#ffdf7a"));
    // The ring of light over the head.
    const y = 3 + Math.round(wave(p, 1) * 0.8);
    for (let a = 0; a < 60; a++) dot(m, 25.5 + Math.cos((a / 60) * TAU) * 8, y + Math.sin((a / 60) * TAU) * 2, Math.sin((a / 60) * TAU) > 0 ? "#ffd84f" : "#fff0a0");
    [[7, 46], [44, 47], [14, 4], [38, 4]].forEach(([x, b], i) => star(m, x, b, wave(p, 1, i * 0.27)));
    return m;
  },
  "frame-devil"(t, p) {
    const m = blank();
    const horn = ["r.......", "rr......", "rrl.....", ".rrl....", ".rrrl...", ".rrrrl..", "..rrrrl.", "...rrrrr", "....rrrr"];
    const c = { r: "#a81f3c", l: "#ff8a9a" };
    const up = t === 4 || t === 6 ? 1 : 0;
    art(m, horn, 7, 1 - up, c);
    art(m, flip(horn), 37, 1 - up, c);
    ring(m, 19.2, 23.2, tones("#ff7f8e", "#e8435a", "#8f1832"));
    // The tail swings and ends in a point.
    for (let i = 0; i < 20; i++) {
      const loose = (19 - i) / 19;
      const [x, y] = at(0.3 + i * 0.011 + wave(p, 2) * loose * 0.03, 23 + loose * loose * (2 + wave(p, 2, 0.2)));
      if (i === 0) art(m, ["..r..", ".rrr.", "rrrrr", ".rrr."], Math.round(x) - 2, Math.round(y) - 4, c);
      dot(m, x - 1, y - 1, i < 3 ? "#a81f3c" : "#c92e4a", 2, 2);
    }
    // Little flames at the bottom.
    for (let i = 0; i < 9; i++) {
      const [x, y] = at(0.5 + (i - 4) * 0.036, 24.4);
      const tall = 2 + Math.round(1 + wave(p, 3, i * 0.37));
      dot(m, x, y - tall + 1, "#ff8a2c", 2, tall);
      dot(m, x, y, "#ffd84f", 2);
    }
    return m;
  },
  "frame-snake"(t, p) {
    const m = blank();
    ring(m, 19.2, 24.4, (a, r) => (r > 23.7 ? "#6fae4c" : (Math.floor(a * 40) + (r > 21.6 ? 1 : 0)) % 2 ? "#c9ec9a" : "#b5e083"));
    // Fruit lies on the way. The snake eats it, and it grows again behind the snake.
    for (let i = 0; i < 6; i++) {
      const a = i / 6 + 0.02;
      const since = mod(p - a);
      if (since < 0.62) continue;
      const [x, y] = at(a, 21.8);
      const c = ["#ff4f5e", "#ffb03c", "#b05cff"][i % 3];
      if (since > 0.68) ball(m, x, y, 1.5, c);
      else dot(m, x, y, c);
      if (since > 0.68) dot(m, x, y - 2, "#3f8f3c", 1, 1);
    }
    for (let i = 74; i >= 0; i--) {
      const b = body(m, p - i * 0.0072, 21.8 + Math.sin(i * 0.28 - p * TAU * 2) * 0.7, 1);
      const half = i > 62 ? 1 - (i - 62) / 14 : 1.6;
      for (let o = -half; o <= half; o += 0.5) b(0, o, Math.floor(i / 5) % 2 ? "#4f8df5" : "#8fc0ff");
    }
    sprite(m, p, 21.8, [".bbbb..", "bbWKbb.", "bbKKbbb", "bbbbbbb", "bbWKbb.", ".bbbb.."], 2, 3, { b: "#3a6fe0", W: "#ffffff", K: "#15171e" });
    if (t % 8 < 4) sprite(m, p, 21.8, ["......r", "....rr.", "......r"], -2, 1, { r: "#ff5e6c" });
    return m;
  },
  "frame-planets"(_, p) {
    const m = blank();
    for (const [r, c] of [[19.8, "#3a3f86"], [22.6, "#2d3270"], [25, "#23285c"]] as const) for (let i = 0; i < 180; i++) if (i % 6 < 4) dot(m, ...at(i / 180, r), c);
    ring(m, 19.2, 20.4, () => "#4a50a0");
    const planet = (turn: number, r: number, size: number, base: string, light: string, belt?: string) => {
      const [x, y] = at(turn, r);
      ball(m, x, y, size, base);
      ball(m, x - 0.6, y - 0.6, size - 1.1, light);
      if (belt) for (let i = -size - 2; i <= size + 2; i++) if (Math.abs(i) > size - 2 || i > 0) dot(m, x + i, y - i * 0.35, belt);
    };
    // The nearer one is faster. All of them are back at the start after one round.
    planet(p, 22.6, 2.9, "#2f6cea", "#6fc3f5");
    planet(p + 0.36, 22.6, 3.4, "#d98a3c", "#ffd08a", "#ffe9c0");
    planet(p + 0.68, 22.8, 2.4, "#c9483c", "#ff8f70");
    planet(2 * p + 0.2, 21, 1.4, "#aab0c9", "#ffffff");
    planet(p + 0.86, 23.2, 2.6, "#6a48c0", "#b98cff");
    // A comet flies the other way.
    for (let i = 0; i < 14; i++) dot(m, ...at(-p + 0.5 + i * 0.011, 24.6), i < 2 ? "#ffffff" : i < 7 ? "#9fe4ff" : "#4f8df5", i < 4 ? 2 : 1, i < 4 ? 2 : 1);
    [[3, 4], [47, 5], [4, 47], [47, 47]].forEach(([x, y], i) => star(m, x, y, wave(p, 1, i * 0.25)));
    return m;
  },
  "frame-dinos"(t, p) {
    const m = blank();
    ring(m, 19.2, 21.6, (a, r) => (r > 20.8 ? "#a9dc6c" : Math.floor(a * 50) % 3 ? "#6fb04c" : "#578f3c"));
    for (let i = 0; i < 8; i++) {
      const [x, y] = at(i / 8 + 0.06, 22.4);
      dot(m, x, y, i % 2 ? "#ff9ec0" : "#ffffff");
      dot(m, ...at(i / 8 + 0.09, 22.2), "#57a84a", 2, 2);
    }
    const legs = t % 4 < 2 ? "..g..g." : "...gg..";
    const one = [".....ggg", ".....gKg", "o....ggg", "g..oggg.", "gggggl..", ".ggggl..", `${legs}.`];
    [["#4fb06a", "#d3f0a8", 0], ["#6f8cf0", "#dfe6ff", 0.2], ["#ff8a70", "#ffe0d0", 0.4], ["#b98cff", "#eee0ff", 0.6]].forEach(([g, l, late], i) => sprite(m, mod(p - Number(late)), 21.4 + (mod(t + i, 4) < 2 ? 0 : 0.8), one, 4, 6, { g: String(g), l: String(l), o: "#ffb03c", K: "#15171e" }));
    // The egg runs behind them.
    sprite(m, mod(p - 0.79), 21.4 + Math.abs(wave(p, 4)) * 1.4, [".www.", "wpwww", "wwwgw", ".www.", t % 4 < 2 ? ".o.o." : "..o.."], 2, 4, { w: "#fff6e0", p: "#ff9ec0", g: "#7fd36a", o: "#ffb03c" });
    return m;
  },
  "frame-gems"(_, p) {
    const m = blank();
    ring(m, 19.2, 21.6, (a, r) => (mod(a - p) < 0.05 ? "#ffffff" : r > 20.9 ? "#7f8cc0" : a > 0.55 && a < 0.95 ? "#f4f7ff" : "#cfd8f2"));
    const tones3 = [["#ff5e8c", "#ffb0c8", "#b82a5c"], ["#4fb6ff", "#bfe6ff", "#1f6fc0"], ["#4fd69a", "#c0f7dc", "#1f9464"], ["#b98cff", "#e6d6ff", "#7446c9"], ["#ffc83c", "#fff0b0", "#c98a14"]];
    const big = ["..aaa..", ".albba.", "allbbbd", "albbbdd", ".bbbdd.", "..bdd..", "...d..."];
    const small = [".al.", "albd", "bbdd", ".dd."];
    for (let i = 0; i < 10; i++) {
      const [b, l, d] = tones3[i % 5];
      const lit = mod(i / 10 - p) < 0.12;
      const [x, y] = at(i / 10, 22.6 + (i % 2 ? 0 : 0.4));
      const rows = i % 2 ? small : big;
      art(m, rows, Math.round(x) - Math.floor(rows[0].length / 2), Math.round(y) - Math.floor(rows.length / 2), { a: l, l: "#ffffff", b: lit ? l : b, d: lit ? b : d });
      if (lit) star(m, x + 1, y - 2, 1);
    }
    return m;
  },
  "frame-cars"(t, p) {
    const m = blank();
    // A road with a white line, and red and white stones at the side.
    ring(m, 19.2, 26, (a, r) => (r > 25.4 ? null : r > 24.5 ? (Math.floor(a * 36) % 2 ? "#ff5e6c" : "#ffffff") : r < 20 ? "#f4f6ff" : r > 21.8 && r < 22.7 && Math.floor(a * 30) % 2 ? "#e8ebf7" : "#4a5070"));
    // The start line.
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) dot(m, 25 + j, 1 + i, (i + j) % 2 ? "#15171e" : "#ffffff");
    const car = (late: number, r: number, c: string, dark: string) => {
      for (let k = 0; k < 3; k++) if ((t + k) % 3) body(m, p + late - 0.045 - k * 0.012, r, 1)(0, 0, "#c3c9de");
      sprite(m, mod(p + late), r, [".kk..kk.", "dccccccd", "dcwccwcY", "dcwccwcY", "dccccccd", ".kk..kk."], 4, 2.5, { k: "#15171e", c, d: dark, w: "#bfe6ff", Y: "#ffe98c" });
    };
    // They pass each other.
    car(wave(p, 1) * 0.05, 21.2, "#ff5e6c", "#c23048");
    car(0.12 - wave(p, 1) * 0.05, 23.6, "#ffc83c", "#d99a14");
    car(0.5 + wave(p, 1, 0.3) * 0.04, 21.2, "#4f8df5", "#2a5cc0");
    car(0.62 - wave(p, 1, 0.3) * 0.04, 23.6, "#5fcf7a", "#2f9450");
    return m;
  },

  // The frames of the full sets (their cards and banners are in marketSets.ts).
  "frame-set-ocean"(_, p) {
    const m = blank();
    ring(m, 19.2, 26, (a, r) => {
      const top = 23.4 + Math.sin(a * TAU * 8 - p * TAU) * 0.9;
      return r > top ? null : r > top - 1 ? "#ffffff" : r > top - 2 ? "#8fd4ff" : r < 20.2 ? "#ffcf6e" : Math.sin(a * TAU * 6 + r * 2 + p * TAU) > 0.7 ? "#4f9dd0" : "#0f4d80";
    });
    const whale = ["w..........", ".w..aaaaa..", "aa.aaaaaaa.", ".aaaaaaaKaa", "..aaabbbbbb", "...abbbbbb."];
    sprite(m, p, 22.4 + wave(p, 3) * 0.5, whale, 5, 4, { a: "#5b9be0", b: "#e4f3ff", K: "#15171e", w: "#5b9be0" });
    for (let i = 0; i < 3; i++) {
      const [x, y] = at(p + 0.03 + i * 0.012, 25.6 + i * 0.6 + wave(p, 6, i / 3) * 0.6);
      dot(m, x, y, "#ffffff");
    }
    for (const [late, c] of [[0.36, "#ff8a3c"], [0.44, "#ffd84f"], [0.52, "#ff8a3c"]] as const) sprite(m, mod(p + late), 22, ["a..aa.", "aaabaK", "a..aa."], 3, 1, { a: c, b: "#ffffff", K: "#15171e" });
    // Shells and a star at the bottom.
    art(m, ["..a..", "aabaa", ".aaa.", "a...a"], 5, 43, { a: "#ffb03c", b: "#ffe0a0" });
    art(m, [".ppp.", "pwpwp", "pwpwp", ".ppp."], 41, 44, { p: "#ff9ec0", w: "#ffe3ee" });
    return m;
  },
  "frame-set-sakura"(t, p) {
    const m = blank();
    ring(m, 19.2, 22.6, (a, r) => (r > 21.9 ? "#8f2a2c" : r < 20 ? "#ffcf6e" : a > 0.55 && a < 0.95 ? "#ee6a58" : "#d9483c"));
    for (let i = 0; i < 12; i++) dot(m, ...at(i / 12, 21), "#ffcf6e");
    // Flowers grow over the upper left and the lower right.
    [[0.66, 22], [0.72, 24], [0.78, 22], [0.83, 24.4], [0.88, 22.4], [0.93, 24], [0.98, 22.4], [0.16, 23.6], [0.21, 22.2], [0.36, 23.4], [0.41, 22.4]].forEach(([a, r], i) => {
      const [x, y] = at(a, r + wave(p, 1, i * 0.23) * 0.5);
      const [c, d] = i % 3 ? ["#ffb3cd", "#ff7fa8"] : ["#ffe9f1", "#ffb3cd"];
      dot(m, x - 1, y - 2, c, 3, 5);
      dot(m, x - 2, y - 1, c, 5, 3);
      dot(m, x - 1, y - 1, d);
      dot(m, x + 1, y + 1, d);
      dot(m, x, y, "#ffd84f");
    });
    // A lantern swings on each side.
    for (const [x, late] of [[5, 0], [44, 0.3]] as const) {
      const s = Math.round(wave(p, 1, late) * 1.4);
      dot(m, x + 1, 38, "#5a3626", 1, 4);
      art(m, ["kkk", "lrl", "lrl", "lrl", "kkk", ".y."], x + s, 42, { k: "#5a3626", l: "#ff5a4c", r: "#ffd08a", y: "#ffcf3c" });
    }
    const legs = t % 4 < 2 ? "..k.k..k.k." : "...kk..kk..";
    sprite(m, p, 22.4, [".........o.o", "wo.......ooo", "ooo.....oKok", ".ooooooooow.", "..oooooooo..", legs], 5, 5, { o: "#ff8a3c", w: "#ffffff", K: "#15171e", k: "#5a3626" });
    for (let i = 0; i < 6; i++) {
      const q = mod(any(i, 5) + p);
      out(m, 4 + any(i, 6) * 44 + wave(q, 2) * 2, 4 + q * 46, i % 2 ? "#ff86ad" : "#ffc2d6", 2, 1);
    }
    return m;
  },
  "frame-set-forest"(t, p) {
    const m = blank();
    // Two vines go around each other.
    for (let i = 0; i < 220; i++) {
      const a = i / 220;
      dot(m, ...at(a, 21 + Math.sin(a * TAU * 9) * 1.4), "#7a5a46", 2, 2);
    }
    ring(m, 19.2, 20.6, (a) => (a > 0.55 && a < 0.95 ? "#5fc08a" : "#3f9a6c"));
    for (let i = 0; i < 220; i++) {
      const a = i / 220;
      dot(m, ...at(a, 21 - Math.sin(a * TAU * 9) * 1.4), i % 5 ? "#4fae7a" : "#8fe0a8", 1, 2);
    }
    for (let i = 0; i < 18; i++) dot(m, ...at(i / 18 + wave(p, 1, i / 6) * 0.004, 23.6), i % 2 ? "#7fd36a" : "#3f9a6c", 2, 2);
    const cap = ["..rrr..", ".rwrrr.", "rrrrwrr", "rwrrrrr", "..ccc..", "..cCc..", "..ccc.."];
    art(m, cap, 3, 41, { r: "#ff5e6c", w: "#ffffff", c: "#fff0dc", C: "#ffe14d" });
    art(m, cap, 42, 41, { r: "#b98cff", w: "#ffffff", c: "#fff0dc", C: "#ffe14d" });
    art(m, [".ooo.", "owoow", "..c..", "..c.."], 10, 46, { o: "#58c8f0", w: "#ffffff", c: "#fff0dc" });
    // A fairy flies around and leaves light behind.
    for (let i = 1; i < 12; i++) if ((t + i) % 3) dot(m, ...at(p - i * 0.014, 23.4 + wave(p, 3) + (i % 3) - 1), i % 2 ? "#fff0a0" : "#ff9ec0");
    const open = t % 2 ? "ww" : ".w";
    sprite(m, p, 23.4 + wave(p, 3), [`${open}..L.L.`, `${open}...G..`, "wwbbbbbb", ".wbKbbKb", "..bPKKPb", "..b.bb.b"], 4, 3, { w: "#d9f4ff", L: "#e9ff5e", G: "#a5bc2a", b: "#9aabff", K: "#15171e", P: "#ff8a70" });
    for (let i = 0; i < 8; i++) if (wave(p, 1, any(i, 3)) > -0.1) dot(m, ...at(any(i, 4), 24 + any(i, 5) * 3), "#e9ff5e", 2, 2);
    return m;
  },
  "frame-set-ice"(_, p) {
    const m = blank();
    // Crystals of ice stand around the ring.
    for (let i = 0; i < 26; i++) {
      const a = i / 26;
      const long = 2.4 + any(i, 3) * 3.4;
      const lit = mod(a - p) < 0.1;
      for (let k = 0; k < long; k += 0.5) {
        const [x, y] = at(a, 21.8 + k);
        const wide = k > long - 1.2 ? 1 : 2;
        dot(m, x, y, lit ? "#ffffff" : i % 4 === 0 ? "#c9b2ff" : k < long / 2 ? "#7fc4f7" : "#bfe6ff", wide, wide);
      }
    }
    ring(m, 19.2, 22.2, (a, r) => (r > 21.5 ? "#4f8fd6" : mod(a - p) < 0.06 ? "#ffffff" : a > 0.55 && a < 0.95 ? "#f1faff" : "#c4e6ff"));
    const g = ["..kkkk..", ".kWkkWk.", ".kKooKk.", "kkwwwwkk", "k.wwww.k", "..wwww..", "..o..o.."];
    [0, 0.5].forEach((late) => {
      sprite(m, mod(p + late), 21.4 + Math.max(0, wave(p, 4, late)) * 0.8, g, 4, 6, { k: "#2b3560", W: "#ffffff", w: "#ffffff", K: "#15171e", o: "#ffb03c" });
      for (let i = 1; i < 6; i++) dot(m, ...at(p + late - 0.03 - i * 0.012, 21.8), "#ffffff");
    });
    [[6, 8], [45, 9], [5, 42], [46, 43], [25, 0]].forEach(([x, y], i) => star(m, x, y, wave(p, 1, i * 0.31), "#ffffff", "#a9dcff"));
    return m;
  },
  "frame-set-city"(t, p) {
    const m = blank();
    ring(m, 19.2, 24.6, (a, r) => {
      if (r < 20.2 || r > 23.8) return "#170b34";
      const part = mod(a * 12);
      if (part < 0.12) return "#170b34";
      const on = mod(Math.floor(a * 12) / 12 - p) < 0.5;
      const pink = Math.floor(a * 12) % 2 === 0;
      if (r > 21.3 && r < 22.8) return pink ? (on ? "#ff8af0" : "#6a2470") : on ? "#a9f8ff" : "#1c5f7a";
      return pink ? (on ? "#c93ab8" : "#3a1650") : on ? "#1fa6c9" : "#143a55";
    });
    const c = { w: "#d9f7ff", r: "#ff2f4c", Y: "#fff0a0" };
    const car = ["...cccc..", "..cwcwwc.", "rcccccccY", ".cc...cc."];
    [["#ff5e9c", 0], ["#ffd84f", 0.33], ["#4ff0c8", 0.66]].forEach(([colour, late]) => {
      for (let i = 0; i < 7; i++) dot(m, ...at(p + Number(late) - 0.035 - i * 0.008, 25), i < 3 ? "#ff8a5c" : "#a02f60");
      sprite(m, mod(p + Number(late)), 25 + wave(p, 2, Number(late)) * 0.6, car, 4, 2, { ...c, c: String(colour) });
    });
    // Signs of light in the corners.
    const lit = t % 12 > 1;
    art(m, ["a.a", "aaa", "aaa", ".a."], 3, 45, { a: lit ? "#ff5ee0" : "#7a2470" });
    art(m, ["..a", ".aa", "aaa", ".a.", "a.."], 46, 44, { a: t % 16 > 2 ? "#ffe14d" : "#7a6420" });
    return m;
  },
  "frame-set-castle"(t, p) {
    const m = blank();
    // Stones with teeth, like the top of a tower.
    ring(m, 19.2, 24.4, (a, r) => {
      const i = Math.floor(a * 32);
      if (r > 22.8) return i % 2 ? null : a > 0.55 && a < 0.95 ? "#b9b2d4" : "#8d86a8";
      const row = r > 21 ? 1 : 0;
      return mod(a * 24 + row * 0.5) < 0.14 || (r > 20.8 && r < 21.2) ? "#5d5680" : a > 0.55 && a < 0.95 ? "#b9b2d4" : any(Math.floor(a * 24 + row * 0.5), row) > 0.7 ? "#7f789c" : "#9a93b6";
    });
    // A torch on each side, and a shield below.
    for (const x of [2, 47]) {
      dot(m, x, 29, "#5a3d2e", 3, 7);
      const tall = 5 + Math.round(wave(p, 5, x / 9));
      dot(m, x, 29 - tall, "#ff8a2c", 3, tall);
      dot(m, x + 1, 27 - tall, "#ff8a2c", 1, 2);
      dot(m, x + 1, 30 - tall, "#ffe14d", 1, tall - 1);
    }
    art(m, ["yyyyyyyyy", "ybbbyrrry", "ybbbyrrry", "yyyyyyyyy", "yrrrybbby", ".yrrybby.", "..yryby..", "...yyy..."], 21, 43, { y: "#ffcf3c", b: "#4f8df5", r: "#e8435a" });
    const drake = ["......r....", ".....rrr...", "g...rrrr.yy", ".gg.ggggggK", "..gggggggggo", "...ggbbbg..."];
    const down = ["...........", "g........yy", ".gg.ggggggK", "..gggggggggo", "...grrrbg...", "....rr......"];
    sprite(m, p, 24, t % 6 < 3 ? drake : down, 5, 4, { g: "#3fae7a", b: "#d9f0a8", r: "#ff8a4c", y: "#ffcf6e", K: "#15171e", o: "#2a7a55" });
    if (t > 7 && t < 14) for (let k = 0; k < 6; k++) body(m, p + 0.05 + k * 0.0075, 24, 1)(0, 0, k < 2 ? "#fff0a0" : k < 4 ? "#ffb03c" : "#ff6a3c");
    return m;
  },
  "frame-set-galaxy"(t, p) {
    const m = blank();
    // Clouds of stars turn in the ring.
    ring(m, 19.2, 25.4, (a, r) => {
      const v = Math.sin(a * TAU * 3 + r * 0.9 - p * TAU) + Math.sin(a * TAU * 5 - r * 0.6 + p * TAU) * 0.6;
      const end = 24.4 + Math.sin(a * TAU * 6 + p * TAU) * 0.8;
      return r > end ? null : v > 1.1 ? "#ffb8e6" : v > 0.55 ? "#c25ad0" : v > -0.1 ? "#6f4bd8" : v > -0.8 ? "#372a94" : "#1b1650";
    });
    for (let i = 0; i < 26; i++) if (wave(p, 1, any(i, 13)) > -0.4) dot(m, ...at(any(i, 11), 20 + any(i, 12) * 4), i % 4 ? "#ffffff" : "#fff0a0");
    // A planet with a ring, a man in a space suit, and a small ship with a visitor.
    const [x, y] = [44, 43];
    ball(m, x, y, 4.6, "#d9703c");
    ball(m, x - 0.8, y - 0.8, 3.6, "#ffa86a");
    dot(m, x - 3, y + 1, "#e87a48", 6);
    for (let i = -7; i <= 7; i++) dot(m, x + i, y + 1 - i * 0.3, mod(i + t, 12) < 3 ? "#ffffff" : "#d9c4ff");
    sprite(m, p, 23.2 + wave(p, 2) * 0.8, [".wwwww..", "wBBBBBw.", "wBKBKBwo", "wBBBBBw.", ".wwwww..", ".wrwww..", "ww...ww."], 3, 4, { w: "#ffffff", B: "#9aabff", K: "#15171e", r: "#ff5e6c", o: "#ffb03c" });
    sprite(m, mod(p + 0.5), 23.6 + wave(p, 3) * 0.8, ["...lll...", "..lgggl..", "..lKgKl..", ".ssssssss", "sYsYsYsYs", "..sssss.."], 4, 4, { l: "#bfe4ff", g: "#8ff06a", K: "#15171e", s: "#8f9ad0", Y: t % 6 < 3 ? "#ffe14d" : "#ff8a70" });
    const q = mod(p * 2);
    if (q < 0.4) for (let i = 0; i < 6; i++) out(m, 1 + q * 26 - i, 12 - q * 22 + i * 0.8, i < 2 ? "#ffffff" : "#9fe4ff");
    return m;
  },
  "frame-set-candy"(t, p) {
    const m = blank();
    // A stick of candy whose stripes turn.
    ring(m, 19.2, 24, (a, r) => (r > 23.3 ? "#d94a78" : mod(a * 16 - p * 2 + (r - 19) * 0.09) < 0.5 ? (r > 21.6 ? "#ff5e8c" : "#ff8fb0") : r > 21.6 ? "#ffe3ec" : "#ffffff"));
    for (const [x, y, c, late] of [[5, 7, "#58c8f0", 0], [46, 8, "#ffc83c", 0.5]] as const) {
      for (let k = 0; k < 6; k++) dot(m, x + (x < 26 ? k * 0.8 : -k * 0.8), y + 4 + k, "#ffffff", 2, 1);
      ball(m, x, y, 4.6, c);
      for (let i = 0; i < 16; i++) dot(m, x + Math.cos(i / 2.6 + (p + late) * TAU) * i * 0.27, y + Math.sin(i / 2.6 + (p + late) * TAU) * i * 0.27, "#ffffff");
    }
    // Gingerbread people run around on it.
    const arms = t % 4 < 2;
    const man = [".bbbb.", "bKbbKb", "bbrrbb", ".bbbb.", arms ? "wbgb.." : "..bgbw", ".bbbb.", arms ? "bb..b." : ".b..bb"];
    for (const late of [0, 0.12, 0.5]) sprite(m, mod(p + late), 23 + Math.abs(wave(p, 6, late)) * 1.2, man, 3, 6, { b: "#c98246", K: "#3a2418", r: "#e8304f", g: "#7fd36a", w: "#ffffff" });
    art(m, ["..r...", ".www..", "wwwwww", "pppppp", ".bbbb.", ".bbbb."], 3, 44, { r: "#e8304f", w: "#ffffff", p: "#ff9ec0", b: "#c98a58" });
    art(m, ["w..pp..w", "wwpppPww", "wwppPPww", "w..PP..w"], 42, 45, { w: "#ffe3ec", p: "#b98cff", P: "#8f61da" });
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
