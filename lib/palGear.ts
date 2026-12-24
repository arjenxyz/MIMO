import type { PalTheme } from "./palTheme";
import { PAL_H, PAL_W } from "./pixelPal";

/**
 * The things around Mimo: its parachute, its rockets, the flag in its hand and the stars when it is
 * dizzy. They have a grid of their own, bigger than Mimo's; the letters are the colours of PAL_COLORS.
 */
export const GEAR_X = 9;
export const GEAR_Y = 25;
export const GEAR_W = PAL_W + GEAR_X * 2;
export const GEAR_H = GEAR_Y + PAL_H + 14;

export type Gear = {
  chute?: boolean;
  /** 1: the engine starts, only smoke; 2: full fire. */
  rocket?: 0 | 1 | 2;
  dizzy?: boolean;
  hand?: PalTheme["hand"];
  /** The thing in the hand is on Mimo's left, when there is no room on the right. */
  left?: boolean;
  silk?: PalTheme["silk"];
  tick: number;
};

const CANOPY = [8, 14, 18, 22, 24, 26, 26, 28, 28, 28];
/** The Turkish flag: 13 by 9 pixels, the crescent next to the pole. */
const FLAG = ["RRRRRRRRRRRRR", "RRRRRRRRRRRRR", "RRRWWWRRRRRRR", "RRWWRRRWRRRRR", "RRWWRRWWWRRRR", "RRWWRRRWRRRRR", "RRRWWWRRRRRRR", "RRRRRRRRRRRRR", "RRRRRRRRRRRRR"];
const ROCKET = [".RR.", "RRRR", "WWWW", "WLLW", "WLLW", "WWWW", "WWWW", "RRRR", "SSSS"];
const FLAMES = [
  ["PPPP", "PLLP", "PLLP", ".LL.", ".LL.", "..L."],
  ["PLLP", "PLLP", ".LL.", ".PP."],
  ["PPPP", "PLLP", "PLLP", ".LLP", ".LL.", ".PL.", "..P."],
];

export function gearFrame({ chute, rocket = 0, dizzy, hand, left, silk, tick }: Gear): string[] {
  const grid = Array.from({ length: GEAR_H }, () => Array<string>(GEAR_W).fill("."));
  const dot = (x: number, y: number, c: string) => {
    if (c !== "." && grid[y]?.[x] !== undefined) grid[y][x] = c;
  };
  const put = (rows: string[], x: number, y: number) => rows.forEach((row, j) => [...row].forEach((c, i) => dot(x + i, y + j, c)));
  const mid = GEAR_W / 2;

  if (chute) {
    const top = 4;
    const low = top + CANOPY.length;
    // The cords first, the cloth over them.
    for (const [from, to] of [[-13, -5], [-5, -3], [4, 2], [12, 4]])
      for (let j = 0; j <= 22; j++) dot(Math.round(mid + from + ((to - from) * j) / 22), low + j - 1, "T");
    CANOPY.forEach((wide, j) => {
      for (let i = 0; i < wide; i++) {
        const x = mid - wide / 2 + i;
        const panel = Math.floor((x - mid + 14) / 4);
        // The lower edge has a little arch under each panel.
        if (j === CANOPY.length - 1 && [1, 2].includes((x - mid + 14) % 4)) continue;
        dot(x, top + j, silk === "flag" ? "R" : panel % 2 ? "W" : silk === "candy" ? "R" : "P");
      }
    });
    if (silk === "flag") put(["..WWW....", ".WW...W..", ".WW..WWW.", ".WW...W..", "..WWW...."], mid - 5, top + 2);
  }

  if (rocket) {
    for (const x of [mid - 10, mid + 6]) {
      put(ROCKET, x, GEAR_Y + 10);
      if (rocket === 2) put(FLAMES[tick % 3], x, GEAR_Y + 19);
      // Smoke rolls away under the rockets.
      for (let i = 0; i < (rocket === 1 ? 7 : 4); i++) dot(x - 2 + ((i * 5 + tick * 3) % 8), GEAR_Y + (rocket === 1 ? 19 : 26) + ((i * 3 + tick) % 6), i % 2 ? "W" : "T");
    }
  }

  if (dizzy)
    for (let i = 0; i < 3; i++) {
      const a = tick * 0.55 + i * 2.1;
      const x = Math.round(mid + Math.cos(a) * 9);
      const y = Math.round(GEAR_Y + 7 + Math.sin(a) * 2.6);
      for (const [p, q] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) dot(x + p, y + q, "L");
    }

  if (hand) {
    const side = (x: number) => (left ? GEAR_W - 1 - x : x);
    const pole = mid + 7;
    if (hand === "flag") {
      for (let y = GEAR_Y + 1; y < GEAR_Y + PAL_H - 1; y++) dot(side(pole), y, "W");
      FLAG.forEach((row, j) =>
        [...row].forEach((c, i) => {
          const up = Math.round(Math.sin((i - tick * 1.4) / 2.4) * Math.min(1, i / 5) * 0.8);
          dot(side(pole + 1 + i), GEAR_Y + 2 + j + up, c);
        }),
      );
    } else {
      for (let y = GEAR_Y + 12; y < GEAR_Y + PAL_H - 1; y++) dot(side(pole), y, "G");
      dot(side(pole + 1), GEAR_Y + 15, "G");
      [".RPR.", "RRRPR", "RPRRR", ".RRR."].forEach((row, j) => [...row].forEach((c, i) => dot(side(pole - 2 + i), GEAR_Y + 8 + j, c)));
    }
  }
  return grid.map((r) => r.join(""));
}
