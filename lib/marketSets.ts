import { cloud, far, land, water, type Pen, type Scene } from "./dockScenes";
import { FISH, PENGUIN, PENGUIN_C, ROBOT, TAU, bubble, drift, flip, heart, jump, mod, pass, roam, twinkle, type CardScene } from "./marketCards";
import { MOVING_CARDS } from "./marketArt";
import { spot } from "./pixelHill";

export { cardPen, paintCardBack } from "./marketCards";
export { paintBack, pen } from "./dockScenes";

/**
 * The full sets of the Market. The banner and the card of a set are one picture: the banner ends in the colour the
 * card begins with, so a member who wears both has one tall scene. Their frames are in marketFrames.ts.
 */
/** The last rows of a banner go over into the card of its set. */
const melt = ({ w, p }: Pen, set: string, from = 62) => {
  const c = MOVING_CARDS[`card-set-${set}`].sky[0];
  for (let y = from; y < 71; y++) {
    const part = (y - from) / (68 - from);
    if (part >= 1) p(0, y, c, w);
    else for (let x = 0; x < w; x += 2) if (((x / 2 + y * 3) % 4) / 4 < part) p(x, y, c, 2);
  }
};
const star = ({ p }: Pen, x: number, y: number, c = "#ffffff") => {
  p(x - 1, y, c, 3);
  p(x, y - 1, c, 1, 3);
};

/** A big whale that swims to the left. */
function whale({ p }: Pen, x: number, y: number, t: number, k = 1) {
  const long = Math.round(40 * k);
  for (let i = 0; i < long; i++) {
    const a = i / long;
    const half = (a < 0.55 ? 9 * Math.sqrt(Math.max(0, 1 - ((a - 0.3) / 0.31) ** 2)) + (a < 0.3 ? 1 : 0) : 5.2 * (1 - (a - 0.55) / 0.5)) * k;
    const lift = a > 0.5 ? Math.sin(t / 6) * (a - 0.5) * 9 * k : 0;
    p(x + i, y - half + lift, i % 7 === 3 && a < 0.5 ? "#5b93d6" : "#4a82c8", 1, Math.max(1, half * 2));
    if (a < 0.62) p(x + i, y + half * 0.25, i % 3 ? "#d9ecff" : "#a9cbea", 1, half * 0.72);
  }
  const tail = y + Math.sin(t / 6) * 4.4 * k;
  for (let i = 0; i < 8 * k; i++) {
    p(x + long - 2 + i * 0.7, tail - i, "#4a82c8", 3, 2);
    p(x + long - 2 + i * 0.7, tail + i * 0.6, "#3a6cae", 3, 2);
  }
  p(x + 6 * k, y - 1, "#ffffff", 3, 2);
  p(x + 6 * k, y - 1, "#15171e", 2, 2);
  for (let i = 0; i < 7 * k; i++) p(x + 16 * k + i, y + 5 * k + i * 0.6 + Math.sin(t / 5) * 1.5, "#3a6cae", 3, 2);
}
const FOX = ["..............o.o", ".oo...........ooo", "ooow.........oKoo", "wwoo........oooow", ".ooooooooooooooww", "..ooooooooooooo..", "....ooooooooo...."];
const FOX_LEGS = [["....k.k...k.k....", "...k...k.k...k..."], [".....kk....kk....", ".....kk....kk...."]];
const OWL = ["b......b", "bbbbbbbb", "WWWbbWWW", "WKWyyWKW", "WWWyyWWW", "blblblbb", ".blblbb.", "..y..y.."];
const GINGER = [["..bbbbb..", ".bbbbbbb.", ".bKbbbKb.", ".bPbbbPb.", ".bbrrrbb.", "..bbbbb..", "wbbbgbbb.", ".bbbbbbbw", "..bbgbb..", "..bbbbb..", ".bbb..bb.", ".ww......"], ["..bbbbb..", ".bbbbbbb.", ".bKbbbKb.", ".bPbbbPb.", ".bbrrrbb.", "..bbbbb..", ".bbbgbbbw", "wbbbbbbb.", "..bbgbb..", "..bbbbb..", ".bb..bbb.", "......ww."]];
const GINGER_C = { b: "#c98246", K: "#3a2418", P: "#ff9ec0", r: "#e8304f", w: "#ffffff", g: "#7fd36a" };
const BEAR = ["............w..w..", "...........wwwwww.", "..wwwwwwwwwwwKwKw.", ".wwwwwwwwwwwwwwwkk", "wwwwwwwwwwwwwwwww.", "wwwwwwwwwwwwwww...", "wwwwwwwwwwwwww....", ".wwwwwwwwwwwww...."];
const BEAR_LEGS = [[".sss.ss...ss.sss..", ".sss.......ss.sss."], ["..sssss...sssss...", "..ss.ss...ss.ss..."]];
const CAR = ["...cccc....", "..cwwcwwc..", "rccccccccYY", "cccccccccc.", ".bb....bb.."];
const DOG = ["m........m.m", ".m.......mmm", ".mmmmmmmmLmL", ".mmbmmbmmmmm", ".mmmmmmmmm..", ".m.m...m.m.."];
const DRAKE = [["......r.............", "......rrr...........", ".......rrrr.......y.", "........rrrr.....gg.", "g.......rrrrr...gKgg", ".gg....gggggggggggg.", "..ggggggggggggggg...", "....gggbbbbbgg......", "......g...g........."], [".................y..", "................gg..", "g..............gKgg.", ".gg....ggggggggggg..", "..ggggggggggggggg...", "....gggrrrrbgg......", "......rrrr..........", ".....rrr............", "....rr.............."]];
const crown = ({ art }: Pen, x: number, y: number) => art(["y.y.y", "yyyyy", "yryby"], x, y, { y: "#ffcf3c", r: "#ff5e7c", b: "#58b8ff" });
const lamp = ({ p, disc }: Pen, x: number, y: number, sway: number, c = "#ff5a4c") => {
  for (let i = 0; i < 4; i++) p(x + (sway * i) / 4, y + i, "#5a3626");
  disc(x + sway, y + 8, 4, c);
  p(x + sway - 1, y + 5, "#ffd08a", 3, 7);
  p(x + sway - 2, y + 3, "#5a3626", 5, 1);
  p(x + sway - 2, y + 12, "#5a3626", 5, 1);
  p(x + sway, y + 13, "#ffcf3c", 1, 3);
};
const mushroom = ({ p, disc }: Pen, x: number, foot: number, r: number, c: string, lit: boolean) => {
  p(x - r * 0.45, foot - r * 1.5, "#f3e2c8", Math.round(r * 0.9), Math.round(r * 1.5));
  p(x + r * 0.2, foot - r * 1.5, "#cdb798", Math.round(r * 0.25), Math.round(r * 1.5));
  disc(x, foot - r * 1.4, r, c, -Infinity, foot - r * 1.4);
  for (const [a, b] of [[-0.55, -1.75], [0.1, -2.1], [0.55, -1.7]]) p(x + a * r, foot + b * r, "#fff4e0", Math.max(2, r / 4), Math.max(2, r / 4));
  p(x - 1, foot - 5, "#7a4a35", 3, 5);
  if (r > 7) p(x - 2, foot - 11, lit ? "#ffe14d" : "#e0a83c", 4, 3);
};

/* ------------------------------ the banners ------------------------------ */
export const SCENES: Scene[] = [
  {
    id: "banner-set-ocean", sky: ["#2b6fe0", "#4f9df5", "#8fc6ff", "#c9e6ff"],
    back(g) {
      cloud(g, g.w - 60, 30, 1, "#ffffff", "#dcecff");
      cloud(g, 34, 26, 1, "#ffffff", "#dcecff");
      g.disc(g.w - 24, 24, 6, "#fff3b0");
    },
    live(g, t) {
      const { w, p } = g;
      // A small ship on the waves, and the tail of the whale from below.
      const y = 41 + Math.round(Math.sin(t / 9));
      const x = w - 58 + Math.sin(t / 40) * 8;
      for (let j = 0; j < 7; j++) p(x + j, y + j, j < 2 ? "#e0a25a" : "#8a5230", 32 - j * 2);
      p(x + 14, y - 20, "#6b4030", 2, 20);
      for (let j = 0; j < 14; j++) p(x + 17, y - 19 + j, j % 6 < 3 ? "#ff6a5c" : "#ffffff", 4 + Math.sin((j / 14) * 3.1) * 8);
      for (let j = 0; j < 11; j++) p(x + 12 - j * 0.8, y - 16 + j, "#ffffff", 1 + j * 0.8);
      g.who("mimo", x + 1, y + 1, t);
      p(0, 47, "#1f78c4", w, 24);
      for (let i = 0; i < w; i++) p(i, 46 + Math.round(Math.sin(i / 6 + t / 6) + Math.sin(i / 11 - t / 9) * 0.8), "#e4f7ff", 1, 2);
      for (let i = 0; i < w; i++) p(i, 53 + Math.round(Math.sin(i / 9 + t / 8)), "#19649f", 1, 18);
      const up = jump(t, 60, 34, 15);
      if (up > 1) {
        const [a, b] = [w * 0.44, 50 - up];
        for (let i = 0; i < 9; i++) for (const s of [-1, 1]) p(a + s * i, b - i * 0.5 + (i > 6 ? 1 : 0), "#3a6cae", 2, 4);
        p(a - 1, b + 2, "#3a6cae", 4, up);
        for (let i = 0; i < 6; i++) p(a - 9 + i * 4, 47 - mod(t + i * 3, 8), "#ffffff", 1, 2);
      }
      melt(g, "ocean", 56);
    },
  },
  {
    id: "banner-set-sakura", sky: ["#ffc2d4", "#ffd0da", "#ffdee0", "#ffeae4"],
    back(g) {
      const { w, p, disc } = g;
      disc(w - 40, 28, 12, "#ff7f7a");
      // The mountain with snow.
      for (let j = 0; j < 38; j++) {
        const half = 5 + j * 1.5;
        p(w * 0.5 - half, 28 + j, "#9aa5dc", half * 2);
        p(w * 0.5 - half, 28 + j, "#b6bfec", half * 0.8);
        if (j < 9) p(w * 0.5 - half, 28 + j, "#ffffff", j < 6 ? half * 2 : half * 1.2);
      }
      // A tower with five roofs.
      for (let i = 0; i < 5; i++) {
        const y = 62 - i * 9;
        const half = 13 - i * 1.7;
        p(w - 30 - half * 0.6, y - 6, "#fff4e6", half * 1.2, 7);
        p(w - 31, y - 4, "#8a3a3a", 3, 5);
        for (let j = 0; j < 3; j++) p(w - 30 - half + j, y - 7 - j, j ? "#c2413c" : "#8f2a2c", (half - j) * 2);
        p(w - 31 - half, y - 9, "#c2413c", 2, 2);
        p(w - 31 + half, y - 9, "#c2413c", 2, 2);
      }
      p(w - 31, 14, "#ffcf6e", 2, 6);
    },
    live(g, t) {
      const { w, p, disc } = g;
      for (let i = 0; i < 3; i++) for (let k = 0; k < 34; k++) p(mod(i * 70 + t * 0.2 + k, w + 40) - 30, 55 + i * 3 + Math.sin(k / 6), "#fff4f2", 1, 3);
      // A branch full of flowers comes in from the left and moves in the wind.
      for (let i = 0; i < 74; i++) p(i, 20 + i * 0.1 + Math.sin(i / 9) * 2 + Math.sin(t / 14) * (i / 74) * 1.5, "#6b4030", 1, i < 30 ? 3 : 2);
      for (let i = 0; i < 26; i++) {
        const x = spot(i, 1) * 78;
        disc(x, 19 + x * 0.1 + (spot(i, 2) - 0.5) * 13 + Math.sin(t / 14 + i) * 0.8, 2 + spot(i, 3) * 2, ["#ff9ec0", "#ffb8d0", "#ffd9e6"][i % 3]);
      }
      for (let i = 0; i < 18; i++) p(mod(spot(i, 5) * w + t * (0.5 + spot(i, 6) * 0.4), w), mod(spot(i, 7) * 70 + t * 0.6, 70), i % 2 ? "#ff86ad" : "#ffffff", i % 3 ? 2 : 1);
      for (let i = 0; i < 3; i++) {
        const x = mod(t * 0.7 + i * 9, w + 30) - 15;
        const up = mod(t + i * 3, 8) < 4 ? -1 : 1;
        p(x - 2, 30 + i * 3 + up, "#4a4f7a", 2);
        p(x, 30 + i * 3, "#4a4f7a", 2);
        p(x + 2, 30 + i * 3 + up, "#4a4f7a", 2);
      }
      melt(g, "sakura");
    },
  },
  {
    id: "banner-set-forest", sky: ["#0f2f4a", "#144058", "#1a5264", "#226670"],
    back(g) {
      const { w, p, disc } = g;
      disc(w * 0.55, 30, 13, "#fff3c0");
      disc(w * 0.55 - 4, 27, 3, "#f0dc98");
      disc(w * 0.55 + 5, 34, 2, "#f0dc98");
      // Dark trees far away, then two big ones.
      for (let i = 0; i < w / 11; i++) for (let j = 0; j < 26; j++) p(i * 11 + 4 - j / 4, 38 + j + spot(i, 2) * 7, "#123c4c", 2 + j / 2);
      for (const [x, r] of [[w - 14, 20], [w - 46, 11], [10, 17]]) {
        p(x - 3, 40, "#4a3440", 7, 31);
        for (let i = 0; i < 16; i++) disc(x + Math.cos(i) * r * 0.75, 25 + Math.sin(i * 1.7) * r * 0.5, r * 0.45, ["#1f6a58", "#2a8066", "#185548"][i % 3]);
      }
      p(w - 40, 44, "#5a4048", 24, 3);
    },
    live(g, t) {
      const { w, p } = g;
      for (let i = 0; i < 16; i++) if (mod(t + i * 9, 40) > 8) p(spot(i, 1) * w, 12 + spot(i, 2) * 20, "#dfe9ff");
      // Two owls on a branch; they shut their eyes in turn.
      for (const [x, late] of [[w - 38, 0], [w - 27, 17]]) {
        const shut = mod(t + late, 34) < 4;
        g.art(OWL.map((r, i) => (shut && i > 1 && i < 5 ? (i === 3 ? "KKKyyKKK" : "bbbbbbbb") : r)), x, 36, { b: late ? "#c98a58" : "#9a7ac0", l: "#fff0d8", W: "#ffffff", K: "#15171e", y: "#ffb03c" });
      }
      // A fairy with a wand leaves light behind.
      const at = (q: number): [number, number] => [w * 0.42 + Math.cos(q / 16) * w * 0.3, 40 + Math.sin(q / 8) * 9];
      for (let i = 1; i < 14; i++) if ((t + i) % 3) p(at(t - i * 1.2)[0] + 6, at(t - i * 1.2)[1] - 4, i % 2 ? "#fff0a0" : "#ff9ec0");
      const [x, y] = at(t);
      const wing = t % 2 ? 5 : 3;
      p(x - wing + 1, y - 9, "#d9f4ff", wing, 5);
      p(x + 12, y - 9, "#d9f4ff", wing, 5);
      g.who("mimo", x, y, t, "held");
      for (let i = 0; i < 12; i++) if (mod(t + i * 7, 30) > 10) p(spot(i, 5) * w + Math.sin(t / 10 + i) * 4, 34 + spot(i, 6) * 32, "#e9ff5e", 2, 2);
      melt(g, "forest");
    },
  },
  {
    id: "banner-set-ice", sky: ["#101c56", "#17297a", "#20409a", "#2f66b8"],
    back(g) {
      const { w, p } = g;
      far(g, (x) => 54 - 12 * Math.abs(Math.sin(x / 19 + 1)), "#4f8fd0");
      far(g, (x) => 58 - 8 * Math.abs(Math.sin(x / 11)), "#7fb8ea");
      // The castle of ice.
      const tower = (x: number, top: number, wide: number) => {
        p(x, top, "#a9dcff", wide, 71 - top);
        p(x, top, "#e4f6ff", Math.ceil(wide / 3), 71 - top);
        for (let j = 0; j < wide + 3; j++) p(x + wide / 2 - j / 2, top - wide - 3 + j, j < 4 ? "#ffffff" : "#6fb4f0", j + 1);
        p(x + wide / 2 - 1, top + 5, "#2f66b8", 2, 5);
      };
      tower(w - 66, 40, 8);
      tower(w - 20, 40, 8);
      tower(w - 55, 33, 10);
      tower(w - 32, 33, 10);
      tower(w - 45, 27, 13);
      p(w - 42, 58, "#17297a", 8, 13);
    },
    live(g, t) {
      const { w, p } = g;
      for (let i = 0; i < 24; i++) if (mod(t + i * 7, 50) > 6) p(spot(i, 1) * w, 11 + spot(i, 2) * 24, "#dfe9ff");
      // Northern lights over it.
      for (let x = 0; x < w; x += 2) {
        const y = 18 + Math.sin(x / 13 + t / 14) * 4 + Math.sin(x / 29 - t / 20) * 3;
        const tall = 9 + Math.sin(x / 7 + t / 9) * 4;
        p(x, y, "rgba(110,245,190,.5)", 1, tall);
        p(x, y + tall * 0.6, "rgba(190,140,255,.35)", 2, tall * 0.7);
      }
      for (let i = 0; i < 26; i++) p(mod(spot(i, 5) * w + Math.sin(t / 9 + i) * 3, w), mod(spot(i, 6) * 70 + t * 0.6, 70), "#ffffff", i % 3 ? 1 : 2, i % 3 ? 1 : 2);
      for (let i = 0; i < 5; i++) if (mod(t + i * 11, 40) < 6) star(g, w - 62 + spot(i, 8) * 52, 30 + spot(i, 9) * 26);
      for (const x of [w - 40, w - 24 + 28]) for (let i = 0; i < 6; i++) p(x + i, 9 + Math.sin(i / 2 - t / 3), "#ff7fa5", 1, 3);
      melt(g, "ice");
    },
  },
  {
    id: "banner-set-city", sky: ["#180b38", "#2a1052", "#471870", "#7a2486"],
    back(g) {
      const { w, p, disc } = g;
      disc(w * 0.6, 40, 16, "#ff5ea8");
      for (let j = 0; j < 6; j++) p(w * 0.6 - 17, 36 + j * 4, "#7a2486", 34, 1 + j * 0.4);
      for (let i = 0; i < w / 13 + 1; i++) {
        const tall = 18 + spot(i, 4) * 25;
        p(i * 13, 71 - tall, "#25124e", 12, tall);
        for (let y = 73 - tall; y < 70; y += 4) for (let x = 2; x < 10; x += 4) if (spot(i + x, y) > 0.45) p(i * 13 + x, y, ["#4ff0ff", "#ffd84f", "#ff5ee0"][Math.floor(spot(y, i) * 3)], 2, 2);
      }
      for (const [x, top, wide] of [[w - 32, 24, 18], [18, 32, 20]]) {
        p(x, top, "#160a34", wide, 50);
        p(x + wide / 2, top - 9, "#4a2a80", 1, 9);
      }
    },
    live(g, t) {
      const { w, p } = g;
      for (let i = 0; i < 20; i++) if (mod(t + i * 7, 50) > 6) p(spot(i, 1) * w, 11 + spot(i, 2) * 16, "#c9b8ff");
      // Signs of light, and flying cars on two levels.
      const on = mod(t, 40) > 3;
      const c = on ? "#4ff0ff" : "#1f5f7a";
      for (const [a, b, l, h] of [[0, 0, 14, 1], [0, 18, 14, 1], [0, 0, 1, 19], [13, 0, 1, 19]]) p(w - 30 + a, 30 + b, c, l, h);
      g.art(["a...a", "aa.aa", "a.a.a", "a...a"], w - 26, 33, { a: on ? "#ff5ee0" : "#6a2470" });
      heart(g, w - 25, 41 + (t % 12 < 6 ? 0 : 1), on ? "#ff5ee0" : "#6a2470");
      for (let i = 0; i < 5; i++) p(21, 37 + i * 5, mod(Math.floor(t / 4) - i, 5) === 0 ? "#fff0a0" : "#ffb03c", 14, 3);
      for (const x of [w - 23, 28]) p(x, x > 50 ? 14 : 22, t % 12 < 6 ? "#ff5e6c" : "#6a1f40", 1, 2);
      const cars: [number, number, number, string][] = [[0, 25, 1.5, "#ff5e9c"], [0.5, 29, 1.2, "#ffd84f"], [0.3, 47, 1.9, "#4ff0c8"]];
      cars.forEach(([late, y, speed, col], i) => {
        const x = pass(g, t, speed, 24, late);
        for (let k = 0; k < 9; k++) p((i === 1 ? w - x : x - 9) + k, y + 2, i === 1 ? "#ff8a5c" : "#ff5e6c", 1);
        const rows = i === 1 ? flip(CAR) : CAR;
        g.art(rows, i === 1 ? w - x - 11 : x, y, { c: col, w: "#d9f7ff", r: "#ff2f4c", Y: "#fff0a0", b: "#4ff0ff" });
      });
      melt(g, "city");
    },
  },
  {
    id: "banner-set-castle", sky: ["#4a3aa8", "#8a55b8", "#e07fa0", "#ffb98a"],
    back(g) {
      const { w, p, disc } = g;
      disc(w * 0.34, 46, 9, "#fff0b0");
      cloud(g, w * 0.4, 32, 1, "#ffc9c0", "#e79aa6");
      far(g, (x) => 56 - 6 * Math.sin(x / 17), "#a8588a");
      const wall = (x: number, top: number, wide: number, roof: boolean) => {
        p(x, top, "#8d86a8", wide, 71 - top);
        p(x, top, "#a9a2c4", Math.ceil(wide / 3), 71 - top);
        for (let i = 0; i < 10; i++) p(x + spot(i, x) * (wide - 3), top + 4 + spot(x, i) * (66 - top), "#756e92", 3);
        for (let i = 0; i < wide; i += 4) p(x + i, top - 3, "#8d86a8", 2, 3);
        if (roof) for (let j = 0; j < wide + 1; j++) p(x + wide / 2 - (j + 1) / 2 - 1, top - wide - 3 + j, j % 4 ? "#c2413c" : "#a02f34", j + 3);
        p(x + wide / 2 - 1, top + 6, "#ffd84f", 3, 5);
      };
      wall(w - 70, 50, 62, false);
      wall(w - 74, 40, 12, true);
      wall(w - 16, 40, 12, true);
      wall(w - 50, 34, 20, true);
      p(w - 44, 57, "#4a2f3e", 9, 14);
    },
    live(g, t) {
      const { w, p } = g;
      // Flags.
      for (const [x, y, c] of [[w - 68, 19, "#ffd84f"], [w - 10, 19, "#ffd84f"], [w - 41, 5, "#58b8ff"]] as const) {
        p(x, y, "#5a3d2e", 1, 7);
        for (let i = 0; i < 8; i++) p(x + 1 + i, y + Math.round(Math.sin(i / 2 - t / 3)), c, 1, 4);
      }
      // The dragon flies around the castle.
      const [x, back] = roam(t, 2, w - 24, 0.8);
      const rows = DRAKE[Math.floor(t / 3) % 2];
      const y = 27 + Math.sin(t / 9) * 5;
      g.art(back ? flip(rows) : rows, x, y, { g: "#3fae7a", b: "#d9f0a8", r: "#ff8a4c", y: "#ffcf6e", K: "#15171e" });
      if (mod(t, 40) < 12) for (let i = 0; i < 9; i++) p(back ? x - 2 - i : x + 21 + i, y + 5 - i * 0.2, i < 3 ? "#fff0a0" : i < 6 ? "#ffb03c" : "#ff6a3c", 1, 1 + i * 0.4);
      for (let i = 0; i < 4; i++) p(w - 58 + i * 11, 60, mod(t + i * 3, 6) < 3 ? "#ffb03c" : "#ffd84f", 2, 3);
      melt(g, "castle");
    },
  },
  {
    id: "banner-set-galaxy", sky: ["#0b0a2c", "#120f3e", "#1b1552", "#261c66"],
    back(g) {
      const { w, p, disc } = g;
      // A galaxy that turns far away.
      for (let i = 0; i < 260; i++) {
        const a = i / 14;
        const r = i / 9;
        p(w * 0.32 + Math.cos(a) * r, 36 + Math.sin(a) * r * 0.42, ["#5b3fa6", "#8f6cff", "#ff9ed0", "#4f6cd9"][i % 4], i % 5 ? 1 : 2);
      }
      disc(w * 0.32, 36, 3, "#fff0d8");
      // The great planet with its ring.
      disc(w - 40, 40, 19, "#d9703c");
      disc(w - 43, 37, 16, "#ff9a5c");
      for (const [y, half, c] of [[-11, 13, "#ffc48a"], [-4, 17, "#e87a48"], [3, 17, "#ffc48a"], [10, 14, "#c95f34"]] as const) p(w - 41 - half, 40 + y, c, half * 2, 3);
    },
    live(g, t) {
      const { w, p, disc } = g;
      for (let i = 0; i < 44; i++) if (mod(t + i * 7, 50) > 6) p(spot(i, 1) * w, 10 + spot(i, 2) * 58, i % 4 ? "#dfe6ff" : "#fff0a0");
      // Its back half is behind the planet.
      for (const r of [32, 29, 26]) for (let i = 0; i < 150; i++) {
        const [x, y] = [Math.cos((i / 150) * TAU) * r, Math.sin((i / 150) * TAU) * r * 0.24];
        if (y < 0 && Math.hypot(x, y - x * 0.3) < 20) continue;
        p(w - 40 + x, 40 + y - x * 0.3, mod(i + t * 2, 50) < 5 ? "#ffffff" : r === 29 ? "#c9a4ff" : "#ead9ff");
      }
      const a = t / 18;
      disc(w - 40 + Math.cos(a) * 34, 28 + Math.sin(a) * 9, 3, "#cfd6f5");
      disc(w - 41 + Math.cos(a) * 34, 27 + Math.sin(a) * 9, 2, "#ffffff");
      // A shooting star.
      const at = mod(t, 44);
      if (at < 14) for (let i = 0; i < 16; i++) p(w * 0.2 + at * 5 - i, 12 + at * 1.6 - i * 0.32, i < 3 ? "#ffffff" : i < 9 ? "#9fe4ff" : "#4f6cd9");
      melt(g, "galaxy");
    },
  },
  {
    id: "banner-set-candy", sky: ["#ffa9d0", "#ffbedb", "#ffd3e4", "#ffe6ec"],
    back(g) {
      const { w, p, disc } = g;
      cloud(g, 36, 28, 1, "#ffffff", "#ffe0f0");
      // Mountains of ice cream.
      for (const [x, r, c, d] of [[24, 17, "#fff3d6", "#ff7fa5"], [w - 82, 20, "#c9f2e2", "#8a5230"], [w - 8, 18, "#e6d6ff", "#ff7fa5"]] as const) {
        disc(x, 62, r, c);
        disc(x, 62 - r * 0.25, r * 0.95, d, 0, 62 - r * 0.42);
        for (let i = -3; i < 4; i++) p(x + i * r * 0.24, 62 - r * 0.45, d, 3, 3 + spot(i + 9, r) * 6);
        disc(x, 62 - r - 1, 2.5, "#e8304f");
      }
      // A castle of sweets.
      const tower = (x: number, top: number, wide: number, a: string, b: string) => {
        for (let j = 0; j < 71 - top; j++) for (let i = 0; i < wide; i++) p(x + i, top + j, Math.floor((i + j) / 3) % 2 ? a : b);
        disc(x + wide / 2, top - 1, wide * 0.7, "#ff8fbb", 0, top);
        p(x + wide / 2, top - wide - 3, "#ffffff", 1, 6);
        disc(x + wide / 2, top - wide - 3, 2, "#58c8f0");
      };
      tower(w - 58, 42, 9, "#ff5e6c", "#ffffff");
      tower(w - 28, 42, 9, "#58c8f0", "#ffffff");
      p(w - 50, 46, "#ffd9a0", 23, 25);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) p(w - 49 + i * 4, 48 + j * 4, "#f0bc78", 2, 2);
      tower(w - 44, 34, 11, "#b98cff", "#ffffff");
      p(w - 42, 60, "#8a5230", 7, 11);
    },
    live(g, t) {
      const { w, p } = g;
      // Sugar falls, and balloons of sweets fly.
      for (let i = 0; i < 26; i++) p(mod(spot(i, 5) * w + Math.sin(t / 9 + i) * 3, w), mod(spot(i, 6) * 70 + t * 0.5, 70), ["#ffffff", "#58c8f0", "#ffd84f", "#ff5e8c"][i % 4], 2, 1);
      for (let i = 0; i < 3; i++) {
        const x = mod(20 + i * 62 + t * 0.3, w + 20) - 10;
        const y = 24 + i * 6 + Math.sin(t / 10 + i) * 3;
        g.disc(x, y, 5, ["#ff5e8c", "#58c8f0", "#ffc83c"][i]);
        for (let k = 0; k < 14; k++) p(x + Math.cos(k / 2.4 + t / 8) * k * 0.3, y + Math.sin(k / 2.4 + t / 8) * k * 0.3, "#ffffff");
        p(x, y + 5, "#ffffff", 1, 8);
      }
      melt(g, "candy");
    },
  },
];

/* ------------------------------ the cards ------------------------------ */
/** A clear helmet around Mimo or a friend whose left side is at `x`. */
const helmet = ({ p }: Pen, x: number, y: number, c = "#e4f0ff") => {
  for (let a = 0; a < 44; a++) p(x + 7 + Math.cos((a / 44) * TAU) * 10, y + Math.sin((a / 44) * TAU) * 9, c);
  p(x + 1, y - 6, "#ffffff", 3);
  p(x, y - 5, "#ffffff", 1, 3);
};
export const CARD_SCENES: CardScene[] = [
  {
    id: "card-set-ocean",
    back(g) {
      const { p, disc } = g;
      // Light falls in from above.
      for (let i = 0; i < 5; i++) for (let j = 0; j < 40; j++) p(20 + i * 30 + j * 0.4, 18 + j, "rgba(120,200,255,.07)", 9 + j * 0.2);
      far(g, (x) => 58 - 6 * Math.sin(x / 14), "#0a3a63");
      land(g, (x) => 65 - 2 * Math.sin(x / 13), ["#d9c79a", "#b39c6e", "#8f7a54"]);
      // An old ship lies on the ground.
      for (let j = 0; j < 9; j++) p(6 + j * 0.6, 58 + j, j % 3 ? "#5a4038" : "#6f5046", 30 - j);
      p(20, 40, "#5a4038", 2, 19);
      p(13, 45, "#5a4038", 16, 1);
      disc(16, 62, 2, "#1a2f45");
      disc(25, 62, 2, "#1a2f45");
    },
    live(g, t) {
      const { w, p, top } = g;
      for (let i = 0; i < 10; i++) bubble(g, spot(i, 8) * w + Math.sin(t / 8 + i) * 2, mod(spot(i, 9) * (top + 60) - t * 0.7, top + 60) - top, "#4f9dd0");
      whale(g, w - pass(g, t, 0.45, 60, 0.45) - 10, 35 + Math.sin(t / 13) * 3, t);
      for (let i = 0; i < 6; i++) {
        const x = pass(g, t, 1.1, 60, 0.3) + (i % 3) * 11;
        g.art(FISH, x, 46 + Math.floor(i / 3) * 6 + Math.sin(t / 5 + i) * 1.5, { a: i % 2 ? "#ffb03c" : "#ff8a5c", b: "#ffffff", K: "#15171e" });
      }
      // Mimo dives, with a lamp in front.
      const mx = w * 0.42 + Math.sin(t / 25) * 10;
      const my = 62 + Math.sin(t / 9) * 3;
      for (let i = 0; i < 16; i++) p(mx + 15 + i, my - 9 - i * 0.35, "rgba(255,240,160,.25)", 1, 3 + i * 0.7);
      g.who("mimo", mx, my, t, "held");
      helmet(g, mx, my - 9, "#ffcf6e");
      for (let i = 0; i < 4; i++) bubble(g, mx + 4 + Math.sin(t / 4 + i) * 2, my - 22 - mod(t + i * 6, 24), "#bfe9ff");
      // The chest opens and shines.
      const open = mod(t, 50) < 24;
      const x = w - 32;
      if (open) for (let i = 0; i < 7; i++) p(x + 2 + i * 2, 55 - mod(t + i * 5, 12), i % 2 ? "#ffe98c" : "#ffffff", 1, 2);
      p(x, 60, "#8a5230", 18, 8);
      p(x, open ? 53 : 56, "#a8683f", 18, 4);
      p(x, 60, "#ffcf3c", 18, 1);
      if (open) p(x + 1, 58, "#ffd84f", 16, 2);
      p(x + 8, 60, "#ffcf3c", 2, 4);
    },
  },
  {
    id: "card-set-sakura",
    back(g) {
      const { w, p } = g;
      far(g, (x) => 45 - 4 * Math.sin(x / 18), "#f5b8cc");
      land(g, () => 54, ["#c5e59a", "#8fc772", "#74ad5a"]);
      // A cherry tree at the side.
      for (let j = 0; j < 36; j++) p(w - 13 + Math.sin(j / 8) * 3, 58 - j, "#7a4a3e", 5 - j / 12);
      for (let i = 0; i < 26; i++) g.disc(w - 13 + Math.cos(i * 2.4) * Math.sqrt(i / 26) * 21, 26 + Math.sin(i * 2.4) * Math.sqrt(i / 26) * 9, 3 + spot(i, 3) * 3, ["#ff9ec0", "#ffb8d0", "#ff86ad", "#ffd3e2"][i % 4]);
      // The gate.
      p(12, 32, "#d9483c", 4, 28);
      p(36, 32, "#d9483c", 4, 28);
      p(7, 28, "#8f2a2c", 38, 2);
      p(8, 30, "#d9483c", 36, 3);
      p(12, 37, "#d9483c", 28, 2);
    },
    live(g, t) {
      const { w, p } = g;
      water(g, t, 62, "#6fc3e8", "#c9ecfa");
      // A bridge goes over the stream.
      const at = (i: number) => 60 - Math.sin((i / 62) * Math.PI) * 11;
      for (let i = 0; i <= 62; i++) {
        p(w / 2 - 25 + i, at(i), "#a8322e", 1, 4);
        p(w / 2 - 25 + i, at(i) - 7, "#e8604c", 1, 2);
        if (i % 10 === 0) p(w / 2 - 25 + i, at(i) - 9, "#e8604c", 2, 9);
      }
      for (const [late, c] of [[0, "#ff7a3c"], [0.4, "#ffffff"], [0.7, "#ffb03c"]] as const) g.art(FISH, pass(g, t, 0.6, 14, late), 65 + Math.sin(t / 7 + late * 9), { a: c, b: c === "#ffffff" ? "#ff6a3c" : "#ffffff", K: "#15171e" });
      // The fox walks over it, the frog sits on the gate.
      const [x, back] = roam(t, w / 2 - 42, w / 2 + 28, 0.5);
      const mid = x + 8 - (w / 2 - 25);
      const y = mid > 0 && mid < 62 ? at(mid) : 60;
      const rows = [...FOX, ...FOX_LEGS[Math.floor(t / 3) % 2]];
      g.art(back ? flip(rows) : rows, x, y - 9, { o: "#ff8a3c", w: "#ffffff", K: "#15171e", k: "#5a3626" });
      g.who("frog", 19, 28, t);
      const sway = Math.sin(t / 9) * 2;
      lamp(g, 20, 39, sway);
      lamp(g, 32, 39, Math.sin(t / 9 + 1) * 2);
      g.who("mimo", w - 34, 61 - jump(t, 40, 9, 5), t, mod(t, 40) < 9 ? "hop" : "stand");
      drift(g, t, 40, ["#ff86ad", "#ffb3cd", "#ffffff"], 0.55, 8);
    },
  },
  {
    id: "card-set-forest",
    back(g) {
      const { w, p } = g;
      // Trunks at both sides, roots and grass.
      for (const x of [-4, w - 9]) {
        p(x, -g.top + 60, "#3a2a3c", 13, g.top + 10);
        p(x + 2, -g.top + 60, "#4a3648", 3, g.top + 10);
      }
      for (let i = 0; i < w / 15; i++) for (let j = 0; j < 30; j++) p(i * 15 + 6 - j / 6, 30 + j + spot(i, 2) * 8, "#0f3440", 2 + j / 3);
      land(g, (x) => 62 - 2 * Math.sin(x / 12), ["#4fae7a", "#2a7a5c", "#1d5c48"]);
      for (let i = 0; i < 14; i++) p(spot(i, 6) * w, 64 + (i % 3) * 2, ["#ff9ec0", "#fff0a0", "#9fe4ff"][i % 3], 2, 2);
    },
    live(g, t) {
      const { w, p, disc } = g;
      const lit = mod(t, 30) > 3;
      for (const x of [w * 0.24, w * 0.76]) disc(x, 52, 15, "rgba(255,225,120,.10)");
      mushroom(g, w * 0.24, 64, 13, "#ff5e6c", lit);
      mushroom(g, w * 0.76, 65, 11, "#b98cff", !lit || t % 2 > 0);
      mushroom(g, w * 0.88, 67, 6, "#ff9a5c", true);
      mushroom(g, w * 0.1, 67, 5, "#58c8f0", true);
      // Smoke from the big one.
      for (let i = 0; i < 3; i++) {
        const at = mod(t * 0.4 + i * 7, 21);
        disc(w * 0.24 + 6 + Math.sin(at / 4) * 2, 32 - at * 0.6, 1 + at / 9, "#7fa6b0");
      }
      // Two fairies fly in circles.
      (["frog", "mimo"] as const).forEach((n, i) => {
        const q = t / 15 + i * 3.14;
        const [x, y] = [w / 2 - 7 + Math.cos(q) * w * 0.2, 41 + Math.sin(q * 2) * 7 + i * 3];
        const wing = (t + i) % 2 ? 6 : 3;
        p(x - wing + 1, y - 9, "#d9f4ff", wing, 3);
        p(x - wing + 2, y - 6, "#a9dcf0", wing - 1, 3);
        p(x + 13, y - 9, "#d9f4ff", wing, 3);
        p(x + 13, y - 6, "#a9dcf0", wing - 1, 3);
        g.who(n, x, y, t + i * 9, "hop");
        for (let k = 1; k < 8; k++) if ((t + k) % 3) p(w / 2 + Math.cos(q - k * 0.08) * w * 0.2, 43 + Math.sin((q - k * 0.08) * 2) * 7 + i * 3 + (k % 3), k % 2 ? "#fff0a0" : "#ff9ec0");
      });
      const [sx, back] = roam(t, w * 0.36, w * 0.56, 0.2);
      g.who("snail", sx, 69, t, "stand", !back);
      for (let i = 0; i < 14; i++) if (mod(t + i * 9, 44) > 16) p(12 + spot(i, 6) * (w - 24) + Math.sin(t / 14 + i) * 6, 24 + spot(i, 7) * 38 + Math.cos(t / 11 + i) * 4, "#e9ff5e", 2, 2);
    },
  },
  {
    id: "card-set-ice",
    back(g) {
      const { w, p } = g;
      // The cave: ice hangs down and grows up.
      for (let i = 0; i < w / 8 + 1; i++) {
        const tall = 5 + spot(i, 3) * 13;
        for (let j = 0; j < tall; j++) p(i * 8 + (j / tall) * 3.5, 19 + j, j < 3 ? "#e4f6ff" : "#8fccf5", 8 - (j / tall) * 7);
      }
      land(g, () => 60, ["#ffffff", "#bfe4fb", "#93cbf0"]);
      for (const [x, tall, c, d] of [[8, 20, "#7fd0ff", "#dff5ff"], [16, 13, "#b9a4ff", "#eee6ff"], [w - 12, 23, "#b9a4ff", "#eee6ff"], [w - 22, 14, "#7fe8e0", "#dffaf6"]] as const) for (let j = 0; j < tall; j++) {
        const half = Math.min(4, 1 + j * 0.7);
        p(x - half, 64 - tall + j, c, half * 2);
        p(x - half, 64 - tall + j, d, half * 0.8);
      }
    },
    live(g, t) {
      const { w, p } = g;
      drift(g, t, 34, ["#ffffff", "#bfe4fb"], 0.4);
      for (let i = 0; i < 8; i++) if (mod(t + i * 9, 40) < 7) star(g, [8, 16, w - 12, w - 22, 40, w - 50, 70, w - 70][i], 46 + spot(i, 9) * 8 - (i > 3 ? 18 : 0));
      // Penguins skate in a row, the bear walks behind.
      const [bx, back] = roam(t, 24, w - 60, 0.28);
      const rows = [...BEAR, ...BEAR_LEGS[Math.floor(t / 4) % 2]];
      g.art(back ? flip(rows) : rows, bx, 50, { w: "#ffffff", s: "#d3e4f5", K: "#15171e", k: "#3a4460" });
      p(bx + (back ? 4 : 9), 55, "#e8503f", 4, 3);
      for (let i = 0; i < 3; i++) {
        const q = t / 12 - i * 0.55;
        const x = w / 2 - 5 + Math.cos(q) * w * 0.36;
        const y = 58 + Math.sin(q) * 3;
        g.art(Math.sin(q) > 0 ? PENGUIN : flip(PENGUIN), x, y - 1, PENGUIN_C);
        crown(g, x + 2, y - 4);
        for (let k = 1; k < 5; k++) p(x + 4 + Math.sin(q) * k * 3, y + 11, "#ffffff", 2);
      }
      g.who("mimo", w / 2 - 7, 69 - jump(t, 30, 10, 7), t, mod(t, 30) < 10 ? "hop" : "stand");
      p(w / 2 - 6, 65 - Math.round(jump(t, 30, 10, 7)), "#ff5e8c", 12, 2);
    },
  },
  {
    id: "card-set-city",
    back(g) {
      const { w, p } = g;
      for (let i = 0; i < w / 26 + 1; i++) {
        p(i * 26, 22 + spot(i, 3) * 9, i % 2 ? "#1d0f42" : "#241350", 25, 40);
        for (let y = 34; y < 54; y += 6) for (let x = 3; x < 22; x += 6) if (spot(i * 3 + x, y) > 0.5) p(i * 26 + x, y, ["#ff5ee0", "#4ff0ff", "#ffd84f"][Math.floor(spot(x, y) * 3)], 3, 3);
      }
      p(0, 59, "#120828", w, 12);
      p(0, 59, "#ff5ee0", w, 1);
      // A stand with warm soup.
      p(w - 48, 36, "#7a2f3c", 42, 23);
      p(w - 44, 42, "#ffd08a", 34, 9);
      p(w - 48, 51, "#c98246", 42, 3);
    },
    live(g, t) {
      const { w, p } = g;
      for (let i = 0; i < 9; i++) p(w - 48 + i * 5, 35, i % 2 ? "#ffffff" : "#ff5e6c", i === 8 ? 2 : 5, 6);
      const on = mod(t, 36) > 2;
      g.art(["a.a.a.a.a...a", ".a..a.a.aa.aa", ".a..a.a.a.a.a", ".a..aaa.a...a"], w - 34, 29, { a: on ? "#4ff0ff" : "#1f5f7a" });
      g.who("frog", w - 34, 52, t);
      p(w - 44, 51, "#c98246", 34, 3);
      p(w - 18, 47, "#ffffff", 8, 4);
      for (let i = 0; i < 3; i++) p(w - 17 + i * 2 + Math.sin(t / 4 + i), 45 - mod(t + i * 4, 8), "#ffffff", 1, 2);
      // Lights in the wet street.
      for (let i = 0; i < 14; i++) p(mod(spot(i, 5) * w + Math.sin(t / 9 + i) * 2, w), 62 + (i % 4) * 2, ["#7a2486", "#1f6f8a", "#8a5a2a"][i % 3], 6 + (i % 3) * 3);
      // Mimo on a flying board, a robot dog runs after it.
      const x = pass(g, t, 1.1, 60, 0.45);
      const y = 60 + Math.sin(t / 5) * 1.5;
      for (let i = 0; i < 18; i++) p(x + 20 - i, y + 1, i < 8 ? "#4ff0ff" : i < 13 ? "#2496c9" : "#1c4f7e", 1);
      p(x + 17, y - 1, "#ff5ee0", 20, 2);
      p(x + 19, y + 1, "#4ff0ff", 4, 1);
      p(x + 31, y + 1, "#4ff0ff", 4, 1);
      g.who("mimo", x + 20, y - 1, t, "held");
      p(x + 21, y - 10, "#15171e", 13, 3);
      p(x + 22, y - 9, "#4ff0ff", 11, 1);
      const legs = Math.floor(t / 2) % 2 ? "..mm...mm..." : ".m..m.m..m..";
      g.art([...DOG, legs], x - 4, 62 - Math.abs(Math.sin(t / 3)) * 3, { m: "#c9d5ee", b: "#ff5ee0", L: "#4ff0ff" });
      const up = mod(t, 6) < 3 ? 0 : 1;
      const [rx] = roam(t, 6, w * 0.42, 0.35, 0.6);
      g.art(ROBOT, rx, 47 - up, { y: "#ff5e6c", m: "#8f9ad0", d: "#1c1240", L: "#ffd84f", n: "#5f6aa6", r: "#4ff0ff", b: "#ff5ee0" });
      for (let i = 0; i < 26; i++) {
        const [a, b] = [mod(spot(i, 3) * w, w), mod(spot(i, 4) * 50 + t * 4, 50) + 20];
        p(a, b, "#5a4aa0", 1, 3);
      }
    },
  },
  {
    id: "card-set-castle",
    back(g) {
      const { w, p } = g;
      // The hall: stones, a red carpet and tall windows.
      for (let y = 20; y < 60; y += 6) for (let x = (y % 12) * 0.8 - 8; x < w; x += 14) p(x, y, "#4a4068", 13, 5);
      p(0, 60, "#6f6490", w, 11);
      for (let x = 0; x < w; x += 16) p(x, 60, "#5d537c", 1, 11);
      p(w * 0.2, 64, "#c2304a", w * 0.8, 5);
      p(w * 0.2, 64, "#ffcf6e", w * 0.8, 1);
      p(w * 0.2, 68, "#ffcf6e", w * 0.8, 1);
      for (const x of [w * 0.36, w * 0.56]) {
        p(x, 27, "#2b2550", 13, 25);
        g.disc(x + 6, 28, 6, "#2b2550");
        for (const [a, b, c] of [[2, 28, "#ff8a5c"], [7, 28, "#58b8ff"], [2, 37, "#ffd84f"], [7, 37, "#ff7fa5"]] as const) p(x + a, b, c, 4, 7);
      }
      // The throne.
      const x = w - 32;
      p(x, 36, "#ffcf3c", 22, 28);
      p(x + 3, 39, "#c2304a", 16, 22);
      p(x - 2, 50, "#f0ac2e", 5, 14);
      p(x + 19, 50, "#f0ac2e", 5, 14);
      for (const a of [0, 10, 20]) p(x + a, 32, "#ffcf3c", 2, 4);
    },
    live(g, t) {
      const { w, p, disc } = g;
      for (const x of [w * 0.29, w * 0.51, w * 0.71]) {
        disc(x + 1, 38, 8, "rgba(255,190,90,.13)");
        p(x, 42, "#5a3d2e", 3, 8);
        const tall = 6 + Math.round(Math.sin(t / 1.6 + x) * 1.6);
        p(x, 42 - tall, "#ff8a2c", 3, tall);
        p(x + 1, 42 - tall * 0.6, "#ffe14d", 1, tall * 0.6);
      }
      // Flags with a coin on them.
      for (const x of [8, 26]) for (let j = 0; j < 20; j++) {
        p(x + Math.sin(j / 5 + t / 8) * (j / 14), 26 + j, "#3a55c9", 11);
        if (j > 6 && j < 12) p(x + 3 + Math.sin(j / 5 + t / 8) * (j / 14), 26 + j, "#ffcf3c", 5);
      }
      // The duck is the king.
      g.who("duck", w - 29, 61, t);
      crown(g, w - 24, 45 + (t % 14 < 5 ? 1 : 0));
      // Mimo is a knight and walks up and down; the badger bows.
      const [x, back] = roam(t, 10, w * 0.5, 0.45);
      const up = mod(t, 4) < 2 ? 0 : 1;
      g.who("mimo", x, 68, t, "walk");
      p(x + 1, 56 - up, "#c3cbe0", 12, 4);
      p(x + 2, 54 - up, "#dfe5f5", 10, 2);
      p(x + 6, 50 - up, "#e8304f", 2, 4);
      p(x + 8, 50 - up, "#e8304f", 3, 2);
      const s = back ? x - 3 : x + 15;
      p(s, 51 - up, "#e8eefc", 2, 12);
      p(s - 2, 62 - up, "#ffcf3c", 6, 1);
      p(s, 63 - up, "#8a5230", 2, 3);
      const down = mod(t, 40) < 14 ? 2 : 0;
      g.who("badger", w * 0.62, 69 + down, t);
      p(0, 71, "#5d537c", w, 2);
    },
  },
  {
    id: "card-set-galaxy",
    back(g) {
      const { w, p, disc } = g;
      disc(w - 20, 34, 8, "#3a8fb0");
      disc(w - 22, 32, 6, "#6fd0d9");
      disc(30, 30, 4, "#c25a8a");
      // Violet ground with holes and crystals.
      land(g, (x) => 60 - 3 * Math.sin(x / 16), ["#b98cff", "#6f4bb8", "#543795"]);
      for (const [x, r] of [[34, 6], [w * 0.62, 8]]) for (let i = -r; i <= r; i++) p(x + i, 67, "#4a2f86", 1, 2);
      for (const [x, tall] of [[6, 14], [12, 9], [w - 8, 16], [w - 15, 10]]) for (let j = 0; j < tall; j++) p(x - Math.min(2, j / 2), 64 - tall + j, "#7ff5e0", Math.min(4, 1 + j));
    },
    live(g, t) {
      const { w, p, disc } = g;
      twinkle(g, t, 60, 46);
      // The rocket flies up and comes back.
      const at = mod(t, 110);
      const high = at < 40 ? 0 : at < 70 ? ((at - 40) / 30) ** 2 * 68 : at < 104 ? ((104 - at) / 34) ** 2 * 68 : 0;
      const [x, y] = [w * 0.62, 64 - high];
      if (high > 0 || at > 34) for (let i = 0; i < 12; i++) p(x - 3 + spot(i, t % 5) * 8, y + i, i < 4 ? "#fff0a0" : i < 8 ? "#ffb03c" : "#ff6a3c", 2, 2);
      if (at > 36 && at < 60) for (let i = 0; i < 6; i++) disc(x + (i - 2.5) * (at - 34) * 0.4, 66, 3, "#cfc4f0");
      for (let j = 0; j < 24; j++) {
        const half = j < 9 ? 1 + j * 0.6 : 6;
        p(x - half, y - 24 + j, j < 7 ? "#ff5e6c" : "#ffffff", half * 2 + 1);
        p(x + half * 0.4, y - 24 + j, j < 7 ? "#c9344c" : "#c3cbe8", half * 0.7);
      }
      disc(x, y - 12, 3, "#4f8df5");
      for (const s of [-1, 1]) p(x + (s < 0 ? -10 : 7), y - 7, "#ff5e6c", 4, 8);
      // Two in space suits float at a line, a small visitor waves.
      (["mimo", "duck"] as const).forEach((n, i) => {
        const [a, b] = [w * (0.2 + i * 0.2) + Math.sin(t / 17 + i * 2) * 6, 48 + i * 7 + Math.sin(t / 11 + i * 3) * 5];
        for (let k = 0; k < 24; k++) p(a - k * 0.9, b - 4 + Math.sin(k / 4 + t / 9) * 2 + k * 0.6, "#8f9ad0");
        g.who(n, a, b, t + i * 7, n === "mimo" ? "held" : "stand");
        helmet(g, a, b - 7);
      });
      const wave = t % 8 < 4 ? 0 : 2;
      const v = w - 40;
      g.art([".g....g.", "..gggg..", ".gggggg.", "gWKggWKg", "gWWggWWg", ".gggggg.", ".ggKKgg.", "..gggg..", ".gggggg.", "..g..g.."], v, 57, { g: "#8ff06a", W: "#ffffff", K: "#15171e" });
      p(v + 8, 64 - wave, "#8ff06a", 2, 2);
      p(v + 9, 62 - wave, "#8ff06a", 2, 2);
    },
  },
  {
    id: "card-set-candy",
    back(g) {
      const { w, p, disc } = g;
      far(g, (x) => 47 - 4 * Math.sin(x / 15), "#ffc2dc");
      land(g, () => 54, ["#ffffff", "#c9f2dc", "#a6e2c4"]);
      for (const [x, tall, c] of [[12, 27, "#ff5e8c"], [w - 12, 30, "#58c8f0"], [w - 30, 20, "#ffc83c"]] as const) {
        p(x - 1, 58 - tall, "#ffffff", 3, tall);
        disc(x, 58 - tall, 8, c);
        for (let i = 0; i < 26; i++) p(x + Math.cos(i / 3.4) * (i / 26) * 7, 58 - tall + Math.sin(i / 3.4) * (i / 26) * 7, "#ffffff", 2);
      }
      for (let i = 0; i < 24; i++) p(spot(i, 5) * w, 57 + spot(i, 6) * 3, ["#ff5e8c", "#58c8f0", "#ffd84f"][i % 3], 2);
    },
    live(g, t) {
      const { w, p, disc } = g;
      // A river of chocolate.
      water(g, t, 62, "#8a5230", "#c98a58");
      for (let i = 0; i < w; i++) p(i, 61 + Math.round(Math.sin(i / 7 + t / 8) * 0.7), "#a8683f", 1, 2);
      const cup = (x: number, n: "duck" | "frog", c: string, late: number) => {
        const y = 65 + Math.round(Math.sin(t / 8 + late));
        g.who(n, x, y - 1, t + late * 9, "stand", n === "duck");
        p(x - 2, y - 5, c, 18, 6);
        p(x, y + 1, c, 14, 2);
        p(x - 2, y - 5, "#ffffff", 18, 1);
        p(x + 16, y - 3, c, 3, 3);
      };
      cup(pass(g, t, 0.4, 24, 0.1), "duck", "#ff8fbb", 0);
      cup(pass(g, t, 0.4, 24, 0.55), "frog", "#8f6cff", 2);
      // The gingerbread people run, Mimo wants to catch them.
      const [x, back] = roam(t, 22, w - 62, 0.75);
      const legs = Math.floor(t / 2) % 2;
      for (let i = 0; i < 2; i++) g.art(GINGER[(legs + i) % 2], x + (back ? 0 : 20) + i * 11, 47 - Math.abs(Math.sin(t / 3 + i)) * 3, GINGER_C);
      g.who("mimo", x + (back ? 24 : 0), 60 - Math.abs(Math.sin(t / 4)) * 4, t, "hop");
      for (let i = 0; i < 3; i++) {
        const [a, b] = [mod(spot(i, 7) * w + t * 0.4, w + 16) - 8, 27 + i * 5 + Math.sin(t / 9 + i * 2) * 3];
        disc(a, b, 2.5, ["#ff5e8c", "#8f6cff", "#ffb03c"][i]);
        p(a - 5, b - 1, "#ffffff", 3, 3);
        p(a + 3, b - 1, "#ffffff", 3, 3);
      }
      drift(g, t, 24, ["#ffffff", "#ff9ec0", "#8fd8f5"], 0.4, 5);
    },
  },
];
