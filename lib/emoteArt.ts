/**
 * The drawing table for the moving emoji: a 32 × 32 grid, one letter is one pixel ("." is empty).
 * Each figure is drawn on its own sheet, gets light from above and a dark line around it, and is laid on the picture.
 */
export const SIZE = 32;

export const INK: Record<string, string> = {
  K: "#1b1d3a", // lines, eyes
  W: "#ffffff",
  w: "#d9e2ff", // shade on white
  B: "#9aabff", b: "#c6d0ff", c: "#7086f2", // Mimo
  M: "#ff8f86", m: "#ffb9ae", n: "#e0605f", // Mimo, angry
  L: "#e9ff5e", l: "#b5cc30", // sprout
  G: "#86d275", g: "#b4eb9c", h: "#4f9f57", // frog
  E: "#e6f7bd", // frog’s belly
  Y: "#ffd84f", y: "#ffee9e", z: "#eba92c", // duck
  O: "#ff8a4c", o: "#db5f2a", // beak
  S: "#ffe0bf", s: "#fff1df", t: "#e2ae80", // snail
  C: "#ff9b83", d: "#d9604b", e: "#ffc3b2", // shell
  P: "#ff8a9a", // cheeks
  R: "#ee3348", r: "#ff7f8c", // hearts, red
  A: "#58b8ff", a: "#b9e4ff", // water
  F: "#ff7a1f", f: "#ffd23d", // fire
  N: "#23285a", // dark blue things
  H: "#8a5a3c", i: "#c98f5e", // brown
  V: "#9d6bff", v: "#37c871", // confetti, tick
  q: "#aab2c8", // grey
};

export class Sheet {
  cells: string[][] = Array.from({ length: SIZE }, () => Array<string>(SIZE).fill("."));
  at = (x: number, y: number) => this.cells[y]?.[x] ?? ".";
  px(x: number, y: number, c: string) {
    x = Math.round(x);
    y = Math.round(y);
    if (c !== "." && x >= 0 && y >= 0 && x < SIZE && y < SIZE) this.cells[y][x] = c === "_" ? "." : c;
    return this;
  }
  rect(x: number, y: number, w: number, h: number, c: string) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c);
    return this;
  }
  /** A box with round corners; `cut` is how many pixels each row loses, from the edge in. */
  round(x: number, y: number, w: number, h: number, c: string, cut: number[] = [3, 1, 1], low: number[] = cut) {
    for (let j = 0; j < h; j++) {
      const k = Math.max(cut[j] ?? 0, low[h - 1 - j] ?? 0);
      this.rect(x + k, y + j, w - 2 * k, 1, c);
    }
    return this;
  }
  disc(cx: number, cy: number, rx: number, ry: number, c: string) {
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (((x - cx) / (rx + 0.25)) ** 2 + ((y - cy) / (ry + 0.25)) ** 2 <= 1) this.px(x, y, c);
    return this;
  }
  /** Rows of letters. `_` rubs out. */
  art(rows: string[], x: number, y: number, flip = false) {
    rows.forEach((row, j) => [...row].forEach((c, i) => this.px(x + (flip ? row.length - 1 - i : i), y + j, c)));
    return this;
  }
  /** Light on the upper edge and shade on the lower edge of one colour. */
  light(base: string, up: string, down: string) {
    const old = this.cells.map((r) => [...r]);
    const empty = (x: number, y: number) => (old[y]?.[x] ?? ".") === ".";
    old.forEach((row, y) =>
      row.forEach((c, x) => {
        if (c !== base) return;
        if (empty(x, y - 1) || (empty(x, y - 2) && !empty(x - 1, y)) || (empty(x - 1, y) && y < 18)) this.cells[y][x] = up;
        else if (empty(x, y + 1) || empty(x + 1, y)) this.cells[y][x] = down;
      }),
    );
    return this;
  }
  /** Lays this sheet on another, moved, with a line around it. */
  onto(to: Sheet, dx = 0, dy = 0, line: string | null = "K") {
    if (line)
      for (let y = -1; y <= SIZE; y++)
        for (let x = -1; x <= SIZE; x++)
          if (this.at(x, y) === "." && [this.at(x - 1, y), this.at(x + 1, y), this.at(x, y - 1), this.at(x, y + 1)].some((c) => c !== ".")) to.px(x + dx, y + dy, line);
    this.cells.forEach((row, y) => row.forEach((c, x) => to.px(x + dx, y + dy, c)));
    return to;
  }
  rows = () => this.cells.map((r) => r.join(""));
}
export const sheet = () => new Sheet();

/* ---- Faces ---- */
const EYE: Record<string, string[]> = {
  open: ["WWK", "WKK", "KKK", "KKK"],
  shut: ["...", "...", "...", "KKKK"],
  happy: [".KK.", "K..K", "K..K"],
  heart: ["RR.RR", "RrRRR", "RRRRR", ".RRR.", "..R.."],
  tight: ["K..", ".KK", "..K", ".KK", "K.."],
  wide: [".WWW.", "WWWWW", "WWKKW", "WWKKW", ".WWW."],
  down: ["KKKK", "KWWK", ".KK."],
  spin: ["KKKK", "K..K", "K.KK", "K..."],
  side: ["WWWK", "WWKK", "WWKK"],
  half: ["KKKK", "WKKW", "WKKW"],
  star: ["..f..", ".fff.", "fffff", ".f.f."],
};
const MOUTH: Record<string, string[]> = {
  smile: ["K....K", ".KKKK."],
  small: ["K..K", ".KK."],
  grin: ["KKKKKKKK", "KWWWWWWK", ".KRRRRK.", "..KKKK.."],
  laugh: ["KKKKKKKK", "KRRRRRRK", "KRRrrRRK", ".KKKKKK."],
  o: [".KK.", "KRRK", "KRRK", ".KK."],
  huge: [".KKKK.", "KRRRRK", "KRRRRK", "KRrrRK", ".KKKK."],
  sad: [".KKKK.", "K....K"],
  wave: [".K..K.", "K.KK.K"],
  flat: ["KKKK"],
  cat: ["K..K..K", ".KK.KK."],
  teeth: ["KKKKKKKK", "KWKWKWWK", "KWKWKWWK", "KKKKKKKK"],
  wail: [".KKKKKK.", "KRRRRRRK", "KRRrrRRK", "KRrrrrRK", "KKKKKKKK"],
  kiss: ["K.", ".K", "K.", ".K"],
};
export type Look = { eyes?: keyof typeof EYE | string; mouth?: string; blush?: boolean; brow?: "mad" | "sad"; gaze?: number };
/** Eyes, cheeks and a mouth around the middle line `cx`; `gap` is from the middle to each eye’s middle. */
function face(s: Sheet, cx: number, y: number, gap: number, look: Look, mouthDy = 6) {
  const { eyes = "open", mouth = "smile", blush = true, brow, gaze = 0 } = look;
  const eye = EYE[eyes] ?? EYE.open;
  const w = Math.max(...eye.map((r) => r.length));
  const mirror = eyes === "tight";
  s.art(eye, Math.round(cx - gap - w / 2) + gaze, y);
  s.art(eye, Math.round(cx + gap - w / 2) + gaze, y, mirror);
  if (blush) s.rect(cx - gap - 4, y + 5, 3, 2, "P").rect(cx + gap + 1, y + 5, 3, 2, "P");
  if (brow === "mad") s.art(["KK..", ".KKK", "...K"], cx - gap - 2, y - 2).art(["KK..", ".KKK", "...K"], cx + gap - 2, y - 2, true);
  if (brow === "sad") s.art(["..KK", "KK.."], cx - gap - 2, y - 3).art(["..KK", "KK.."], cx + gap - 2, y - 3, true);
  const m = MOUTH[mouth];
  if (m) s.art(m, Math.round(cx - m[0].length / 2) + gaze, y + mouthDy);
}

/* ---- The four friends, from the front, with big heads ---- */
export type Body = Look & { x?: number; y?: number; /** Pixels the body is pressed down. */ press?: number; leaf?: number; skin?: "mad"; feet?: number; top?: boolean };

export function mimo(to: Sheet, o: Body = {}) {
  const { x = 0, y = 0, press = 0, leaf = 0, skin, feet = 0, top = true } = o;
  const s = sheet();
  const [B, up, dn] = skin === "mad" ? ["M", "m", "n"] : ["B", "b", "c"];
  s.round(5, 10 + press, 22, 16 - press, B, [4, 2, 1, 1], [0]);
  s.rect(5, 26, 6, 3 - (feet === 1 ? 1 : 0), B).rect(13, 26, 6, 3 - (feet === 2 ? 1 : 0), B).rect(21, 26, 6, 3 - (feet === 1 ? 1 : 0), B);
  s.light(B, up, dn);
  s.onto(to, x, y);
  if (top) {
    const p = sheet();
    p.art(leaf % 2 ? ["LL......LL.", "LLLL..LLLL.", ".LLLLLLLL..", "...LllL....", "....ll.....", "....ll....."] : ["..........", "LLL....LLL.", "LLLLLLLLLL.", ".LLLllLLL..", "....ll.....", "....ll....."], 11, 4 + press);
    p.onto(to, x, y);
  }
  const f = sheet();
  face(f, 16, 15 + press, 5, o);
  f.onto(to, x, y, null);
  return to;
}

export function frog(to: Sheet, o: Body = {}) {
  const { x = 0, y = 0, press = 0 } = o;
  const s = sheet();
  s.round(3, 13 + press, 26, 14 - press, "G", [4, 2, 1, 1], [3, 1]);
  s.disc(9, 11 + press, 4, 4, "G").disc(22, 11 + press, 4, 4, "G");
  s.light("G", "g", "h");
  s.round(9, 23, 14, 4, "E", [2, 1], [1]);
  s.rect(4, 26, 7, 2, "h").rect(21, 26, 7, 2, "h");
  s.onto(to, x, y);
  const f = sheet();
  const { eyes = "open" } = o;
  if (["open", "side", "half"].includes(eyes)) {
    f.disc(9, 11 + press, 3, 3, "W").disc(22, 11 + press, 3, 3, "W");
    const g = o.gaze ?? 0;
    f.rect(8 + g, 10 + press, 3, 4, "K").rect(21 + g, 10 + press, 3, 4, "K").px(8 + g, 10 + press, "W").px(21 + g, 10 + press, "W");
    if (eyes === "half") f.rect(6, 7 + press, 7, 3, "G").rect(19, 7 + press, 7, 3, "G").rect(6, 10 + press, 7, 1, "K").rect(19, 10 + press, 7, 1, "K");
  }
  const flat = { ...o, eyes: ["open", "side", "half"].includes(eyes) ? "none" : eyes };
  if (flat.eyes !== "none") {
    const e = EYE[eyes];
    const w = Math.max(...e.map((r) => r.length));
    f.art(e, Math.round(9.5 - w / 2), 9 + press).art(e, Math.round(22.5 - w / 2), 9 + press, eyes === "tight");
  }
  if (o.blush !== false) f.rect(5, 18 + press, 3, 2, "P").rect(24, 18 + press, 3, 2, "P");
  const m = MOUTH[o.mouth ?? "wide"] ?? ["K........K", ".KKKKKKKK."];
  f.art(m, Math.round(16 - m[0].length / 2), 18 + press);
  if (o.brow === "sad") f.art(["..KK", "KK.."], 7, 5 + press).art(["..KK", "KK.."], 21, 5 + press, true);
  f.onto(to, x, y, null);
  return to;
}

export function duck(to: Sheet, o: Body & { beak?: "shut" | "open" } = {}) {
  const { x = 0, y = 0, press = 0, feet = 0 } = o;
  const s = sheet();
  s.rect(10, 27, 4, feet === 1 ? 1 : 2, "O").rect(18, 27, 4, feet === 2 ? 1 : 2, "O").onto(to, x, y);
  const b = sheet();
  b.round(5, 8 + press, 22, 19 - press, "Y", [6, 4, 2, 1, 1], [4, 2, 1]);
  b.art(["..Y..Y", "Y.YY.Y", ".YYYY."], 13, 5 + press);
  b.light("Y", "y", "z");
  b.onto(to, x, y);
  const f = sheet();
  face(f, 16, 12 + press, 5, { ...o, mouth: "none" });
  f.onto(to, x, y, null);
  const k = sheet();
  if (o.beak === "open") k.art([".OOOOOO.", "OOOOOOOO", "ORRRRRRO", ".oooooo."], 12, 17 + press);
  else k.art(["..OOOO..", "OOOOOOOO", ".oooooo."], 12, 17 + press);
  k.onto(to, x, y);
  return to;
}

export function snail(to: Sheet, o: Body & { hide?: number; stalk?: number } = {}) {
  const { x = 0, y = 0, hide = 0, stalk = 0 } = o;
  // The foot, then the head with its two eyes, then the shell with its swirl.
  const f = sheet();
  if (hide < 6) f.round(4 + hide, 24, 25 - hide, 4, "S", [2, 1], [0]).light("S", "s", "t").onto(to, x, y);
  if (hide < 6) {
    const h = sheet();
    h.rect(4, 9 + stalk, 2, 8, "S").rect(11, 9 - stalk + 1, 2, 8, "S");
    h.round(2, 15, 14, 11, "S", [3, 1, 1], [1]).light("S", "s", "t");
    h.onto(to, x + hide, y);
    const e = sheet();
    e.disc(4, 8 + stalk, 2, 2, "W").disc(12, 9 - stalk, 2, 2, "W");
    e.onto(to, x + hide, y);
    const k = sheet();
    if (o.eyes === "shut") k.rect(3, 8 + stalk, 3, 1, "K").rect(11, 9 - stalk, 3, 1, "K");
    else k.rect(3, 8 + stalk, 2, 2, "K").rect(11, 9 - stalk, 2, 2, "K");
    k.rect(3, 20, 2, 2, "P").rect(12, 20, 2, 2, "P");
    k.art(MOUTH[o.mouth ?? "small"], Math.round(9 - MOUTH[o.mouth ?? "small"][0].length / 2), 20);
    k.onto(to, x + hide, y, null);
  }
  const c = sheet();
  c.disc(21, 17, 8, 8, "C").light("C", "e", "d");
  c.art(["..ddddd..", ".d.....d.", "d..ddd..d", "d.d...d.d", "d.d.d.d.d", "d.d.ddd.d", "d..d....d", ".d..dddd.", "..dd....."], 17, 13);
  c.onto(to, x, y);
  return to;
}

/* ---- Things ---- */
export const THING: Record<string, string[]> = {
  heart: [".RR.RR.", "RrRRRRR", "RRRRRRR", ".RRRRR.", "..RRR..", "...R..."],
  heartS: ["RR.RR", "RrRRR", ".RRR.", "..R.."],
  heartXS: ["R.R", "RRR", ".R."],
  z: ["NNNNN", "...N.", "..N..", ".N...", "NNNNN"],
  zS: ["NNNN", "..N.", ".N..", "NNNN"],
  note: ["..KK", "..K.", "..K.", "KKK.", "KKK."],
  notes: [".KKKK", ".K..K", ".K..K", "KK.KK", "KK.KK"],
  ask: [".LLL.", "LL.LL", "...LL", "..LL.", "..LL.", ".....", "..LL."],
  bang: ["RR", "RR", "RR", "RR", "..", "RR"],
  tick: ["......vv", ".....vvv", "vv..vvv.", "vvvvvv..", ".vvvv...", "..vv...."],
  cross: ["RR...RR", "RRR.RRR", ".RRRRR.", "..RRR..", ".RRRRR.", "RRR.RRR", "RR...RR"],
  star: ["..f..", ".fff.", "fffff", ".fff.", ".f.f."],
  spark: ["..f..", "..f..", "ffWff", "..f..", "..f.."],
  steam: [".WWW.", "WWWWW", "WWWWw", ".www."],
  drop: [".a.", ".A.", "aAA", "AAA", ".A."],
  puff: [".ww..", "wwww.", "wwwww", "qwwwq", ".qqq."],
  sweat: [".a.", ".A.", "aAA", "AAA"],
  glasses: ["NNNNNNNNNNNNNNNNNN", "NNNNNNNN..NNNNNNNN", "NNaaNNNN..NNaaNNNN", ".NNaNNN....NNaNNN.", "..NNNN......NNNN.."],
  party: ["....f....", "...RRR...", "...RWR...", "..WRRRR..", "..RRRWR..", ".RRWRRRR.", ".WRRRRRW."],
  cup: ["WWWWWWWW..", "HHHHHHHHWW", "WWWWWWWW.W", "WWRWRWWW.W", "WWRRRWWWWW", "wWWRWWWw..", ".wwwwww..."],
  fly: ["aa.aa", "aaNaa", ".NNN.", "..N.."],
  bread: [".iiiiii.", "iSSSSSSi", "iSSSSSSi", "iSSSSSSi", "iSSSSSSi", ".iiiiii."],
  crumb: ["i"],
ball: ["..LLLL..", ".LLWWLL.", "LLWLLLLL", "WWLLLLWW", "LLLLLLLL", "LLLLWLLL", ".LLWWLl.", "..llll.."],
  leaf: [".LL.", "LLLl", "LLll", ".l.."],
  A: [".AA.", "A..A", "AAAA", "A..A", "A..A"],
  B: ["RRR.", "R..R", "RRR.", "R..R", "RRR."],
  C: [".vvv", "v...", "v...", "v...", ".vvv"],
};
export function thing(to: Sheet, name: string, x: number, y: number, line: string | null = "K") {
  // Things may hang over the edge: they are drawn in the middle and moved.
  sheet().art(THING[name], 8, 8).onto(to, Math.round(x) - 8, Math.round(y) - 8, line);
  return to;
}
/** A round little hand in the colour of its owner. */
export function hand(to: Sheet, x: number, y: number, who: "B" | "G" | "Y" | "M" = "B", w = 5, h = 5) {
  const [u, d] = { B: ["b", "c"], G: ["g", "h"], Y: ["y", "z"], M: ["m", "n"] }[who];
  sheet().round(8, 8, w, h, who, [1], [1]).light(who, u, d).onto(to, Math.round(x) - 8, Math.round(y) - 8);
  return to;
}
