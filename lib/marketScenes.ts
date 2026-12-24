import { DUSK, cloud, far, fall, flower, land, stars, water, type Pen, type Scene } from "./dockScenes";
import { spot } from "./pixelHill";

export { paintBack, pen } from "./dockScenes";

/** The banners of the Market. Drawn like the free pictures (see dockScenes.ts), and loaded only when someone wears one. */

/** A round sweet on a stick, with a swirl. */
function lolly({ p, disc }: Pen, x: number, foot: number, tall: number, r: number, a: string, b: string) {
  p(x, foot - tall, "#ffffff", 2, tall);
  disc(x, foot - tall, r, a);
  for (let i = 0; i < 26; i++) {
    const at = i / 3.4;
    const d = (i / 26) * (r - 1);
    p(x + Math.cos(at) * d, foot - tall + Math.sin(at) * d, b, 2, 1);
  }
}

export const SCENES: Scene[] = [
  {
    id: "banner-candy", sky: ["#8a4fc7", "#b768d2", "#e78fd2", "#ffc2dc"],
    back(g) {
      const { w, p, disc } = g;
      cloud(g, w - 118, 44, 1, "#fff3fa", "#ffd9ec");
      far(g, (x) => 50 - 6 * Math.sin(x / 16), "#f3a0cf");
      // Hills of ice cream with a pink edge.
      land(g, (x) => 60 - 5 * Math.sin((x + 8) / 19), ["#ffffff", "#ffd9ea", "#ffbcd9"]);
      lolly(g, w - 22, 60, 24, 9, "#ff6fa5", "#ffffff");
      lolly(g, w - 92, 60, 17, 6, "#58c8f0", "#ffffff");
      // A striped stick with a round top.
      for (let j = 0; j < 22; j++) p(w - 52, 39 + j, Math.floor(j / 3) % 2 ? "#ff5e6c" : "#ffffff", 4);
      for (let i = 0; i < 9; i++) p(w - 60 + i, 36 + (i < 2 ? 2 - i : 0), Math.floor(i / 3) % 2 ? "#ffffff" : "#ff5e6c", 1, 4);
      for (let i = 0; i < 20; i++) p(spot(i, 5) * w, 63 + spot(i, 6) * 7, ["#ff6fa5", "#58c8f0", "#ffd84f", "#86d275"][i % 4], 2);
      disc(w - 108, 63, 4, "#86d275", 0, 63);
    },
    live(g, t) {
      fall(g, t, 16, ["#ffffff", "#ffe08a", "#ff9ec0"], 0.18, 5);
      g.who("mimo", g.w - 80, 62, t);
      g.who("duck", g.w - 44, 64, t);
    },
  },
  {
    id: "banner-bamboo", sky: ["#1f6a5a", "#2f8a6c", "#58ab7c", "#9ccf92"],
    back(g) {
      const { w, p } = g;
      g.disc(w - 60, 38, 11, "#eef7c0");
      const stem = (x: number, light: string, dark: string, wide: number) => {
        p(x, 0, dark, wide, 71);
        p(x, 0, light, wide - 1, 71);
        for (let y = 6 + (x % 7); y < 66; y += 11) {
          p(x - 1, y, dark, wide + 2);
          const side = (x + y) % 2 ? 1 : -1;
          if (x > w - 84 || y > 30) for (let k = 0; k < 6; k++) p(x + (side > 0 ? wide + k : -1 - k), y - 2 + Math.floor(k / 2), k % 2 ? "#7cc96a" : "#58ab52", 1, 2);
        }
      };
      for (let i = 0; i < w / 15; i++) stem(w - 6 - i * 15 - Math.round(spot(i, 7) * 5), "#4d9e78", "#3b8567", 2);
      for (let i = 0; i < w / 27; i++) stem(w - 14 - i * 27 - Math.round(spot(i, 8) * 6), "#8fd06a", "#4c9a4b", 4);
      land(g, (x) => 62 - 2 * Math.sin(x / 13), ["#a9d65c", "#57a03f", "#418737"]);
      for (let i = 0; i < 6; i++) flower(g, w - 8 - spot(i, 9) * 90, 66 + (i % 3), i % 2 ? "#ffffff" : "#ffb3c4");
    },
    live(g, t) {
      fall(g, t, 12, ["#c5e88a", "#8fd06a"], 0.22, 7);
      g.who("badger", g.w - 46, 65, t);
      g.who("frog", g.w - 78, 66, t);
      // Small lights between the stems.
      for (let i = 0; i < 9; i++) if ((t + i * 9) % 40 > 12) g.p(g.w - spot(i, 1) * 95 + Math.sin(t / 14 + i) * 4, 34 + spot(i, 2) * 26 + Math.cos(t / 17 + i) * 3, "#f4ffa8", 2, 2);
    },
  },
  {
    id: "banner-ship", sky: DUSK,
    back(g) {
      const { w, disc } = g;
      disc(w - 96, 50, 10, "#ffe08a");
      cloud(g, w - 34, 38, 1, "#ffc9b0", "#e79aa6");
    },
    live(g, t) {
      const { w, p } = g;
      stars(g, t, 12, 30);
      const up = Math.round(Math.sin(t / 10));
      const x = w - 74;
      const y = 53 + up;
      // Masts, sails and the black flag.
      p(x + 16, y - 27, "#6b4030", 2, 27);
      p(x + 36, y - 33, "#6b4030", 2, 33);
      const sail = (sx: number, sy: number, a: number, b: number) => {
        for (let j = 0; j < b; j++) {
          const puff = Math.round(Math.sin((j / b) * 3.14) * 2);
          p(sx, sy + j, Math.floor(j / 4) % 2 ? "#ff8a70" : "#fff4e0", a + puff);
        }
      };
      sail(x + 9, y - 23, 15, 15);
      sail(x + 28, y - 26, 18, 19);
      p(x + 38, y - 33, "#1a1d3a", 10 - (t % 8 < 4 ? 1 : 0), 6);
      p(x + 41, y - 32, "#ffffff", 3, 2);
      p(x + 42, y - 30, "#ffffff", 1, 1);
      // The ship: wide at the top, narrow in the water.
      for (let j = 0; j < 12; j++) p(x + Math.round(j * 0.9), y + j, j < 2 ? "#e0a25a" : j % 4 ? "#8a5230" : "#6b4030", 56 - Math.round(j * 1.7));
      p(x + 48, y - 4, "#8a5230", 9, 5);
      for (let i = 0; i < 4; i++) p(x + 12 + i * 9, y + 4, "#2b1f3e", 3, 3);
      g.who("duck", x + 1, y, t);
      water(g, t, 62, "#4a4fb0", "#a8a4ee");
      for (let i = 0; i < w; i++) if (i % 11 < 7) p(i, 62 + Math.round(Math.sin(i / 6 + t / 7) * 0.8), "#d6cdf8");
      p(w - 104, 64, "#ffe08a", 14);
      p(w - 101, 67, "#ffd08a", 9);
    },
  },
  {
    id: "banner-volcano", sky: ["#2a1240", "#4a1d55", "#8a2f58", "#d9573f"],
    back(g) {
      const { w, p, disc } = g;
      far(g, (x) => 52 - 5 * Math.sin(x / 11) - 3 * Math.sin(x / 5), "#6a2550");
      // The mountain, steep at the top, with a mouth full of light.
      const c = w - 44;
      disc(c, 27, 13, "rgba(255,150,70,.22)");
      for (let y = 29; y < 71; y++) {
        const half = Math.round(8 + (y - 29) ** 1.16 * 0.62);
        p(c - half, y, "#4b2440", half * 2);
        p(c - half, y, "#6d3550", Math.round(half * 0.7));
        for (let k = 0; k < 3; k++) if (spot(y, k) > 0.55) p(c - half + spot(k, y) * half * 2, y, "#38182f", 3);
      }
      p(c - 7, 28, "#ffd84f", 15, 2);
      land(g, (x) => 65 - 1.5 * Math.sin(x / 9), ["#7a3a4e", "#4b2440", "#38182f"]);
    },
    live(g, t) {
      const { w, p, disc } = g;
      const c = w - 44;
      // Smoke, sparks and two rivers of lava.
      for (let i = 0; i < 4; i++) {
        const at = (t * 0.4 + i * 9) % 36;
        disc(c + Math.round(Math.sin(i + at / 6) * 4 + at / 4), Math.round(27 - at * 0.6), 3 + Math.floor(at / 9), "rgba(190,150,180,.35)");
      }
      for (let i = 0; i < 12; i++) {
        const at = ((t * 1.1 + spot(i, 3) * 30) % 30) / 30;
        const go = (spot(i, 4) - 0.5) * 44;
        p(c + go * at, 27 - Math.sin(at * 3.14) * (10 + spot(i, 5) * 13) + at * 14, i % 3 ? "#ffb03c" : "#fff0a0", 2, 2);
      }
      for (let y = 29; y < 66; y++) {
        const hot = (y * 3 - t) % 12;
        const colour = hot > -4 && hot < 4 ? "#ffd84f" : "#ff7a3c";
        p(c - 2 + Math.sin(y / 5) * 3, y, colour, y < 46 ? 4 : 6);
        if (y > 38) p(c + 6 + (y - 38) * 0.6 + Math.sin(y / 4), y, colour, 3);
      }
      p(c - 14, 66, (t % 20) < 10 ? "#ff7a3c" : "#ff9a4c", 34, 3);
      g.who("frog", w - 92, 66, t);
      g.who("mimo", w - 114, 66, t);
    },
  },
];
