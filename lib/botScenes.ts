import { cloud, far, flower, land, water, type Pen, type Scene } from "./dockScenes";
import { jump, mod, roam } from "./marketCards";
import { spot } from "./pixelHill";

export { paintBack, pen } from "./dockScenes";

/**
 * The banners of the bots: each one at its own job. They are not in the Market and nobody can get them.
 * The face stands over the lower left, so everything that matters is on the right.
 */
const sign = (g: Pen, rows: string[], x: number, y: number, a: string) => g.art(rows, x, y, { a });
const Q = ["aaaa.", "...aa", "..aa.", ".aa..", ".....", ".aa.."];
const LETTERS: Record<string, string[]> = { A: [".a.", "a.a", "aaa", "a.a", "a.a"], B: ["aa.", "a.a", "aa.", "a.a", "aa."], C: ["aaa", "a..", "a..", "a..", "aaa"], D: ["aa.", "a.a", "a.a", "a.a", "aa."] };

export const SCENES: Scene[] = [
  {
    // MIMO sends the news from the lighthouse at the end of the dock.
    id: "bot-mimo", sky: ["#2b43d8", "#4a6cf0", "#7fa4ff", "#ffd9b0"],
    back(g) {
      const { w, p, disc } = g;
      disc(w - 84, 50, 10, "#fff0b0");
      cloud(g, w - 118, 27, 1, "#dfe8ff", "#a9c0ff");
      // The lighthouse on its rock.
      for (let j = 0; j < 34; j++) p(w - 24 - j * 0.09, 25 + j, Math.floor(j / 7) % 2 ? "#ff6a5c" : "#ffffff", 11 + j * 0.18);
      for (let j = 0; j < 34; j++) p(w - 15 + j * 0.09, 25 + j, Math.floor(j / 7) % 2 ? "#cf4540" : "#cdd8f5", 2);
      p(w - 27, 23, "#22307a", 17, 2);
      p(w - 24, 15, "#22307a", 11, 1);
      for (let j = 0; j < 5; j++) p(w - 19 - j, 10 + j, "#ff6a5c", 1 + j * 2);
      disc(w - 18, 64, 15, "#5f6aa6", -Infinity, 66);
      disc(w - 22, 62, 10, "#7f8ac6", -Infinity, 62);
    },
    live(g, t) {
      const { w, p } = g;
      // Its light goes round.
      const turn = Math.cos(t / 14);
      p(w - 23, 16, "#fff7c0", 9, 7);
      p(w - 20, 17, "#ffd84f", 3, 5);
      for (let i = 0; i < 62; i++) if (i < Math.abs(turn) * 62) p(turn < 0 ? w - 24 - i : w - 14 + i, 19 - i * 0.09, "rgba(255,245,190,.28)", 1, 2 + i * 0.18);
      water(g, t, 61, "#2f5fd0", "#8fb4ff");
      // The dock.
      for (const x of [w - 98, w - 76, w - 54, w - 36]) p(x, 60, "#8a4a30", 3, 9);
      p(w - 102, 57, "#e2875c", 76, 3);
      p(w - 102, 60, "#a8583a", 76, 1);
      for (let x = w - 96; x < w - 28; x += 9) p(x, 57, "#a8583a", 1, 3);
      // A flag with an M.
      p(w - 40, 33, "#ffffff", 1, 24);
      for (let i = 0; i < 15; i++) p(w - 39 + i - 15, 33 + Math.round(Math.sin(i / 3 + t / 4)), "#dcff4a", 1, 9);
      sign(g, ["a...a", "aa.aa", "a.a.a", "a...a"], w - 50, 36 + Math.round(Math.sin(2 + t / 4)), "#15171e");
      const talks = mod(t, 40) < 24;
      g.who("mimo", w - 78, 57 - jump(t, 40, 8, 5), t, mod(t, 40) < 8 ? "hop" : "stand");
      // Its horn, and the news that fly away as paper planes.
      const y = 47 - Math.round(jump(t, 40, 8, 5));
      for (let i = 0; i < 6; i++) p(w - 79 - i, y - i * 0.7, i > 4 ? "#ffd84f" : "#ff6a5c", 1, 3 + i * 1.4);
      if (talks) for (let k = 0; k < 2; k++) for (let i = 0; i < 5; i++) p(w - 89 - k * 4 - (i === 0 || i === 4 ? 0 : 1), y - 2 - k + i * (2 + k * 0.5), "#ffffff");
      for (let i = 0; i < 4; i++) {
        const q = mod(t * 0.9 + i * 38, w + 40);
        const [a, b] = [w - 92 - q + 30, 40 - q * 0.12 + Math.sin(t / 7 + i * 2) * 3 - i * 3];
        g.art(["......aaa", "..aaaaaa.", "aaaaabb..", "...bbb...", "....b...."], a, b, { a: "#ffffff", b: "#b9c8f5" });
      }
    },
  },
  {
    // JUSTO at its desk in the hall of rules.
    id: "bot-badger", sky: ["#33407c", "#3b4a8c", "#44559c", "#4d60ac"],
    back(g) {
      const { w, p, disc } = g;
      // Tall pillars, and a window with light between them.
      for (let i = 0; i < w / 40 + 1; i++) {
        if (i === 1) continue;
        const x = w - 12 - i * 40;
        p(x - 1, 14, "#e8edff", 13, 3);
        p(x, 17, "#c3ceef", 11, 44);
        for (const k of [2, 5, 8]) p(x + k, 18, "#98a7d6", 1, 42);
        p(x - 2, 60, "#e8edff", 15, 3);
      }
      disc(w - 46, 26, 9, "#ffe9a8");
      p(w - 55, 26, "#ffe9a8", 19, 16);
      p(w - 46, 17, "#8f9fd8", 1, 25);
      p(w - 55, 29, "#8f9fd8", 19, 1);
      p(0, 62, "#8a5a44", w, 9);
      p(0, 62, "#b07a5c", w, 1);
      // Books of rules.
      ([["#ff6a5c", 12], ["#58b8ff", 10], ["#ffcf3c", 13], ["#7fd36a", 11]] as const).forEach(([c, wide], i) => {
        p(w - 21 + (i % 2), 58 - i * 4, c, wide, 4);
        p(w - 21 + (i % 2) + wide - 2, 59 - i * 4, "#ffffff", 2, 2);
      });
    },
    live(g, t) {
      const { w, p } = g;
      for (let i = 0; i < 9; i++) p(w - 60 + spot(i, 1) * 26 + Math.sin(t / 12 + i) * 2, 20 + mod(spot(i, 2) * 40 + t * 0.2, 40), "#fff3c8");
      const hit = mod(t, 34);
      g.who("badger", w - 55, 52, t);
      // The desk stands before it, and the hammer comes down.
      p(w - 68, 50, "#c98a5c", 42, 3);
      p(w - 66, 53, "#9a6040", 38, 13);
      p(w - 60, 56, "#7a4830", 26, 7);
      p(w - 49, 58, "#ffcf3c", 4, 3);
      const down = hit < 3 || (hit > 6 && hit < 9);
      const [a, b] = down ? [w - 36, 46] : [w - 35, 38];
      p(a, b, "#6b3a26", 7, 4);
      p(a + 7, b + 1, "#e2a878", down ? 6 : 5, 2);
      p(w - 38, 49, "#6b3a26", 10, 1);
      if (down) for (const [x, y] of [[-3, -2], [9, -4], [-4, 1]]) p(a + x, b + y, "#fff3c8", 2, 1);
      // The scales go up and down, and are even in the end.
      const tip = Math.round(Math.sin(t / 9) * 4 * (0.4 + 0.6 * Math.abs(Math.cos(t / 40))));
      const x = w - 84;
      p(x, 26, "#ffcf3c", 2, 34);
      p(x - 5, 59, "#ffcf3c", 12, 3);
      p(x - 1, 24, "#fff0a0", 4, 3);
      for (let i = -13; i <= 13; i++) p(x + 1 + i, 28 + (i / 13) * tip, "#ffcf3c", 1, 2);
      for (const s of [-1, 1]) {
        const [q, y] = [x + 1 + s * 13, 29 + s * tip];
        for (let j = 0; j < 9; j++) {
          p(q - j * 0.55, y + j, "#f0e2b0");
          p(q + j * 0.55, y + j, "#f0e2b0");
        }
        p(q - 6, y + 9, "#ffcf3c", 13, 2);
        p(q - 4, y + 11, "#e0a52c", 9, 1);
        p(q - 2, y + 5, s < 0 ? "#ff6a5c" : "#58b8ff", 5, 4);
      }
    },
  },
  {
    // LENTO carries one word a day through the garden.
    id: "bot-snail", sky: ["#7fd0c8", "#a4e0cc", "#cdefd2", "#f3f8d4"],
    back(g) {
      const { w, p, disc } = g;
      disc(w - 26, 27, 8, "#fff6c4");
      cloud(g, w - 74, 23, 1, "#ffffff", "#d4f2ea");
      far(g, (x) => 47 - 5 * Math.sin((x - w) / 21), "#a5dcae");
      far(g, (x) => 53 - 4 * Math.sin((x - w) / 14 + 1), "#7fca92");
      land(g, (x) => 61 - Math.sin((x - w) / 12), ["#b9e678", "#6fbf6a", "#58a85c"]);
      // Big grass and mushrooms.
      for (let i = 0; i < 9; i++) for (let j = 0; j < 15 + (i % 3) * 5; j++) p(w - 6 - i * 2 + Math.sin(j / 7 + i) * 2, 62 - j, i % 2 ? "#4f9f58" : "#7fc96a", j > 12 ? 1 : 2);
      for (const [x, r, c] of [[w - 92, 6, "#ff6a5c"], [w - 101, 4, "#ffb03c"]] as const) {
        p(x - 1, 63 - r * 2, "#fff4e0", 3, r * 2);
        disc(x, 63 - r * 1.6, r, c, 0, 63 - r * 1.6);
        p(x - 2, 62 - r * 2.2, "#ffffff", 2, 1);
        p(x + 2, 63 - r * 2, "#ffffff", 1, 1);
      }
    },
    live(g, t) {
      const { w, p } = g;
      // Flowers with a letter in the middle; they open one after another.
      ["A", "B", "C", "D"].forEach((l, i) => {
        const [x, y] = [w - 82 + i * 17, 38 + (i % 2) * 5];
        const sway = Math.sin(t / 12 + i) * 1.4;
        for (let j = 0; j < 62 - y; j++) p(x + sway * (1 - j / (62 - y)), y + j, "#4f9f58");
        p(x + 1, y + 13, "#6fbf6a", 4, 2);
        p(x - 4, y + 16, "#6fbf6a", 4, 2);
        const c = ["#ff8fbb", "#ffb03c", "#8fa4ff", "#ff8a70"][i];
        const wide = mod(t / 3 - i * 5, 40) < 30 ? 5 : 3;
        for (let k = 0; k < 6; k++) g.disc(x + sway + Math.cos(k * 1.05) * wide, y + Math.sin(k * 1.05) * wide, 2.4, c);
        g.disc(x + sway, y, 4, "#fff6d0");
        if (wide === 5) sign(g, LETTERS[l], x + sway - 1, y - 2, "#3a2f5a");
      });
      // Very slowly it goes home, with a book on its house.
      const [x, back] = roam(t, w - 90, w - 30, 0.12);
      for (let i = 0; i < 9; i++) p(x + (back ? 17 : -3) + (back ? i * 2 : -i * 2), 68, i % 2 ? "#d9f7c0" : "#a9e08a", 1, 1);
      g.who("snail", x, 69, t, "stand", !back);
      const bx = back ? x + 5 : x + 1;
      p(bx, 55, "#2b43d8", 11, 4);
      p(bx + 1, 56, "#ffffff", 10, 2);
      // A butterfly rests on it for a moment.
      const [a, b] = [w - 60 + Math.cos(t / 21) * 34, 27 + Math.sin(t / 9) * 5];
      const open = t % 4 < 2 ? 3 : 1;
      p(a - open, b - 1, "#ff8fbb", open, 3);
      p(a + 1, b - 1, "#ff8fbb", open, 3);
      p(a, b - 1, "#3a2f5a", 1, 4);
    },
  },
  {
    // HOPO jumps from leaf to leaf, full of questions.
    id: "bot-frog", sky: ["#ffb648", "#ffc864", "#ffda84", "#ffeaa8"],
    back(g) {
      const { w, p, disc } = g;
      disc(w - 58, 48, 15, "#fff6cf");
      cloud(g, w - 28, 27, 1, "#fff3d0", "#ffd896");
      far(g, (x) => 49 - 3 * Math.sin((x - w) / 16), "#e0a24c", 58);
      far(g, (x) => 52 - 3 * Math.abs(Math.sin((x - w) / 9)), "#8fae5a", 58);
      for (let i = 0; i < 6; i++) {
        const [x, tall] = [w - 4 - i * 3, 20 + (i % 3) * 7];
        p(x, 62 - tall, "#5f8a44", 1, tall);
        if (i % 2 === 0) p(x - 1, 60 - tall, "#8a5230", 3, 8);
      }
    },
    live(g, t) {
      const { w, p, disc } = g;
      water(g, t, 57, "#4aa8b8", "#a5e4e0");
      p(0, 57, "#d4f4e4", w, 1);
      for (let j = 0; j < 9; j++) p(w - 58 - 9 + j * 0.8 + Math.sin(t / 5 + j) * 1.5, 59 + j, "rgba(255,246,207,.5)", 18 - j * 1.6);
      // Two leaves; it jumps over and back.
      const [l, r] = [w - 88, w - 40];
      const q = mod(t, 56);
      const there = q < 28;
      const s = Math.min(1, (there ? q : q - 28) / 11);
      const from = there ? l : r;
      const to = there ? r : l;
      const x = from + (to - from) * s;
      const high = Math.sin(s * Math.PI) * 24;
      for (const c of [l, r]) {
        const wet = s === 1 && Math.abs(c - to) < 1 && mod(q, 28) < 14 ? 1 : 0;
        p(c - 4, 64 + wet, "#4f9f58", 24, 3);
        p(c - 2, 63 + wet, "#8fd06a", 20, 2);
        p(c + 14, 63 + wet, "#4aa8b8", 3, 1);
      }
      flower(g, r + 19, 63, "#ff8fbb");
      // Questions come up like bubbles.
      for (let i = 0; i < 4; i++) {
        const y = 54 - mod(t * 0.45 + i * 14, 50);
        const a = w - 100 + i * 25 + Math.sin(t / 8 + i * 2) * 3;
        const c = ["#2b43d8", "#e8435a", "#1f8a5a", "#8f4fc7"][i];
        disc(a + 2, y + 3, 6, "#ffffff");
        p(a - 1, y - 1, "#eaf1ff", 2, 2);
        sign(g, Q, a, y, c);
      }
      if (s < 0.35 || (s === 1 && mod(q, 28) < 17)) for (let i = 0; i < 6; i++) p((s < 1 ? from : to) - 5 + i * 5, 62 - spot(i, Math.floor(q / 3)) * 6, "#eafcff", 1, 2);
      g.who("frog", x, 64 - high, t, s < 1 ? "hop" : "stand", !there);
    },
  },
  {
    // DUKO shows a film to its friends.
    id: "bot-duck", sky: ["#3a1230", "#42163a", "#4c1b42", "#56204a"],
    back(g) {
      const { w, p } = g;
      p(0, 64, "#2a0d24", w, 7);
      // The screen, and red curtains with folds.
      p(w - 91, 15, "#ffcf6e", 66, 41);
      p(w - 89, 17, "#15171e", 62, 37);
      for (const [from, wide] of [[w - 104, 13], [w - 25, 25]]) for (let x = 0; x < wide; x++) p(from + x, 11, ["#b8243c", "#e0445a", "#c93048", "#8f1a30"][x % 4], 1, 50 + Math.round(Math.sin(x / 2) * 1.4));
      for (let x = w - 104; x < w; x++) p(x, 11, x % 6 < 3 ? "#e0445a" : "#b8243c", 1, 4 + Math.round(Math.abs(Math.sin((x - w) / 6)) * 3));
      p(w - 104, 15, "#ffcf6e", 104, 1);
    },
    live(g, t) {
      const { w, p, disc } = g;
      const [x, y] = [w - 88, 18];
      const film = mod(Math.floor(t / 52), 3);
      const at = mod(t, 52);
      if (at < 9) {
        // 3, 2, 1 …
        p(x, y, "#e8e2d0", 60, 35);
        for (let a = 0; a < 40; a++) p(x + 30 + Math.cos(a / 6.37) * 13, y + 17 + Math.sin(a / 6.37) * 13, "#8a8272");
        const n = [["aaa", "..a", "aaa", "..a", "aaa"], ["aaa", "..a", "aaa", "a..", "aaa"], [".a.", "aa.", ".a.", ".a.", "aaa"]][Math.min(2, Math.floor(at / 3))];
        n.forEach((r, j) => [...r].forEach((c, i) => c === "a" && p(x + 26 + i * 3, y + 10 + j * 3, "#2a2a2a", 3, 3)));
      } else if (film === 0) {
        // A boat on the sea.
        p(x, y, "#8fd4ff", 60, 24);
        disc(x + 48, y + 7, 4, "#fff0a0");
        const b = x + 4 + (at - 9) * 0.9;
        for (let j = 0; j < 11; j++) p(b + 6, y + 9 + j, "#ffffff", 1 + j * 0.7);
        p(b, y + 21, "#c2413c", 14, 3);
        p(b + 2, y + 24, "#8f2a2c", 10, 1);
        p(x, y + 24, "#2f7fd0", 60, 11);
        for (let i = 0; i < 8; i++) p(x + 2 + mod(i * 13 - t, 54), y + 26 + (i % 3) * 3, "#a9dcff", 4);
      } else if (film === 1) {
        // A rocket among the stars.
        p(x, y, "#151a4a", 60, 35);
        for (let i = 0; i < 16; i++) p(x + mod(spot(i, 1) * 58 - t, 58), y + spot(i, 2) * 33, "#ffffff");
        disc(x + 47, y + 9, 5, "#ff9a5c");
        const b = x + 5 + (at - 9) * 0.7;
        const c = y + 17 + Math.sin(t / 5) * 3;
        for (let i = 0; i < 6; i++) p(b - i, c + 1, i < 2 ? "#ffe14d" : "#ff7a3c", 1, 3);
        p(b, c - 1, "#ffffff", 10, 6);
        p(b + 10, c, "#ff5e6c", 3, 4);
        p(b, c - 3, "#ff5e6c", 4, 2);
        p(b, c + 5, "#ff5e6c", 4, 2);
        p(b + 6, c + 1, "#4f8df5", 2, 2);
      } else {
        // Two friends under a red moon.
        p(x, y, "#ff9ab8", 60, 35);
        disc(x + 30, y + 15, 10, "#ffe0c0");
        p(x, y + 28, "#7a3a6a", 60, 7);
        g.who("mimo", x + 13, y + 29 - jump(t, 14, 6, 3), t);
        g.who("frog", x + 32, y + 29 - jump(t + 7, 14, 6, 3), t, "stand", true);
      }
      // Dust in the light.
      for (let i = 0; i < 10; i++) if (mod(t + i * 5, 20) > 6) p(w - 100 + spot(i, 3) * 80, 55 + spot(i, 4) * 7, "#ffd9e6");
      // The seats, and Duko with the popcorn.
      for (let i = 0; i < 6; i++) {
        p(w - 17 - i * 17, 62, "#8f1a30", 15, 9);
        p(w - 16 - i * 17, 61, "#c93048", 13, 3);
      }
      const up = jump(t, 26, 7, 4);
      g.who("duck", w - 41, 68 - up, t, "stand", true);
      p(w - 41, 62, "#c93048", 15, 9);
      p(w - 58, 59, "#ffffff", 9, 10);
      for (const k of [0, 4, 8]) p(w - 58 + k, 59, "#e8304f", 2, 10);
      for (let i = 0; i < 5; i++) p(w - 58 + i * 2, 57 + (i % 2), "#fff3c0", 2, 2);
      for (let i = 0; i < 3; i++) {
        const q = mod(t + i * 9, 26) / 13;
        if (q < 1) p(w - 54 + q * 14, 56 - Math.sin(q * Math.PI) * (10 + i * 2), "#fff3c0", 2, 2);
      }
    },
  },
];
