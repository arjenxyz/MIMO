import { type Pen, type Scene } from "./dockScenes";
import { spot } from "./pixelHill";

export { paintBack, pen } from "./dockScenes";

/** The room of the lofi music, over its channel. Without music it is dark and Mimo sleeps. Only the lowest 40 rows are seen. */
const FLOOR = 61;
const mod = (n: number, m: number) => ((n % m) + m) % m;
const note = ({ p }: Pen, x: number, y: number, c: string) => {
  p(x + 2, y, c, 1, 5);
  p(x + 3, y, c, 2, 1);
  p(x + 4, y + 1, c, 1, 1);
  p(x, y + 4, c, 3, 2);
};
function room(on: boolean): Scene {
  const c = on
    ? { wall: "#4a3f8f", wall2: "#54479c", desk: "#c98552", edge: "#e8a86c", low: "#8a5238", sky: "#1d2a6b", town: "#2f3f8f", win: "#ffd84f", frame: "#e9d9ff", leaf: "#5fc07a", pot: "#ff8a5c", box: "#2a2350", ring: "#7f6fd0", lamp: "#ff6a8c" }
    : { wall: "#1f2350", wall2: "#232858", desk: "#4a3a52", edge: "#5a4862", low: "#332a40", sky: "#121840", town: "#1c2558", win: "#6a6a5a", frame: "#4a5288", leaf: "#2f5f56", pot: "#6a4650", box: "#141734", ring: "#343c70", lamp: "#5a3a58" };
  return {
    id: on ? "room-lofi" : "room-quiet",
    sky: [c.wall, c.wall, c.wall, c.wall],
    back(g) {
      const { w, p, disc } = g;
      for (let x = 4; x < w; x += 10) p(x, 0, c.wall2, 4, FLOOR);
      // The town in the window.
      p(6, 34, c.frame, 38, 22);
      p(8, 36, c.sky, 34, 18);
      disc(35, 41, 3, on ? "#fff3c0" : "#aeb6dc");
      for (let i = 0; i < 6; i++) {
        const tall = 5 + spot(i, 4) * 8;
        p(8 + i * 6, 54 - tall, c.town, 5, tall);
        for (let y = 55 - tall; y < 53; y += 3) if (spot(i, y) > 0.4) p(9 + i * 6 + (y % 2) * 2, y, c.win, 1, 1);
      }
      // The desk, a plant, books and the loudspeaker.
      p(0, FLOOR, c.edge, w, 2);
      p(0, FLOOR + 2, c.desk, w, 5);
      p(0, FLOOR + 7, c.low, w, 3);
      p(6, 56, c.pot, 8, 5);
      for (const [x, y] of [[4, 50], [8, 47], [12, 51], [9, 52]]) disc(x + 1, y + 1, 2.4, c.leaf);
      p(w - 18, 40, c.box, 15, 21);
      p(w - 17, 41, c.ring, 13, 1);
    },
    live(g, t) {
      const { w, p, disc } = g;
      const mid = Math.round(w / 2);
      // Rain on the glass.
      if (on) for (let i = 0; i < 9; i++) p(9 + spot(i, 7) * 32, 36 + mod(spot(i, 8) * 16 + t * 1.3, 16), "#7f9be8", 1, 2);
      p(24, 36, c.frame, 2, 18);
      // A lamp on the desk with its light.
      if (on) for (let j = 0; j < 14; j++) p(mid - 14 - j * 0.6, 47 + j, "rgba(255,220,140,.16)", 9 + j * 1.2);
      p(mid - 13, 43, c.lamp, 7, 2);
      p(mid - 15, 45, c.lamp, 11, 2);
      p(mid - 10, 47, on ? "#ffe9a0" : "#3a3550", 1, 13);
      p(mid - 13, 60, c.low, 7, 1);
      // The loudspeaker beats.
      const beat = on && mod(t, 8) < 2 ? 1 : 0;
      disc(w - 11, 54, 4 + beat, c.ring);
      disc(w - 11, 54, 2, c.box);
      disc(w - 11, 45, 2, c.ring);
      // The record turns.
      const x = mid + 29;
      p(x - 11, 58, on ? "#ff8a5c" : "#5a4252", 22, 3);
      for (let i = -9; i <= 9; i++) p(x + i, 56, on ? "#15171e" : "#0e1028", 1, 2);
      p(x - 2, 56, "#ff5e8c", 4, 2);
      if (on) for (const k of [0, 9]) p(x - 9 + mod(k + t, 18), 56, "#6a6f94", 2, 1);
      p(x + 9, on ? 53 : 51, "#dfe5f5", 1, on ? 5 : 7);
      if (on) p(x + 4, 54, "#dfe5f5", 5, 1);
      // Mimo nods with its headphones on.
      const nod = on && mod(t, 8) < 4 ? 1 : 0;
      const m = mid - 2;
      g.who("mimo", m, FLOOR + nod, on ? t : 3, on ? "stand" : "sleep");
      if (on) {
        const y = FLOOR - 12 + nod;
        p(m + 1, y - 1, "#ff6a5c", 12, 1);
        p(m, y, "#ff6a5c", 2, 2);
        p(m + 12, y, "#ff6a5c", 2, 2);
        p(m - 2, y + 2, "#ff6a5c", 3, 6);
        p(m + 13, y + 2, "#ff6a5c", 3, 6);
        for (let i = 0; i < 3; i++) {
          const q = mod(t * 0.35 + i * 8, 24);
          note(g, x - 4 + i * 5 + Math.sin(q / 3 + i) * 3, 51 - q, ["#ffd84f", "#7ff5e0", "#ff9ec0"][i]);
        }
      } else for (let i = 0; i < 2; i++) {
        const q = mod(t * 0.2 + 3 + i * 6, 12);
        g.art(["aaa", ".a.", "aaa"], m + 15 + i * 3 + q * 0.3, 48 - q, { a: "#8f9ad0" });
      }
    },
  };
}
export const SCENES: Scene[] = [room(true), room(false)];
