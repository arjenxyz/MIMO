/**
 * Mimo, the little pixel helper on the home page: a body in the shape of an "m" with a sprout
 * on its head. Every picture is a small grid of letters; one letter is one pixel.
 */

export const PAL_W = 26;
export const PAL_H = 21;

export const PAL_COLORS: Record<string, string> = {
  B: "#9aabff", // body
  T: "#bcc8ff", // light on top of the body
  S: "#7086f2", // legs and shade
  K: "#15171e", // eyes, mouth
  W: "#ffffff",
  P: "#ff8a70", // cheeks
  L: "#e9ff5e", // sprout
  G: "#a5bc2a", // stem
  C: "#ff8a70", // watering can
  D: "#c04c3c", // its shade
  A: "#d6e6ff", // water
};

export type Pose = {
  /** walk: legs move; stand; water: holds the can; hop: eyes happy; fly: the sprout turns; sleep. */
  act: "stand" | "walk" | "water" | "hop" | "fly" | "sleep";
  /** Counts up; the picture repeats. */
  tick: number;
};

const SPROUT = [
  ["LLL..LLL", ".LLLLLL.", "...GG...", "...GG..."],
  [".LL...LLL", ".LLLLLLL.", "...GG....", "...GG...."],
];
/** The sprout as a propeller, seen from the side while it turns. */
const PROPELLER = [
  ["LLLLLLLLLLLL", ".....GG.....", ".....GG....."],
  ["...LLLLLL...", ".....GG.....", ".....GG....."],
  [".....LL.....", ".....GG.....", ".....GG....."],
  ["...LLLLLL...", ".....GG.....", ".....GG....."],
];
const TOP = [".TTTTTTTTTT.", "TTBBBBBBBBTT", "TBBBBBBBBBBB"];
const EYES = {
  open: ["BBWKBBBBWKBB", "BBKKBBBBKKBB"],
  shut: ["BBBBBBBBBBBB", "BBKKBBBBKKBB"],
  happy: ["BBKBBBBBBKBB", "BKBKBBBBKBKB"],
};
const LOW = ["BPPBBKKBBPPB", "BBBBBBBBBBBB", "SBBBBBBBBBBS"];
/** Three legs, like the letter m. While walking, the middle one and the outer ones take turns. */
const LEGS = {
  stand: ["SSS..SS..SSS", "SS...SS...SS"],
  outer: ["SSS..SS..SSS", ".....SS....."],
  inner: ["SSS..SS..SSS", "SS........SS"],
};
const CAN = ["..DD....", ".D..D..C", "CCCCC.CC", "CCCCCCC.", "DCCCCC..", ".DDDD..."];
const Z = ["WWW", "..W", ".W.", "WWW"];

export function palFrame({ act, tick }: Pose): string[] {
  const grid = Array.from({ length: PAL_H }, () => Array<string>(PAL_W).fill("."));
  const put = (rows: string[], x: number, y: number) =>
    rows.forEach((row, j) =>
      [...row].forEach((c, i) => {
        if (c !== "." && grid[y + j]?.[x + i] !== undefined) grid[y + j][x + i] = c;
      }),
    );
  const X = 7;

  if (act === "sleep") {
    // Lying low: no legs, eyes shut, the sprout hangs a little with each breath.
    const breath = Math.floor(tick / 7) % 2;
    put(SPROUT[breath], X + 2, 7 + breath);
    put(TOP, X, 11 + breath);
    put(EYES.shut, X, 13 + breath);
    put(["BPPBBBBBBPPB", "BBBBBBBBBBBB", "BBBBBBBBBBBB"], X, 15 + breath);
    put(["BBBBBBBBBBBB", "SBBBBBBBBBBS", "SSSSSSSSSSSS"], X, 18);
    const z = Math.floor(tick / 5) % 4;
    if (z > 0) put(Z, 20 + (z % 2), 8 - z * 2);
    return grid.map((r) => r.join(""));
  }

  if (act === "fly") {
    const y = 6;
    put(PROPELLER[tick % 4], X, y);
    put(TOP, X, y + 3);
    put(tick % 26 === 7 ? EYES.shut : EYES.open, X, y + 6);
    put(LOW, X, y + 8);
    // The legs hang down and swing.
    put(tick % 4 < 2 ? ["SSS..SS..SSS", ".SS..SS..SS."] : ["SSS..SS..SSS", "SS...SS...SS"], X, y + 11);
    return grid.map((r) => r.join(""));
  }

  const step = tick % 4;
  const up = act === "walk" ? step % 2 : act === "hop" ? 1 : 0;
  const y = 7 - up;
  const leaf = act === "walk" || act === "hop" ? tick % 2 : tick % 24 === 11 || tick % 24 === 13 ? 1 : 0;
  put(SPROUT[leaf], X + 2, y);
  put(TOP, X, y + 4);
  const blink = tick % 26 === 7 || tick % 26 === 25;
  put(act === "hop" ? EYES.happy : blink ? EYES.shut : EYES.open, X, y + 7);
  put(LOW, X, y + 9);
  put(act === "walk" ? (step === 1 ? LEGS.outer : step === 3 ? LEGS.inner : LEGS.stand) : LEGS.stand, X, y + 12);
  // The body comes up by a pixel, the feet that carry it stay on the ground.
  if (act === "walk" && step === 1) put(["SS"], X + 5, y + 14);
  if (act === "walk" && step === 3) put(["SS........SS"], X, y + 14);
  if (act === "water") {
    put(CAN, 18, 12);
    const d = tick % 3;
    for (const [dx, off] of [
      [25, 0],
      [24, 1],
    ]) {
      const dy = (d + off) % 3;
      put(["A"], dx, 16 + dy * 2);
    }
  }
  return grid.map((r) => r.join(""));
}
