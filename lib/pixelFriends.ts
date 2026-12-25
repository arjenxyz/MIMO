import { PAL_COLORS, PAL_H, PAL_W, palFrame, type Pose } from "./pixelPal";

/** Mimo's friends from the pond, drawn like Mimo: one letter is one pixel. */
export type FriendName = "frog" | "duck" | "snail" | "badger";
export type PixelName = "mimo" | FriendName;

type Friend = {
  colors: Record<string, string>;
  rows: string[];
  /** The row with the open eyes and the same row with the eyes shut. */
  blink: Record<number, string>;
  /** The row that goes away when the friend breathes out. */
  soft: number;
};

const FRIENDS: Record<FriendName, Friend> = {
  frog: {
    colors: { g: "#86d275", d: "#4f9f57", y: "#e2f5b4", W: "#ffffff", K: "#15171e", P: "#ff8a70" },
    rows: [
      "..ggg....ggg..",
      ".gWWgg..ggWWg.",
      ".gWKgg..ggKWg.",
      ".gKKggggggKKg.",
      "gggggggggggggg",
      "gPPgKggggKgPPg",
      "gggggKKKKggggg",
      ".gggyyyyyyggg.",
      "dgggyyyyyygggd",
      "ddggyyyyyyggdd",
      "ddd.gg..gg.ddd",
    ],
    blink: { 1: ".ggggg..ggggg.", 2: ".ggggg..ggggg.", 3: ".gKKggggggKKg." },
    soft: 8,
  },
  duck: {
    colors: { y: "#ffd84f", l: "#ffe98c", o: "#f0ac2e", r: "#ff8a4c", W: "#ffffff", K: "#15171e", P: "#ffab7a" },
    rows: [
      ".....yyyy......",
      "....yllyyy.....",
      "....yWKyyy.....",
      "rrr.yKKyyy.....",
      ".rrryyyPPy.....",
      "....yyyyyy.....",
      ".....yyyyy...y.",
      "...yyyyyyyyyyy.",
      "..yyyyooooyyyy.",
      "..yyyyyoooooyy.",
      "..yyyyyyyyyyy..",
      "...oyyyyyyyo...",
      "....ooooooo....",
      ".....r...r.....",
      "....rr..rr.....",
    ],
    blink: { 2: "....yyyyyy.....", 3: "rrr.yKKyyy....." },
    soft: 10,
  },
  snail: {
    colors: { c: "#ff9b83", s: "#d9604b", b: "#ffe0bf", h: "#e2ae80", K: "#15171e", P: "#ff8a70" },
    rows: [
      ".K..K...cccc...",
      ".b..b..cccccc..",
      ".b..b.ccssssc..",
      ".bbbb.cscccsc..",
      "bbbbbbcscscsc..",
      "bbKbbbcscsscc..",
      "bPbbbbccscccc..",
      ".bbbbbbccccccb.",
      "..bbbbbbbbbbbbb",
      "...hhhhhhhhhhhh",
    ],
    blink: { 0: "........cccc...", 1: ".K..K..cccccc.." },
    soft: 4,
  },
  // JUSTO: a badger with a guard's cap, a star and a scarf.
  badger: {
    colors: { n: "#2f56d8", N: "#1c3795", Y: "#ffd23d", w: "#fbfaf4", k: "#3a4056", g: "#8d95ad", G: "#6d7690", W: "#ffffff", K: "#15171e", P: "#ff9d8a", r: "#e8503f", R: "#b93a2e" },
    rows: [
      "....nnnnnn....",
      ".gg.nnYYnn.gg.",
      ".gNNNNNNNNNNg.",
      ".wwkkkwwkkkww.",
      ".wkWKkwwkWKkw.",
      ".wkKKkwwkKKkw.",
      ".wwkkwwwwkkww.",
      ".PPwwwKKwwwPP.",
      "..wwKwwwwKww..",
      "...wwKKKKww...",
      "..rrrrrrrrrr..",
      ".gggRrYYrRggg.",
      ".ggggwYYwgggg.",
      "..gggwwwwggg..",
      "..kkk....kkk..",
    ],
    blink: { 4: ".wkkkkwwkkkkw.", 5: ".wkKKkwwkKKkw." },
    soft: 13,
  },
};

export type PixelLook = { act: Pose["act"]; tick: number; hat?: Pose["hat"] };

/** One picture of Mimo or a friend, and the colours of its letters. */
export function pixelFrame(who: PixelName, { act, tick, hat }: PixelLook): { rows: string[]; colors: Record<string, string> } {
  if (who === "mimo") return { rows: palFrame({ act, tick, hat }), colors: PAL_COLORS };
  const f = FRIENDS[who];
  // Each friend keeps its own time, so they don't blink together.
  const t = tick + { frog: 3, duck: 11, snail: 19, badger: 25 }[who];
  const shut = act === "sleep" || t % 30 === 9;
  let rows = f.rows.map((row, i) => (shut && f.blink[i]) || row);
  // Breathing: now and then the body sinks by one pixel. With a hop it goes up and down quickly.
  const down = act === "hop" ? t % 6 < 3 : t % 14 < 5;
  if (down) rows = [".".repeat(rows[0].length), ...rows.filter((_, i) => i !== f.soft)];
  return { rows, colors: f.colors };
}

/** The duck in the same frame as Mimo and with the same poses, so it can live where Mimo lives. It looks to the left. */
export const DUCK_COLORS = { ...FRIENDS.duck.colors, L: "#e9ff5e" };
export function duckFrame({ act, tick }: PixelLook): string[] {
  const grid = Array.from({ length: PAL_H }, () => Array<string>(PAL_W).fill("."));
  const air = act === "fly" || act === "held" || act === "glide";
  const step = tick % 4;
  const up = act === "walk" ? step % 2 : act === "hop" ? 1 : air ? 2 : 0;
  const put = (rows: string[], x: number, y: number) => rows.forEach((row, j) => [...row].forEach((c, i) => c !== "." && grid[y + j]?.[x + i] !== undefined && (grid[y + j][x + i] = c)));
  const X = 6;
  let rows = FRIENDS.duck.rows.slice(0, 13);
  const shut = act === "sleep" || (act !== "held" && act !== "dizzy" && tick % 28 === 9);
  if (shut) rows = rows.map((r, i) => FRIENDS.duck.blink[i] ?? r);
  if (act === "dizzy") rows[2] = "....yKyKyy.....";
  if (act === "sleep") {
    // It sits: no feet, and it breathes.
    put(rows, X, PAL_H - 13);
    if (Math.floor(tick / 7) % 2) grid[PAL_H - 13] = Array<string>(PAL_W).fill(".");
    const z = Math.floor(tick / 5) % 4;
    if (z > 0) put(["WWW", "..W", ".W.", "WWW"], 1 + (z % 2), 9 - z * 2);
    return grid.map((r) => r.join(""));
  }
  if (air || act === "hop") {
    // The wing leaves the body and beats.
    rows[8] = "..yyyyyyyyyyyy.";
    rows[9] = "..yyyyyyyyyyy..";
  }
  const y = PAL_H - 15 - up;
  put(rows, X, y);
  if (air || act === "hop") {
    const high = Math.floor(tick / (act === "fly" ? 1 : 2)) % 2 === 0;
    put(high ? ["...oo", ".oooo", "ooooo", "oooo."] : ["ooooo", ".oooo", "..ooo"], X + 7, high ? y + 4 : y + 9);
  }
  if (air) put(tick % 4 < 2 ? [".....r...r.....", "......r...r...."] : [".....r...r.....", "....r...r......"], X, y + 13);
  else if (act === "walk" && step === 1) put([".....r.........", "....rr...rr...."], X, PAL_H - 2);
  else if (act === "walk" && step === 3) put([".........r.....", ".....rr.rr....."], X, PAL_H - 2);
  else put([".....r...r.....", "....rr..rr....."], X, y + 13);
  return grid.map((r) => r.join(""));
}

export function pixelSize(who: PixelName): { w: number; h: number } {
  if (who === "mimo") return { w: PAL_W, h: PAL_H };
  const { rows } = FRIENDS[who];
  return { w: rows[0].length, h: rows.length };
}

/** The picture as strips of one colour, for a still SVG (small pictures that show many times). */
export function pixelStrips(rows: string[]): { x: number; y: number; w: number; c: string }[] {
  const out: { x: number; y: number; w: number; c: string }[] = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const c = row[x];
      let end = x + 1;
      while (row[end] === c) end++;
      if (c !== ".") out.push({ x, y, w: end - x, c });
      x = end;
    }
  });
  return out;
}
