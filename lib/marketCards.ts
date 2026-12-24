import { cloud, far, flower, land, pen, tree, water, type Pen, type Scene } from "./dockScenes";
import { MOVING_CARDS } from "./marketArt";
import { HILL_H, spot } from "./pixelHill";

/**
 * The cards of the Market that move. The characters live in the last 48 rows of the card, under the words; the
 * sky goes up behind the words and stays calm there. Row 0 to 70 is the stage, rows above it are below zero.
 * Everything is our own drawing: one letter or one step is one pixel. Loaded only when a card is seen.
 */
export type CardPen = Pen & { /** How many rows there are above row 0. */ top: number };
export type CardScene = { id: string; back: (g: CardPen) => void; live: (g: CardPen, t: number) => void };

export function cardPen(c: CanvasRenderingContext2D, w: number, top: number): CardPen {
  return { ...pen(c, w), top };
}
export function paintCardBack(g: CardPen, s: CardScene) {
  const bands: Scene["sky"] = MOVING_CARDS[s.id].sky;
  const ends = [18, 32, 46];
  g.p(0, -g.top, bands[0], g.w, g.top + HILL_H);
  ends.forEach((y, i) => {
    g.p(0, y, bands[i + 1], g.w, HILL_H - y);
    for (const j of [-2, -1]) for (let x = (j & 1) * 2; x < g.w; x += 4) g.p(x, y + j, bands[i + 1], 2);
  });
  s.back(g);
}

export const TAU = Math.PI * 2;
export const mod = (n: number, m: number) => ((n % m) + m) % m;
export const flip = (rows: string[]) => rows.map((r) => [...r].reverse().join(""));
/** Goes from one side to the other and comes in again; `room` is how wide the thing is. */
export const pass = (g: { w: number }, t: number, speed: number, room: number, late = 0) => mod(t * speed + late * (g.w + room), g.w + room) - room;
/** Goes there and back again: the place, and if it is on the way back. */
export const roam = (t: number, from: number, to: number, speed: number, late = 0): [number, boolean] => {
  const long = Math.max(1, to - from);
  const at = mod(t * speed + late * long, long * 2);
  return at < long ? [from + at, false] : [to - (at - long), true];
};
/** A jump of `high` pixels every `every` steps that takes `long` steps. */
export const jump = (t: number, every: number, long: number, high: number) => {
  const at = mod(t, every);
  return at < long ? Math.sin((at / long) * Math.PI) * high : 0;
};
/** Where the name stands on a real card. Nothing small flies there, so it stays easy to read. */
export const named = ({ w, top }: CardPen, x: number, y: number) => top > 70 && y < 62 - top && x < w * 0.8;
/** Small things over the whole card, behind the words. They fall, or rise with a speed below zero. */
export function drift(g: CardPen, t: number, n: number, colours: string[], speed: number, sway = 4, to = 68) {
  const { w, p, top } = g;
  const tall = top + to;
  for (let i = 0; i < n; i++) {
    const y = mod(spot(i, 3) * tall + t * speed * (0.7 + spot(i, 4) * 0.6), tall) - top;
    const x = mod(spot(i, 5) * w + Math.sin(t / 12 + i) * sway, w);
    if (!named(g, x, y)) p(x, y, colours[i % colours.length], i % 3 ? 2 : 1, i % 3 === 1 ? 2 : 1);
  }
}
export function twinkle(g: CardPen, t: number, n: number, low = 44) {
  const { w, p, top } = g;
  for (let i = 0; i < n; i++) {
    const [x, y] = [spot(i, 1) * w, spot(i, 2) * (top + low) - top];
    if (mod(t + i * 11, 60) > 8 && !named(g, x, y)) p(x, y, i % 4 ? "#aebdf5" : "#f4ffa8");
  }
}
export const bubble = (g: CardPen, x: number, y: number, c: string) => {
  if (named(g, x, y)) return;
  const { p } = g;
  p(x + 1, y, c, 2);
  p(x, y + 1, c, 1, 2);
  p(x + 3, y + 1, c, 1, 2);
  p(x + 1, y + 3, c, 2);
};

export const FISH = ["a...aaa..", "aa.aabaa.", "aaaaabaKa", "aa.aabaa.", "a...aaa.."];
export const TURTLE = ["....dddd......", "...dgdgdd.....", "..dgdddgdd.ss.", ".dddgdgdddsKss", "ssddddddddssss", ".sssssssssss..", "..ss.....ss..."];
const OCTO = [["..aaaaaa..", ".aaaaaaaa.", "aaaaaaaaaa", "aWKaaaaWKa", "aKKaaaaKKa", "aPaaKKaaPa", "aaaaaaaaaa", "a.aa.aa.aa", "a.a..a...a", "..a...a..."], ["..aaaaaa..", ".aaaaaaaa.", "aaaaaaaaaa", "aWKaaaaWKa", "aKKaaaaKKa", "aPaaKKaaPa", "aaaaaaaaaa", "aa.aa.aa.a", ".a...a..a.", "a...a....a"]];
export const PENGUIN = ["...kkkk...", "..kkkkkk..", ".kWWkkWWk.", ".kWKooKWk.", ".kPwoowPk.", ".kwwwwwwk.", "kkwwwwwwkk", "k.wwwwww.k", "..wwwwww..", "..kwwwwk..", "..oo..oo.."];
export const PENGUIN_C = { k: "#2b3560", W: "#ffffff", w: "#ffffff", K: "#15171e", o: "#ffb03c", P: "#ffab9a" };
const CAT = ["c........c....", "cc......cc....", "cpcccccpcc....", "ccccccccc.....", "cWKccccWKc....", "cKKcnncKKc....", "cPcccccccP....", ".cccwwccc.....", ".ccwwwwcccc...", ".cccwwcccccc..", ".ccccccccccc..", ".cc.cc.ccccc.."];
const GHOST = ["...wwww...", "..wwwwww..", ".wwwwwwww.", ".wKKwwKKw.", ".wKWwwKWw.", ".wwwwwwww.", "wPwwKKwwPw", "wwwwKKwwww", ".wwwwwwww.", ".wwwwwwww."];
const BAT = [["k.......k", "kk.kkk.kk", "kkkYkYkkk", "..kkkkk..", "...k.k..."], [".........", "...kkk...", ".kkYkYkk.", "kkkkkkkkk", "k..k.k..k"]];
const DINO = ["........gggggg..", ".......gWWggggg.", ".......gWKggggng", ".......ggggggggg", ".......ggggKKKK.", "o......gggPgg...", ".g...ogggggg....", "gg..ogggglllg...", "ggggggggglllgg..", ".gggggggglll.g..", "..gggggggll.....", "...ggggggg......"];
const DINO_LEGS = [["...ggg.gg.......", "...g....g.......", "...gg..........."], ["...gg.ggg.......", "....g...g.......", "........gg......"]];
const CRAB = [["rr..........rr", "r.r.K....K.r.r", ".rr.r....r.rr.", "..rrrrrrrrrr..", "..rWrrrrrrrr..", "..rrrrKKrrrr..", ".r.rrrrrrrr.r.", "r..r.r..r.r..r"], ["r.r.K....K.r.r", "rr..r....r..rr", ".r..r....r..r.", "..rrrrrrrrrr..", "..rWrrrrrrrr..", "..rrrrKKrrrr..", "..rrrrrrrrrr..", ".r.r..rr..r.r."]];
export const ROBOT = ["....yy....", "....mm....", ".mmmmmmmm.", ".mddddddm.", ".mdLddLdm.", ".mddddddm.", ".mmmmmmmm.", "...nnnn...", "mmmmmmmmmm", "m.mrmbmm.m", "m.mmmmmm.m", "..nn..nn.."];
export const BIRD = [["..b......", "..bb.....", "b..bb.bb.", "bbbbbbbKo", ".bbbwwb..", "...ww...."], [".........", "......bb.", "b..bbbbKo", "bbbbbbwb.", ".bbbww...", "...bb....", "..bb....."]];
const BEE = [["..ww.....", "..www....", ".kykyyy..", "kykykyyK.", ".kykyyy.."], [".........", ".www.....", ".kykyyy..", "kykykyyK.", ".kykyyy.."]];
const PUMPKIN = ["....gg....", ".ooooaoo..", "oaoooaooao", "oYYooaYYao", "oaYooaYoao", "oaoooaooao", "oYoYYYYoYo", ".oYYYYYYo."];
const DRAGON = ["..y..y................", "..yy.yy...............", ".gggggggg.............", "ggWWggggg.....r.......", "ggWKgggggg...rr..r....", "gnggggggggg.rrr.rr....", "ggggggggggggggggrr....", ".wbwbgggggggggggggg...", "..bbbggggggggggggggg..", "....bbbbgggggggggggggg", "...gbbbbbbggggggggg.gg", "..ggg.gbbbbbggggg...gr", "........ggg...ggg...rr"];
const CAKE = [["...r....", "..WWWW..", ".pppppp.", ".pWpWpp.", "..bbbb..", "..bbbb.."], ["...L....", "..LWWL..", ".aaaaaa.", ".aLaLaa.", "..bbbb..", "..bbbb.."]];
export const note = ({ p }: CardPen, x: number, y: number, c: string) => {
  p(x, y + 4, c, 2, 2);
  p(x + 2, y, c, 1, 6);
  p(x + 3, y, c, 2);
};
export const heart = ({ art }: Pen, x: number, y: number, a = "#ff5e7c") => art(["a.a", "aaa", ".a."], x, y, { a });
const butterfly = ({ p }: CardPen, x: number, y: number, t: number, c: string) => {
  const wide = t % 4 < 2 ? 2 : 1;
  p(x - wide, y, c, wide, 2);
  p(x + 1, y, c, wide, 2);
  p(x, y, "#23285a", 1, 3);
};
const GRASS: [string, string, string] = ["#b4e07a", "#74bd58", "#57a03f"];

export const CARD_SCENES: CardScene[] = [
  {
    id: "card-pond",
    back(g) {
      far(g, (x) => 45 - 3 * Math.sin(x / 13), "#7cc98f");
      far(g, (x) => 49 - 2 * Math.sin(x / 8 + 2), "#57ad74");
      // Reeds at both sides.
      for (const x of [3, 8, 13, g.w - 5, g.w - 10, g.w - 16]) {
        const tall = 14 + spot(x, 2) * 12;
        g.p(x, 54 - tall, "#3f8f55", 1, tall);
        g.p(x - 1, 52 - tall, "#8a5230", 3, 6);
      }
    },
    live(g, t) {
      const { w, p } = g;
      water(g, t, 52, "#4fb3d9", "#a9e4f6");
      const pads = [0.14, 0.4, 0.66, 0.88].map((a, i) => [a * w, 60 + (i % 2) * 5] as const);
      pads.forEach(([x, y], i) => {
        p(x - 9, y, "#2f8a4f", 19, 3);
        p(x - 8, y - 1, "#5cc06e", 17, 2);
        if (i === 3) flower(g, x + 5, y - 2, "#ff9ec0");
      });
      // Two frogs jump from leaf to leaf.
      const leap = (late: number, a: number, b: number) => {
        const at = mod(t + late, 64);
        const go = at < 12 ? at / 12 : at < 32 ? 1 : at < 44 ? 1 - (at - 32) / 12 : 0;
        const [x0, y0] = pads[a];
        const [x1, y1] = pads[b];
        g.who("frog", x0 + (x1 - x0) * go - 7, y0 + (y1 - y0) * go - Math.sin(go * Math.PI) * 14, t + late, go > 0 && go < 1 ? "hop" : "stand");
      };
      leap(0, 0, 1);
      leap(30, 3, 2);
      const [x, back] = roam(t, 6, w - 24, 0.5);
      g.who("duck", x, 57 + (t % 14 < 7 ? 0 : 1), t, "stand", !back);
      p(x - 1, 56, "#c9f0fa", 17);
      // A dragonfly.
      const [dx, dy] = [w / 2 + Math.sin(t / 15) * w * 0.4, 32 + Math.sin(t / 7) * 5];
      g.art(t % 2 ? ["w...w..", ".w.w...", "bbbbbbB", ".w.w...", "w...w.."] : [".......", "wwwww..", "bbbbbbB", "wwwww..", "......."], dx, dy, { w: "#ffffff", b: "#2b6fe0", B: "#17357a" });
    },
  },
  {
    id: "card-reef",
    back(g) {
      const { w, p, disc } = g;
      far(g, (x) => 56 - 6 * Math.sin(x / 15) - 2 * Math.sin(x / 5), "#0f5a92");
      land(g, (x) => 65 - 2 * Math.sin(x / 11), ["#ffe6b0", "#e9c485", "#cfa364"]);
      for (const [x, c, d] of [[14, "#ff7f9e", "#d9557a"], [w - 18, "#ff9a5c", "#d96f3c"], [w - 44, "#b98cff", "#8f61da"]] as const) {
        for (const [dx, tall] of [[-6, 8], [-2, 14], [2, 11], [6, 6]]) {
          p(x + dx, 66 - tall, d, 3, tall);
          p(x + dx, 66 - tall, c, 2, tall);
          disc(x + dx + 1, 66 - tall, 2, c);
        }
      }
    },
    live(g, t) {
      const { w, p, top } = g;
      // Seaweed.
      for (const x of [32, 37, 52, 58]) for (let i = 0; i < 18; i++) p(x + Math.sin(t / 9 + i / 4 + x) * (i / 7), 66 - i, i % 4 ? "#2fa06c" : "#5fd095", 2);
      for (let i = 0; i < 9; i++) bubble(g, spot(i, 8) * w + Math.sin(t / 8 + i) * 2, mod(spot(i, 9) * (top + 60) - t * 0.7, top + 60) - top, "#3f86bd");
      const fish = (late: number, y: number, speed: number, a: string, b: string, left = false) => {
        const x = pass(g, t, speed, 14, late);
        g.art(left ? flip(FISH) : FISH, left ? w - x - 12 : x, y + Math.sin(t / 6 + late * 9) * 2, { a, b, K: "#15171e" });
      };
      fish(0, 30, 0.9, "#ff8a3c", "#ffffff");
      fish(0.12, 37, 0.9, "#ff8a3c", "#ffffff");
      fish(0.5, 27, 0.7, "#ffd84f", "#3a55c9", true);
      fish(0.75, 48, 1.1, "#58d0c0", "#e9ff5e", true);
      const [x, back] = roam(t, 8, w - 24, 0.35, 0.4);
      g.art(back ? flip(TURTLE) : TURTLE, x, 42 + Math.sin(t / 11) * 3, { d: "#2f8a4f", g: "#6fc35a", s: "#b8e08a", K: "#15171e" });
      const o = mod(t, 40) < 20 ? 0 : 1;
      g.art(OCTO[o], w * 0.56, 53 - jump(t, 50, 24, 9), { a: "#ff7fb0", W: "#ffffff", K: "#15171e", P: "#ffc2d6" });
      // A jellyfish opens and closes.
      const [jx, jy] = [w - 24, 30 + Math.sin(t / 10) * 5];
      const wide = Math.sin(t / 5) > 0 ? 6 : 5;
      g.disc(jx, jy + 5, wide, "#c9b2ff", -Infinity, jy + 5);
      for (let i = -4; i <= 4; i += 2) for (let k = 0; k < 8; k++) p(jx + i + Math.sin(t / 4 + k / 2 + i) * 1.2, jy + 6 + k, "#a98cf0");
    },
  },
  {
    id: "card-space",
    back(g) {
      const { w, disc, p } = g;
      // The earth.
      disc(w - 26, 34, 11, "#2f6cea");
      disc(w - 28, 32, 9, "#4f9df5");
      for (const [x, y, l] of [[-7, -4, 7], [-5, -3, 9], [-3, -1, 6], [1, 4, 6], [-8, 5, 5], [-6, 6, 7]]) p(w - 28 + x, 33 + y, "#7ed17a", l);
      land(g, (x) => 60 - 3 * Math.sin(x / 21), ["#f0f1ff", "#c3c7e6", "#9499c4"]);
      for (const [x, r] of [[20, 5], [w * 0.6, 7], [w - 14, 4]]) for (let i = -r; i <= r; i++) p(x + i, 66 + Math.round(Math.abs(i) / 4) * -1, "#9499c4", 1, 2);
    },
    live(g, t) {
      const { w, p, disc } = g;
      twinkle(g, t, 60, 50);
      const helmet = (x: number, y: number) => {
        for (let a = 0; a < 40; a++) p(x + Math.cos((a / 40) * TAU) * 10, y + Math.sin((a / 40) * TAU) * 9, "#e4f0ff");
        p(x - 6, y - 6, "#ffffff", 3, 1);
        p(x - 7, y - 5, "#ffffff", 1, 3);
      };
      // Long, slow jumps: there is little weight on the moon.
      const [x, back] = roam(t, 6, w * 0.55, 0.45);
      const up = jump(t, 26, 22, 13);
      g.who("mimo", x, 64 - up, t, up > 1 ? "held" : "stand", back);
      helmet(x + 7, 55 - up);
      // A flag, and the frog in its small ship.
      p(w * 0.62, 42, "#ffffff", 1, 20);
      for (let i = 0; i < 11; i++) p(w * 0.62 + 1 + i, 42 + Math.round(Math.sin(i / 2.5 - t / 4)), i % 4 === 3 ? "#c4d640" : "#e9ff5e", 1, 7);
      const sx = w * 0.5 + Math.sin(t / 26) * w * 0.38;
      const sy = 35 + Math.sin(t / 9) * 2;
      g.who("frog", sx - 7, sy + 4, t);
      for (let i = -10; i <= 10; i++) p(sx + i, sy - 9 + (i * i) / 14, "#bfe4ff");
      disc(sx, sy + 4, 12, "#7f86c9", sy + 2, sy + 4);
      p(sx - 9, sy + 5, "#5a61a6", 19, 2);
      for (let i = 0; i < 5; i++) p(sx - 9 + i * 4, sy + 3, Math.floor(t / 4) % 5 === i ? "#fff0a0" : "#ff8a70", 2, 2);
    },
  },
  {
    id: "card-party",
    back(g) {
      const { w, p } = g;
      // A floor of coloured squares, and flags on a line.
      p(0, 58, "#3a1f6b", w, 13);
      for (let i = 0; i < w; i++) p(i, 24 + Math.round(Math.sin((i / 40) * Math.PI) ** 2 * 5), "#efe6ff");
      for (let i = 0; i < w / 10; i++) for (let j = 0; j < 5; j++) p(i * 10 + 2 + j / 2, 25 + j + Math.round(Math.sin(((i * 10 + 4) / 40) * Math.PI) ** 2 * 5), ["#ff5e7c", "#ffd84f", "#58c8f0", "#86d275"][i % 4], 6 - j);
    },
    live(g, t) {
      const { w, p, disc } = g;
      const c = ["#ff5e9c", "#ffb03c", "#4fb6ff", "#8f6cff"];
      const beat = Math.floor(t / 8);
      for (let j = 0; j < 3; j++) for (let i = 0; i < w / 14 + 1; i++) p(i * 14 + 1, 59 + j * 4, c[mod(i + j * 2 + beat, 4)], 12, 3);
      drift(g, t, 34, ["#ff7fa5", "#ffd84f", "#58c8f0", "#86d275"], 0.6, 5);
      // The ball turns.
      p(w / 2, 18, "#aebdf5", 1, 8);
      disc(w / 2, 32, 7, "#aebdf5");
      for (let j = -6; j <= 6; j += 2) for (let i = -6; i <= 6; i++) if (i * i + j * j < 42 && mod(i + Math.floor(t / 2) + j, 4) < 2) p(w / 2 + i, 32 + j, "#ffffff", 1, 2);
      const step = (w - 20) / 5;
      (["duck", "mimo", "frog", "mimo", "badger"] as const).slice(0, 5).forEach((n, i) => {
        const x = 5 + i * step + Math.round(Math.sin((t / 8) * Math.PI + i) * 2);
        g.who(i === 3 ? "snail" : n, x, 66 - Math.abs(Math.sin((t / 8) * Math.PI + i * 0.8)) * 5, t + i * 5, "hop", beat % 2 === i % 2);
      });
      for (let i = 0; i < 3; i++) {
        const at = mod(t + i * 14, 42);
        note(g, 18 + i * (w / 3) + Math.sin(at / 5) * 3, 50 - at * 0.7, i % 2 ? "#e9ff5e" : "#ffffff");
      }
    },
  },
  {
    id: "card-snow",
    back(g) {
      const { w, p, disc } = g;
      far(g, (x) => 42 - 9 * Math.abs(Math.sin(x / 23)), "#b9d4f3");
      for (const [x, tall] of [[10, 22], [26, 15], [w - 10, 24], [w - 28, 16]]) for (let j = 0; j < tall; j++) {
        const half = Math.floor((j % 6) * 0.7 + j / 4.4) + 1;
        p(x - half, 56 - tall + j, j % 6 < 2 ? "#ffffff" : "#3f8f7a", half * 2);
      }
      land(g, (x) => 54 + 6 * (x / w), ["#ffffff", "#eaf4ff", "#c9def5"]);
      // A snowman.
      const x = w * 0.72;
      disc(x, 61, 6, "#c9def5");
      disc(x - 0.5, 60, 6, "#ffffff");
      disc(x, 51, 4, "#ffffff");
      p(x - 2, 50, "#15171e", 1, 2);
      p(x + 2, 50, "#15171e", 1, 2);
      p(x, 52, "#ff8a3c", 5);
      p(x - 4, 55, "#e8503f", 9, 2);
      p(x - 4, 47, "#23285a", 9);
      p(x - 2, 42, "#23285a", 6, 5);
    },
    live(g, t) {
      const { w, p } = g;
      drift(g, t, 60, ["#ffffff", "#ffffff", "#a9cbee"], 0.5);
      // One penguin walks up the hill, the other one slides down on its belly.
      const x = w - pass(g, t, 0.4, 14, 0.3) - 12;
      g.art(PENGUIN, x + (t % 6 < 3 ? 0 : 1), 47 + 6 * (x / w), PENGUIN_C);
      const s = pass(g, t, 1.8, 40, 0);
      const y = 59 + 6 * (s / w);
      p(s, y, "#2b3560", 13, 4);
      p(s + 1, y + 4, "#ffffff", 12, 2);
      p(s + 11, y - 2, "#2b3560", 5, 6);
      p(s + 13, y - 1, "#ffffff", 3, 4);
      p(s + 14, y, "#15171e", 1, 2);
      p(s + 16, y + 1, "#ffb03c", 2, 1);
      p(s - 2, y + 2, "#ffb03c", 2, 2);
      for (let i = 0; i < 6; i++) p(s - 4 - i * 3, y + 4 - (mod(t + i, 4) < 2 ? 2 : 0), "#ffffff", 2);
      const up = Math.round(jump(t, 34, 8, 5));
      g.who("mimo", w * 0.4, 67 - up, t, mod(t, 34) < 8 ? "hop" : "stand");
      p(w * 0.4 + 1, 63 - up, "#e8503f", 12, 2);
      p(w * 0.4 + 2, 65 - up, "#e8503f", 2, 3);
    },
  },
  {
    id: "card-camp",
    back(g) {
      const { w, p } = g;
      far(g, (x) => 44 - 5 * Math.sin(x / 17), "#182a4e");
      for (let i = 0; i < w / 13; i++) for (let j = 0; j < 22; j++) p(i * 13 + 5 - j / 4, 34 + j + spot(i, 1) * 5, "#12213f", 2 + j / 2);
      land(g, (x) => 60 - Math.sin(x / 14), ["#4d8a5c", "#2f6146", "#234b38"]);
      // The tent.
      const x = w - 30;
      for (let j = 0; j < 22; j++) {
        p(x - j * 0.8, 40 + j, "#e8703c", 1 + j * 1.6);
        p(x - j * 0.8, 40 + j, "#ff9a5c", 1 + j * 0.7);
        if (j > 6) p(x - (j - 6) * 0.3, 40 + j, "#4a2030", (j - 6) * 0.7);
      }
    },
    live(g, t) {
      const { w, p, disc } = g;
      twinkle(g, t, 60, 36);
      const x = w * 0.46;
      disc(x, 58, 17 + (t % 6 < 3 ? 1 : 0), "rgba(255,170,80,.12)");
      disc(x, 59, 10, "rgba(255,190,90,.16)");
      p(x - 7, 64, "#6b4030", 15, 2);
      p(x - 5, 62, "#8a5230", 11, 2);
      for (let i = -5; i <= 5; i++) {
        const tall = (6 - Math.abs(i)) * 2 + Math.sin(t / 1.7 + i * 2.1) * 3;
        p(x + i, 63 - tall, "#ff7a3c", 1, tall);
        p(x + i, 63 - tall * 0.65, "#ffb03c", 1, tall * 0.65);
        p(x + i, 63 - tall * 0.3, "#fff0a0", 1, tall * 0.3);
      }
      for (let i = 0; i < 6; i++) {
        const at = mod(t * 0.8 + i * 7, 42);
        p(x + Math.sin(at / 5 + i) * 5, 52 - at, at > 24 ? "#ff8a3c" : "#ffd84f");
      }
      g.who("badger", x - 38, 67, t);
      // Something nice on a stick.
      p(x - 24, 58, "#a8683f", 13);
      p(x - 13, 56 + (t % 20 < 10 ? 0 : 1), "#ffffff", 4, 4);
      g.who("mimo", x + 15, 67, t, "sleep");
      const [fx, back] = roam(t, w - 48, w - 16, 0.4);
      g.who("snail", fx, 69, t, "stand", !back);
      for (let i = 0; i < 10; i++) if (mod(t + i * 9, 44) > 16) p(spot(i, 6) * w + Math.sin(t / 14 + i) * 6, 26 + spot(i, 7) * 30 + Math.cos(t / 11 + i) * 4, "#e9ff5e", 2, 2);
    },
  },
  {
    id: "card-garden",
    back(g) {
      const { w } = g;
      far(g, (x) => 50 - 4 * Math.sin(x / 18), "#a6d98a");
      land(g, (x) => 58 - 2 * Math.sin(x / 15), GRASS);
      for (let i = 0; i < 16; i++) flower(g, 4 + spot(i, 3) * (w - 8), 64 + (i % 3) * 2, ["#ffffff", "#ffb3d0", "#ffd84f", "#c9b2ff"][i % 4]);
    },
    live(g, t) {
      const { w, p, disc } = g;
      // Big flowers move in the wind.
      ([[12, 27, "#ff7fa5"], [32, 20, "#ffb03c"], [w - 14, 30, "#b98cff"], [w - 36, 19, "#ff8a70"]] as const).forEach(([x, tall, c], i) => {
        const lean = Math.sin(t / 10 + i) * 3;
        for (let j = 0; j < tall; j++) p(x + lean * (j / tall) ** 2, 62 - j, "#3f9a4c", 2);
        p(x + 2, 62 - tall / 2, "#57b85c", 5, 2);
        const [cx, cy] = [Math.round(x + lean), 62 - tall];
        for (let k = 0; k < 6; k++) disc(cx + Math.cos((k / 6) * TAU) * 4.4, cy + Math.sin((k / 6) * TAU) * 4.4, 2.6, c);
        disc(cx, cy, 2.6, "#ffe08a");
      });
      const bee = (late: number) => {
        const a = t / 17 + late;
        const left = Math.sin(a) > 0;
        g.art(left ? flip(BEE[t % 2]) : BEE[t % 2], w / 2 + Math.cos(a) * w * 0.38, 36 + Math.sin(a * 3) * 8, { y: "#ffcf3c", k: "#3a2f28", K: "#15171e", w: "#ffffff" });
      };
      bee(0);
      bee(2.4);
      butterfly(g, w * 0.5 + Math.sin(t / 21) * w * 0.35, 30 + Math.sin(t / 6) * 4, t, "#4f8df5");
      butterfly(g, w * 0.4 + Math.cos(t / 18) * w * 0.3, 40 + Math.cos(t / 5) * 4, t + 1, "#ff6fa5");
      const [x, back] = roam(t, 44, w - 60, 0.25);
      g.who("snail", x, 68, t, "stand", !back);
      // Mimo waters the flowers.
      const m = w * 0.62;
      g.who("mimo", m, 66, t);
      p(m + 13, 56, "#5a8fd8", 7, 6);
      p(m + 20, 55, "#5a8fd8", 3, 2);
      for (let i = 0; i < 4; i++) p(m + 23 + mod(t + i * 2, 8) / 2, 56 + mod(t + i * 2, 8), "#4fb6ff", 1, 2);
    },
  },
  {
    id: "card-cats",
    back(g) {
      const { w, p } = g;
      // A warm room: wood below, a window, a lamp and a shelf.
      p(0, 57, "#c98a58", w, 14);
      p(0, 57, "#8f5a3a", w, 2);
      for (let x = 0; x < w; x += 22) p(x + 7, 59, "#b57848", 1, 12);
      p(10, 24, "#8f5a3a", 34, 27);
      p(12, 26, "#9fd8ff", 30, 23);
      p(26, 26, "#8f5a3a", 2, 23);
      p(12, 42, "#a9d98a", 14, 7);
      p(28, 40, "#a9d98a", 14, 9);
      p(w - 52, 38, "#8f5a3a", 44, 2);
      for (const [x, c, h] of [[0, "#ff8a70", 9], [4, "#4f8df5", 11], [9, "#ffd84f", 8], [32, "#7fd3a0", 10]] as const) p(w - 48 + x, 38 - h, c, 4, h);
    },
    live(g, t) {
      const { w, p, disc } = g;
      const cat = (x: number, foot: number, a: string, late: number, left = false) => {
        const c = { c: a, p: "#ffb7b0", W: "#ffffff", K: "#15171e", n: "#ff8a8a", P: "#ffab9a", w: "#fff6e8" };
        const shut = mod(t + late, 34) < 3;
        const rows = CAT.map((r, i) => (shut && i === 4 ? "cccccccccc...." : r));
        g.art(left ? flip(rows) : rows, x, foot - 12, c);
        const s = left ? -1 : 1;
        for (let i = 0; i < 9; i++) p(x + (left ? 1 : 12) + s * Math.round(Math.sin(i / 3 + Math.sin((t + late) / 7) * 1.4) * 2.6), foot - 2 - i, a, 2);
      };
      cat(w - 36, 38, "#8d95ad", 5);
      cat(8, 66, "#5a4a5e", 17);
      // The orange cat runs after the ball of wool.
      const [x, back] = roam(t, 32, w - 50, 0.9);
      const ball = x + (back ? -12 : 22);
      cat(x, 67 - Math.abs(Math.sin(t / 2.4)) * 3, "#ff9f45", 0, !back);
      disc(ball, 64, 4, "#ff5e8c");
      for (let i = 0; i < 3; i++) p(ball + Math.cos(t / 3 + i * 2) * 2.5 - 1, 64 + Math.sin(t / 3 + i * 2) * 2.5, "#ffb3cd", 2);
      for (let i = 0; i < 20; i++) p(back ? ball + 5 + i : ball - 5 - i, 68 + Math.round(Math.sin(i / 3)), "#ff5e8c");
      for (let i = 0; i < 2; i++) {
        const at = mod(t + i * 20, 40);
        if (at < 28) heart(g, 18 + i * (w - 44), (i ? 24 : 50) - at / 2);
      }
    },
  },
  {
    id: "card-race",
    back(g) {
      far(g, (x) => 43 - 4 * Math.sin(x / 20), "#9ad1a8");
      g.p(0, 50, "#74bd58", g.w, 21);
    },
    live(g, t) {
      const { w, p } = g;
      const go = t * 1.6;
      // The world runs past: trees, a fence and the road.
      const long = Math.max(200, w + 40);
      for (let i = 0; i < 5; i++) tree(g, mod(i * (long / 5) - go * 0.5, long) - 20, 51, 6 + (i % 3), ["#8fd06a", "#57a03f", "#3f7f35"], 8);
      for (let i = 0; i < long / 10; i++) p(mod(i * 10 - go, Math.floor(long / 10) * 10) - 10, 48, "#ffffff", 2, 6);
      p(0, 50, "#ffffff", w, 1);
      p(0, 55, "#d98f5c", w, 13);
      p(0, 55, "#f0b07c", w, 1);
      for (let i = 0; i < long / 20; i++) p(mod(i * 20 - go, Math.floor(long / 20) * 20) - 12, 61, "#ffe6cc", 10);
      // They pass each other again and again.
      const run = (n: "snail" | "duck" | "mimo", foot: number, late: number, turned: boolean) => {
        const x = w / 2 - 8 + Math.sin(t / 34 + late) * w * 0.34;
        for (let i = 0; i < 3; i++) p(x - 4 - i * 4 - (t % 3), foot - 2 - i * 2, "#ffe6cc", 3, 1);
        g.who(n, x, foot - (t % 4 < 2 ? 0 : 1), t, n === "mimo" ? "walk" : "hop", turned);
        const c = { snail: "#ff5e6c", duck: "#4f8df5", mimo: "#ffd84f" }[n];
        p(x + (n === "snail" ? 2 : 0), foot - (n === "mimo" ? 6 : 5), c, 3, 3);
      };
      run("mimo", 60, 0, false);
      run("duck", 65, 2.1, true);
      run("snail", 70, 4.2, true);
      cloud(g, mod(70 - go * 0.1, w + 40) - 20, 33, 1, "#ffffff", "#dcebff");
    },
  },
  {
    id: "card-rain",
    back(g) {
      const { w, p } = g;
      // A street with lights in the windows.
      for (let i = 0; i < w / 22 + 1; i++) {
        const tall = 18 + spot(i, 4) * 14;
        p(i * 22, 57 - tall, i % 2 ? "#3a4a7a" : "#445689", 21, tall);
        for (let y = 60 - tall; y < 52; y += 7) for (let x = 3; x < 17; x += 7) if (spot(i + x, y) > 0.3) p(i * 22 + x, y, "#ffd98a", 4, 4);
      }
      p(0, 57, "#56678f", w, 14);
      p(0, 57, "#7d90ba", w, 1);
      p(w - 16, 28, "#23285a", 2, 32);
      p(w - 20, 26, "#fff0a0", 10, 4);
    },
    live(g, t) {
      const { w, p, disc, top } = g;
      for (let i = 0; i < 60; i++) {
        const y = mod(spot(i, 3) * (top + 66) + t * (3 + spot(i, 4) * 2), top + 66) - top;
        const x = mod(spot(i, 5) * w - y * 0.25, w);
        if (!named(g, x, y)) p(x, y, y > 18 ? "#a9c1ee" : "#4d63a0", 1, 3);
      }
      for (const [x, l, late] of [[w * 0.2, 20, 0], [w * 0.7, 26, 7]] as const) {
        p(x, 67, "#86a9da", l, 2);
        const r = mod(t + late, 12);
        p(x + l / 2 - r, 67, "#dce9ff", 1 + r * 2);
      }
      // The duck walks under its umbrella, the frog jumps after it.
      const walk = (x: number, up: number) => {
        g.who("duck", x, 67 - up, t, "stand", true);
        p(x + 7, 38 - up, "#5a3d2e", 1, 18);
        disc(x + 7, 45 - up, 13, "#ff5e6c", 0, 44 - up);
        disc(x + 7, 45 - up, 5, "#ff9aa4", 0, 44 - up);
        for (let i = -11; i <= 11; i += 6) p(x + 7 + i, 45 - up, "#ff5e6c", 3, 1);
      };
      const x = pass(g, t, 0.55, 60, 0.3);
      const up = jump(t, 14, 14, 11);
      g.who("frog", x - 2, 68 - up, t, up > 2 ? "hop" : "stand");
      walk(x + 26, t % 6 < 3 ? 0 : 1);
    },
  },
  {
    id: "card-ghosts",
    back(g) {
      const { w, p, disc } = g;
      disc(w - 28, 33, 11, "#ffe9a8");
      disc(w - 31, 30, 3, "#f0d080");
      disc(w - 24, 37, 2, "#f0d080");
      // A crooked house.
      const x = 14;
      p(x, 40, "#1c1236", 34, 22);
      for (let j = 0; j < 13; j++) p(x + 17 - j * 1.5, 28 + j, "#2b1b4e", j * 3);
      p(x + 26, 24, "#1c1236", 5, 12);
      for (const [a, b] of [[5, 45], [22, 45]]) p(x + a, b, "#ffb03c", 7, 7);
      for (const [a, b] of [[8, 45], [25, 45]]) p(x + a, b, "#1c1236", 1, 7);
      p(x + 14, 52, "#6b4030", 7, 10);
      land(g, (a) => 61 - Math.sin(a / 12), ["#6a4f9e", "#3f2c6b", "#2e1f52"]);
      for (const a of [w * 0.5, w * 0.62]) {
        p(a, 53, "#8d86b0", 8, 10);
        p(a + 1, 52, "#8d86b0", 6, 1);
        p(a + 3, 55, "#5a5382", 2, 5);
        p(a + 2, 56, "#5a5382", 4, 1);
      }
    },
    live(g, t) {
      const { w, p } = g;
      twinkle(g, t, 40, 34);
      const ghost = (x: number, y: number, late: number, left: boolean) => {
        g.art(left ? flip(GHOST) : GHOST, x, y, { w: "#f1ecff", K: "#23184a", W: "#ffffff", P: "#ffb3cd" });
        for (let i = 0; i < 4; i++) p(x + 1 + i * 2 + (mod(t + late, 6) < 3 ? 0 : 1), y + 10, "#f1ecff", 1, 2);
      };
      const [a, back] = roam(t, 4, w - 18, 0.5);
      ghost(a, 38 + Math.sin(t / 7) * 5, 0, back);
      const [b, turned] = roam(t, w * 0.3, w - 14, 0.35, 0.8);
      ghost(b, 27 + Math.cos(t / 9) * 4, 3, turned);
      for (let i = 0; i < 3; i++) g.art(BAT[mod(Math.floor(t / 2) + i, 2)], w - pass(g, t, 0.8 + i * 0.2, 12, i / 3), 24 + i * 5 + Math.sin(t / 5 + i * 2) * 4, { k: "#100a24", Y: "#ffd84f" });
      // Mimo is afraid.
      g.who("mimo", w * 0.4 + (t % 2), 68, t, "held");
      const glow = Math.sin(t / 6) > -0.3 ? "#ffe14d" : "#ffb03c";
      g.art(PUMPKIN, w - 24, 59, { g: "#57a03f", o: "#ff8a3c", a: "#e06a20", Y: glow });
      g.art(PUMPKIN, 4, 60, { g: "#57a03f", o: "#ff8a3c", a: "#e06a20", Y: glow });
    },
  },
  {
    id: "card-dino",
    back(g) {
      const { w, p, disc } = g;
      far(g, (x) => 46 - 4 * Math.sin(x / 16), "#e2b98a");
      // A volcano far away.
      for (let j = 0; j < 20; j++) p(w * 0.7 - 5 - j, 32 + j, j < 3 ? "#ff8a4c" : "#b9785c", 10 + j * 2);
      disc(24, 30, 6, "#fff3c0");
    },
    live(g, t) {
      const { w, p, disc } = g;
      for (let i = 0; i < 4; i++) {
        const at = mod(t * 0.3 + i * 6, 24);
        disc(w * 0.7 + Math.sin(i + at / 5) * 2 + at / 4, 30 - at * 0.7, 2 + at / 9, "#f2dcc8");
      }
      p(0, 51, "#8fc466", w, 20);
      const go = t * 1.3;
      const long = Math.max(200, w + 40);
      const at = (i: number, n: number) => mod(i * (long / n) - go, long) - 20;
      // Big ferns, stones and bones go past.
      for (let i = 0; i < 4; i++) {
        const x = at(i, 4);
        for (let k = -8; k <= 8; k++) p(x + k, 52 - 7 * Math.cos(k / 6) + Math.abs(k) / 2, k % 2 ? "#3f8f4a" : "#57a85c", 1, 3);
        p(x, 46, "#7a4a35", 2, 8);
      }
      p(0, 53, "#b9e07c", w, 1);
      for (let i = 0; i < 12; i++) p(at(i, 12), 57 + (i % 4) * 3, i % 3 ? "#74ab50" : "#d9efaa", 4, 1);
      // A big one, a small one, and the egg that runs behind them.
      const legs = Math.floor(t / 2) % 2;
      const dino = (x: number, foot: number, g1: string, l: string) => g.art([...DINO, ...DINO_LEGS[legs]], x, foot - 15 - (t % 4 < 2 ? 0 : 1), { g: g1, l, o: "#ffb03c", W: "#ffffff", K: "#15171e", n: "#2f6a3a", P: "#ff8a70" });
      dino(w * 0.54 + Math.sin(t / 20) * 9, 67, "#4fb06a", "#d3f0a8");
      dino(w * 0.24 + Math.sin(t / 16 + 1) * 7, 68, "#6f8cf0", "#dfe6ff");
      const e = w * 0.1 + Math.sin(t / 13) * 4;
      const hop = Math.abs(Math.sin(t / 3)) * 4;
      disc(e, 62 - hop, 4, "#fff6e0");
      p(e - 2, 60 - hop, "#ff9ec0", 2, 2);
      p(e + 1, 63 - hop, "#86d275", 2, 2);
      p(e - 2 + legs, 67 - hop, "#6fc35a", 1, 2);
      p(e + 2 - legs, 67 - hop, "#6fc35a", 1, 2);
      g.art(BIRD[Math.floor(t / 3) % 2], pass(g, t, 0.9, 12), 27 + Math.sin(t / 8) * 4, { b: "#d9705c", w: "#ffc9a8", K: "#15171e", o: "#ffb03c" });
    },
  },
  {
    id: "card-train",
    back(g) {
      const { w, disc } = g;
      disc(w - 24, 31, 8, "#fff0b8");
      disc(w - 21, 29, 7, "#26378c");
      far(g, (x) => 45 - 6 * Math.abs(Math.sin(x / 26)), "#1a2766");
    },
    live(g, t) {
      const { w, p, disc } = g;
      twinkle(g, t, 60, 36);
      const go = t * 1.8;
      const long = Math.max(200, w + 40);
      for (let i = 0; i < 9; i++) {
        const x = mod(i * (long / 9) - go * 0.5, long) - 20;
        for (let j = 0; j < 15; j++) p(x - j / 3, 42 + j, i % 2 ? "#17405a" : "#1d4d66", 1 + (j / 3) * 2);
      }
      p(0, 57, "#143a4a", w, 14);
      p(0, 65, "#8d95c4", w, 1);
      for (let i = 0; i < long / 8; i++) p(mod(i * 8 - go, Math.floor(long / 8) * 8) - 8, 66, "#6b4f5e", 4, 2);
      const up = t % 6 < 3 ? 0 : 1;
      const wheel = (x: number, r = 3) => {
        disc(x, 65 - r, r, "#15171e");
        p(x + Math.cos(t / 2) * 1.5, 65 - r + Math.sin(t / 2) * 1.5, "#c3cbe8", 1, 1);
      };
      const x0 = w / 2 - 78 + Math.sin(t / 40) * 6;
      // Three open wagons with friends, then the engine.
      (["frog", "badger", "duck"] as const).forEach((n, i) => {
        const x = x0 + i * 32;
        g.who(n, x + 6, 59 + (i % 2 ? up : 1 - up), t + i * 7, "stand", true);
        p(x, 53 + up, ["#ff8a70", "#58c8a0", "#b98cff"][i], 28, 9);
        p(x, 53 + up, ["#ffb09c", "#94e4c6", "#d8bfff"][i], 28, 2);
        p(x + 28, 59, "#15171e", 4, 1);
        wheel(x + 6);
        wheel(x + 22);
      });
      const x = x0 + 96;
      p(x, 38 + up, "#4f8df5", 17, 24);
      p(x + 3, 41 + up, "#fff0a0", 11, 11);
      g.art(["LLL..LLL", ".LLLLLL.", "BBBBBBBB", "BKBBBBKB", "BKBBBBKB", "BBBKKBBB", "BBBBBBBB"], x + 5, 45 + up, { L: "#a5bc2a", B: "#9aabff", K: "#15171e" });
      p(x - 2, 35 + up, "#e8503f", 21, 3);
      p(x + 17, 48 + up, "#4f8df5", 21, 14);
      p(x + 17, 48 + up, "#8fc0ff", 21, 2);
      p(x + 29, 40 + up, "#e8503f", 5, 8);
      p(x + 28, 39 + up, "#ff8a70", 7, 2);
      p(x + 38, 52 + up, "#fff0a0", 2, 4);
      for (let i = 0; i < 14; i++) p(x + 40 + i, 53 - i / 3 + up, "rgba(255,240,160,.22)", 1, 3 + i / 1.5);
      wheel(x + 7, 4);
      wheel(x + 19, 4);
      wheel(x + 31, 4);
      for (let i = 0; i < 5; i++) {
        const at = mod(t * 0.9 + i * 8, 40);
        disc(x + 31 - at * 1.6, 37 - at * 0.35, 2 + at / 9, at > 26 ? "#4a5cae" : "#8f9be0");
      }
    },
  },
  {
    id: "card-balloons",
    back(g) {
      far(g, (x) => 62 - 4 * Math.sin(x / 17), "#8fd09a");
      far(g, (x) => 66 - 3 * Math.sin(x / 10 + 1), "#62b56a");
      for (let i = 0; i < 6; i++) tree(g, 6 + spot(i, 5) * (g.w - 12), 69, 3, ["#a9e07a", "#4e9a4a", "#3b7f3c"], 3);
    },
    live(g, t) {
      const { w, p } = g;
      const long = w + 60;
      cloud(g, mod(20 + t * 0.25, long) - 30, 34, 1, "#ffffff", "#d3e6ff");
      cloud(g, mod(110 + t * 0.18, long) - 30, 56, 1, "#ffffff", "#d3e6ff");
      const balloon = (x0: number, y0: number, r: number, a: string, b: string, n: "mimo" | "frog" | "duck", late: number) => {
        const x = Math.round(x0 + Math.sin(t / 19 + late) * 5);
        const y = Math.round(y0 + Math.sin(t / 13 + late) * 4);
        for (let j = -r; j <= r + 4; j++) {
          const half = j < r * 0.4 ? Math.sqrt(r * r - j * j) : Math.max(4, Math.sqrt(r * r * 0.84) - (j - r * 0.4) * 0.95);
          for (let i = -Math.floor(half); i <= half; i++) p(x + i, y + j, Math.floor(((i / Math.max(half, 1)) * 0.98 + 1) * 2.5) % 2 ? b : a);
        }
        const foot = y + r + 21;
        p(x - 7, foot - 16, "#6b4030", 1, 10);
        p(x + 7, foot - 16, "#6b4030", 1, 10);
        g.who(n, x - 7, foot, t + late * 9, "stand", n === "duck");
        p(x - 8, foot - 7, "#a8683f", 17, 8);
        p(x - 8, foot - 7, "#d9975c", 17, 2);
        for (let i = -6; i < 8; i += 4) p(x + i, foot - 3, "#8a5230", 2, 2);
        if (mod(t + late * 11, 30) < 12) p(x - 1, foot - 18, t % 2 ? "#ffd84f" : "#ff8a3c", 3, 3);
      };
      balloon(w * 0.18, 30, 11, "#ff5e6c", "#ffffff", "frog", 0);
      balloon(w * 0.82, 28, 11, "#4f8df5", "#e9ff5e", "duck", 2);
      balloon(w * 0.5, 34, 12, "#ffb03c", "#ff7fa5", "mimo", 4);
      for (let i = 0; i < 3; i++) g.art(BIRD[mod(Math.floor(t / 3) + i, 2)], pass(g, t, 0.8, 14, i * 0.12), 25 + i * 6 + Math.sin(t / 7 + i) * 2, { b: "#3a55c9", w: "#b9c8ff", K: "#15171e", o: "#ffb03c" });
    },
  },
  {
    id: "card-beach",
    back(g) {
      const { w, p, disc } = g;
      disc(26, 34, 8, "#ffe98c");
      cloud(g, w - 64, 34, 1, "#ffffff", "#ffe3cf");
      p(0, 45, "#2fa3d9", w, 26);
    },
    live(g, t) {
      const { w, p, disc } = g;
      water(g, t, 45, "#38b0e0", "#a5e4f8", 58);
      // A boat far away, and the frog on a ring.
      const b = pass(g, t, 0.25, 20, 0.5);
      p(b, 43, "#8a5230", 14, 3);
      for (let j = 0; j < 9; j++) p(b + 7, 33 + j, "#ffffff", 1 + j * 0.7);
      const r = w * 0.55 + Math.sin(t / 24) * 14;
      g.who("frog", r - 7, 54 + (t % 16 < 8 ? 0 : 1), t);
      for (let i = -9; i <= 9; i++) p(r + i, 52 + (t % 16 < 8 ? 0 : 1), Math.floor((i + 20) / 4) % 2 ? "#ffffff" : "#ff5e6c", 1, 3);
      // The wave comes and goes.
      const edge = 57 + Math.sin(t / 14) * 2;
      far(g, (x) => edge + Math.sin(x / 8 + t / 10), "#ffffff");
      far(g, (x) => edge + 2 + Math.sin(x / 8 + t / 10), "#ffe2a8");
      for (let i = 0; i < 14; i++) p(spot(i, 6) * w, 63 + spot(i, 7) * 7, "#f0c880", 2);
      const [x, back] = roam(t, 6, w * 0.5, 0.7);
      g.art(CRAB[Math.floor(t / 2) % 2], x, 62, { r: back ? "#f0503c" : "#ff6a4c", K: "#15171e", W: "#ffb09c" });
      // The palm, and Mimo with a ball.
      for (let j = 0; j < 28; j++) p(w - 9 - Math.round((j / 11) ** 1.7), 66 - j, j % 4 ? "#a8683f" : "#8a5230", 3);
      const [px, py] = [w - 12, 38];
      const wind = Math.sin(t / 9);
      for (const [dx, dy] of [[-14, 6], [-14, -2], [12, 5], [12, -2], [-5, 10]]) for (let k = 0; k <= 13; k++) p(px + (dx * k) / 13, py - Math.sin((k / 13) * 3.14) * 4 + ((dy + wind) * k) / 13, k % 3 ? "#3f9c4c" : "#6fc35a", 2, 3);
      const up = jump(t, 22, 22, 18);
      g.who("mimo", w * 0.66, 69, t, up < 4 ? "hop" : "stand");
      const [bx, by] = [w * 0.66 + 7, 52 - up];
      disc(bx, by, 4, "#ffffff");
      disc(bx - 1 + Math.sin(t / 2) * 2, by, 2, "#ff5e6c");
    },
  },
  {
    id: "card-bakery",
    back(g) {
      const { w, p } = g;
      for (let x = 0; x < w; x += 12) p(x, 18, "#ffc9dc", 6, 40);
      // A machine at each end.
      for (const x of [0, w - 26]) {
        p(x, 28, "#8f6cd9", 26, 34);
        p(x, 28, "#b498f0", 26, 3);
        p(x + 4, 34, "#5a3fa6", 18, 9);
      }
      p(0, 66, "#a86a8a", w, 5);
    },
    live(g, t) {
      const { w, p, disc } = g;
      // The belt.
      p(0, 58, "#5a4a72", w, 5);
      for (let i = 0; i < w / 8 + 1; i++) p(mod(i * 8 + t, Math.ceil(w / 8 + 1) * 8) - 8, 58, "#8f7fb0", 4, 1);
      for (let i = 0; i < w / 16; i++) {
        disc(i * 16 + 6, 64, 2, "#3a2f55");
        p(i * 16 + 6 + Math.cos(t / 3), 64 + Math.sin(t / 3), "#c3b4e4");
      }
      const n = Math.ceil((w + 10) / 26);
      for (let i = 0; i < n; i++) {
        const x = mod(i * 26 + t, n * 26) - 10;
        // The cherry comes in the middle.
        const done = x > w / 2 - 4;
        g.art(done ? CAKE[i % 2] : CAKE[i % 2].slice(1), x, done ? 52 : 53, { r: "#e8304f", L: "#fff0a0", W: "#ffffff", p: "#ff9ec0", a: "#8fd8c0", b: "#c98a58" });
      }
      for (const x of [0, w - 26]) {
        p(x, 46, "#8f6cd9", 26, 16);
        p(x + 4, 50, "#3a2f55", 18, 12);
        for (let i = 0; i < 3; i++) p(x + 6 + i * 6, 37, Math.floor(t / 6) % 3 === i ? "#e9ff5e" : "#8f6cd9", 3, 3);
        for (let i = 0; i < 3; i++) {
          const at = mod(t * 0.6 + i * 7, 21);
          disc(x + 13 + Math.sin(at / 4) * 3, 27 - at * 0.6, 1.5 + at / 8, "#ffffff");
        }
      }
      // Mimo puts the cherry on from above, the duck and the frog wait for a cake.
      const down = mod(t, 26) < 6 ? 3 : 0;
      g.who("mimo", w / 2 - 7, 45 + down, t, "fly");
      p(w / 2 - 1, 46 + down, "#e8304f", 3, 3);
      g.who("frog", 34, 71 - jump(t, 26, 9, 5), t, mod(t, 26) < 9 ? "hop" : "stand");
      g.who("duck", w - 46, 71 - jump(t + 12, 26, 9, 4), t);
    },
  },
  {
    id: "card-coins",
    back(g) {
      for (let i = 0; i < 26; i++) g.p(spot(i, 1) * g.w, 20 + spot(i, 2) * 30, "#5a4ab0", 2, 2);
    },
    live(g, t) {
      const { w, p } = g;
      // Our own small jumping game. The way comes again after LONG pixels.
      const LONG = 200;
      const go = t * 1.5;
      for (let i = 0; i < 6; i++) {
        const x = mod(i * 40 - go * 0.4, 240) - 40;
        for (let j = 0; j < 14; j++) p(x + j, 58 - Math.floor(j / 2) * 2, "#392a86", 40 - j * 2, 2);
      }
      for (let i = -1; i < w / LONG + 2; i++) {
        const x0 = i * LONG - mod(go, LONG);
        for (const [a, l] of [[0, 84], [100, 84]]) {
          for (let k = 0; k < l / 7; k++) {
            p(x0 + a + k * 7, 62, k % 2 ? "#2f8f8a" : "#287d80", 7, 9);
            p(x0 + a + k * 7, 62, "#7ff0c8", 7, 2);
            p(x0 + a + k * 7 + 2, 66, "#1f6570", 2, 2);
          }
        }
        // Letters float over the ground, and a pile of books stands in the way.
        [["aaa", "a.a", "aaa", "a.a"], ["aa.", "aaa", "a.a", "aaa"], ["aaa", "a..", "a..", "aaa"]].forEach((rows, k) => g.art(rows, x0 + 36 + k * 7, 38 + Math.sin(t / 5 + k) * 2, { a: "#ffe98c" }));
        [["#ff5e7c", 0], ["#58b8ff", 2], ["#ffb03c", 1]].forEach(([c, d], k) => {
          p(x0 + 134 + Number(d), 59 - k * 3, String(c), 14, 3);
          p(x0 + 144 + Number(d), 60 - k * 3, "#ffffff", 4, 1);
        });
      }
      // Mimo runs in place and jumps where it has to.
      const mx = Math.round(w * 0.3);
      const where = mod(go + mx, LONG);
      const hill = (from: number, long: number, high: number) => (where > from && where < from + long ? Math.sin(((where - from) / long) * Math.PI) * high : 0);
      const up = Math.max(hill(66, 44, 17), hill(116, 46, 24));
      const coin = (a: number, y: number) => {
        for (let i = -1; i < w / LONG + 2; i++) {
          const x = i * LONG - mod(go, LONG) + a;
          if (x < mx + 6) continue;
          const wide = [5, 3, 1, 3][Math.floor(t / 2) % 4];
          p(x + (5 - wide) / 2, y, "#ffd84f", wide, 6);
          if (wide > 2) p(x + (5 - wide) / 2 + 1, y + 1, "#fff6c0", 1, 4);
        }
      };
      coin(10, 53);
      coin(22, 53);
      coin(92, 38);
      coin(141, 34);
      coin(172, 53);
      g.who("mimo", mx, 62 - up, t, up > 1 ? "glide" : "walk");
      g.who("duck", mx - 24, 62 - Math.max(0, Math.sin(((mod(where - 24, LONG) - 66) / 44) * Math.PI) * (mod(where - 24, LONG) > 66 && mod(where - 24, LONG) < 110 ? 17 : 0), mod(where - 24, LONG) > 116 && mod(where - 24, LONG) < 162 ? Math.sin(((mod(where - 24, LONG) - 116) / 46) * Math.PI) * 24 : 0), t, "hop", true);
    },
  },
  {
    id: "card-dragon",
    back(g) {
      const { w, p, disc } = g;
      // The cave: stones hang from above, and a hill of gold.
      for (let i = 0; i < w / 9 + 1; i++) {
        const tall = 6 + spot(i, 3) * 12;
        for (let j = 0; j < tall; j++) p(i * 9 + (j / tall) * 4, 18 + j, "#1d1230", 9 - (j / tall) * 8);
      }
      land(g, () => 63, ["#6a4a7a", "#46305c", "#352347"]);
      for (let i = 0; i < 260; i++) {
        const a = spot(i, 4) * 2 - 1;
        const x = w * 0.58 + a * 56;
        const high = 15 * Math.cos((a * Math.PI) / 2);
        p(x, 67 - spot(i, 5) * high, ["#ffcf3c", "#f0ac2e", "#ffe98c", "#d98f1c"][i % 4], 3, 2);
      }
      disc(w * 0.3, 63, 2.5, "#ff5e7c");
      disc(w * 0.92, 61, 2.5, "#58c8f0");
    },
    live(g, t) {
      const { w, p, disc } = g;
      const x = Math.round(w * 0.5);
      const breath = t % 24 < 12 ? 0 : 1;
      const angry = mod(t, 90) > 58;
      const rows = angry ? DRAGON : DRAGON.map((r, i) => (i === 3 ? r.replace("WW", "gg") : i === 4 ? r.replace("WK", "KK") : r));
      // The wing goes up when it wakes.
      const wing = angry ? Math.sin(t / 2) * 5 : 0;
      for (let i = 0; i < 16; i++) p(x + 24 + i, 45 - i * 0.7 - wing * (i / 16), i % 5 === 4 ? "#8f2f4a" : "#c2486a", 1, 17 - i * 0.8);
      for (let j = 0; j < rows.length; j++) {
        const cut = [...rows[j]];
        cut.forEach((l, i) => l !== "." && p(x + i * 2, 38 + breath + j * 2, { g: "#d95c6c", b: "#ffd0a0", y: "#ffcf6e", r: "#8f2f4a", n: "#5a1c30", W: "#ffffff", K: "#15171e", w: "#ffffff" }[l]!, 2, 2));
      }
      if (angry) {
        // Fire. The friends run away.
        const long = Math.min(mod(t, 90) - 58, 90 - mod(t, 90), 14) * 2.6;
        for (let i = 0; i < long; i++) {
          const half = 1 + i * 0.17 + Math.sin(t + i) * 0.8;
          p(x - 2 - i, 52 + i * 0.12 - half, i < long * 0.35 ? "#fff0a0" : i < long * 0.7 ? "#ffb03c" : "#ff6a3c", 1, half * 2 + 1);
        }
      } else for (let i = 0; i < 3; i++) {
        const at = mod(t * 0.5 + i * 8, 24);
        disc(x - 2 - at / 3, 48 - at * 0.7, 1 + at / 9, "#8f7fa6");
      }
      const at = mod(t, 90);
      const run = at > 58 ? Math.max(-30, 34 - (at - 58) * 5) : at < 40 ? -30 + (at / 40) * 64 : 34;
      const scared = at > 58;
      g.who("mimo", run, 68, t, scared ? "held" : at < 40 ? "walk" : "stand");
      g.who("frog", run - 18, 69 - (scared ? 0 : jump(t, 8, 8, at < 40 ? 4 : 0)), t, scared ? "hop" : "stand");
      for (let i = 0; i < 7; i++) if (mod(t + i * 9, 36) < 7) {
        const [sx, sy] = [w * (0.36 + spot(i, 8) * 0.55), 58 + spot(i, 9) * 8];
        p(sx - 1, sy, "#ffffff", 3);
        p(sx, sy - 1, "#ffffff", 1, 3);
      }
      drift(g, t, 16, ["#ff8a4c", "#ffb03c"], -0.4, 6, 60);
    },
  },
  {
    id: "card-robots",
    back(g) {
      const { w, p } = g;
      p(0, 60, "#35507a", w, 11);
      p(0, 60, "#7fa6d9", w, 1);
      for (let x = 4; x < w; x += 18) p(x, 65, "#294063", 10, 2);
      // Pipes and a big screen.
      p(0, 24, "#3f5f8f", w, 3);
      for (let x = 20; x < w; x += 44) p(x, 23, "#7fa6d9", 4, 5);
      p(w / 2 - 22, 30, "#7fa6d9", 44, 24);
      p(w / 2 - 20, 32, "#0c1a33", 40, 20);
    },
    live(g, t) {
      const { w, p, disc } = g;
      const gear = (x: number, y: number, r: number, way: number, a: string, b: string) => {
        disc(x, y, r, a);
        for (let k = 0; k < 8; k++) {
          const q = (k / 8) * TAU + (t / 14) * way;
          p(x + Math.cos(q) * (r + 1) - 1, y + Math.sin(q) * (r + 1) - 1, a, 3, 3);
        }
        disc(x, y, r * 0.55, b);
        for (let k = 0; k < 4; k++) p(x + Math.cos((k / 4) * TAU + (t / 14) * way) * r * 0.3, y + Math.sin((k / 4) * TAU + (t / 14) * way) * r * 0.3, a, 2, 2);
      };
      gear(14, 41, 9, 1, "#ffb03c", "#d9803c");
      gear(33, 47, 6, -1.5, "#8fa9cf", "#5f7ba6");
      gear(w - 16, 40, 10, -1, "#58c8a0", "#3a9478");
      // A line on the screen, then a face.
      if (mod(t, 80) < 46) for (let i = 0; i < 38; i++) p(w / 2 - 19 + i, 42 + Math.sin(i / 3 + t / 3) * 6 * Math.sin(i / 12 + t / 20), "#7fffb0", 1, 2);
      else {
        for (const x of [-9, 6]) p(w / 2 + x, mod(t, 14) < 2 ? 40 : 37, "#e9ff5e", 4, mod(t, 14) < 2 ? 1 : 6);
        for (let i = -5; i <= 5; i++) p(w / 2 + i, 48 - (i * i) / 9, "#e9ff5e");
      }
      const robot = (x: number, r: string, late: number) => {
        const up = mod(t + late, 6) < 3 ? 0 : 1;
        g.art(ROBOT, x, 56 - up, { y: mod(t + late, 16) < 8 ? "#ff5e6c" : "#ffd84f", m: "#dfe8f7", d: "#1c2f5a", L: mod(t + late, 30) < 2 ? "#1c2f5a" : "#6fe8ff", n: "#7b90b5", r, b: "#ffd84f" });
        p(x + (up ? 1 : 3), 68, "#7b90b5", 3, 1);
        p(x + (up ? 6 : 8) - 1, 68, "#7b90b5", 3, 1);
      };
      robot(roam(t, 4, w * 0.4, 0.55)[0], "#ff5e6c", 0);
      const [x] = roam(t, w * 0.5, w - 16, 0.4, 0.5);
      robot(x, "#58c8f0", 4);
      // It carries a box.
      p(x - 1, 49 - (mod(t + 4, 6) < 3 ? 0 : 1), "#c98a58", 12, 7);
      p(x + 4, 49 - (mod(t + 4, 6) < 3 ? 0 : 1), "#ffe0b0", 2, 7);
      g.who("mimo", w * 0.44, 69 - jump(t, 80, 10, 6), t, mod(t, 80) < 46 ? "stand" : "hop");
    },
  },
  {
    id: "card-roofs",
    back(g) {
      const { w, disc } = g;
      disc(w * 0.66, 36, 16, "#ffd9a8");
      disc(w * 0.66, 36, 14, "#fff0cc");
      for (const [x, y, r] of [[-6, -4, 3], [5, 3, 4], [-3, 7, 2]]) disc(w * 0.66 + x, 36 + y, r, "#ffe0b4");
    },
    live(g, t) {
      const { w, p } = g;
      const go = t * 2;
      // Roofs far away, then the roofs they run on.
      for (let i = 0; i < 9; i++) {
        const x = mod(i * 32 - go * 0.3, 288) - 36;
        p(x, 50 + (i % 3) * 3, "#4a2a62", 26, 21);
        for (let j = 0; j < 5; j++) p(x - 3 + j, 50 + (i % 3) * 3 - j, "#5a3374", 32 - j * 2);
        if (i % 2) p(x + 6, 58, "#ffc46a", 4, 4);
      }
      const LONG = 72;
      for (let i = -1; i < w / LONG + 2; i++) {
        const x = i * LONG - mod(go, LONG);
        p(x + 3, 64, "#2b1740", 50, 7);
        for (let j = 0; j < 4; j++) p(x + j - 1, 63 - j, j === 3 ? "#ff8a70" : "#c2486a", 58 - j * 2);
        for (let k = 0; k < 9; k++) p(x + 2 + k * 6, 61, "#8f2f52", 1, 3);
        p(x - 3, 60, "#ffcf6e", 3, 2);
        p(x + 56, 60, "#ffcf6e", 3, 2);
        // Lanterns under the roof.
        p(x + 12, 65, "#ff9a3c", 4, 5);
        p(x + 40, 65, "#ff9a3c", 4, 5);
      }
      const run = (n: "mimo" | "frog" | "badger", x: number, band: string, high: number) => {
        const at = mod(go + x + 7, LONG);
        const air = at > 44 ? (at - 44) / 40 : at < 12 ? (at + 28) / 40 : 0;
        const up = Math.sin(air * Math.PI) * 13;
        g.who(n, x, 60 - up, t, n === "mimo" ? (up > 1 ? "held" : "walk") : "hop");
        // A headband with two ends in the wind.
        const y = 60 - up - high;
        p(x, y, band, n === "mimo" ? 14 : 14, 2);
        for (let i = 0; i < 8; i++) {
          p(x - i, y + Math.sin(i / 2 + t / 2) * 1.5, band);
          p(x - i, y + 2 + Math.sin(i / 2 + t / 2 + 1) * 1.5, band);
        }
      };
      run("frog", w * 0.12, "#e8503f", 6);
      run("mimo", w * 0.38, "#e8503f", 9);
      run("badger", w * 0.66, "#4f8df5", 14);
      drift(g, t, 18, ["#ff9ec0", "#d97fb0"], 0.5, 8);
    },
  },
];
