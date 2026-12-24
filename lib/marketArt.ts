/**
 * The drawings of the Market: frames that stand around a face, and colours for the card of a member.
 * Everything is our own: one letter or one step is one pixel. Banners are in marketScenes.ts.
 */

/** A frame is 52 pixels wide; the face fills the round middle of 40. Pictures the developer adds have the same shape. */
export const FRAME = 52;
export const FRAME_SCALE = FRAME / 40;
const MID = (FRAME - 1) / 2;
type Pixels = (string | null)[][];

function blank(): Pixels {
  return Array.from({ length: FRAME }, () => Array<string | null>(FRAME).fill(null));
}
const dot = (m: Pixels, x: number, y: number, c: string, wide = 1, tall = 1) => {
  for (let j = 0; j < tall; j++) for (let i = 0; i < wide; i++) {
    const [a, b] = [Math.round(x) + i, Math.round(y) + j];
    if (m[b] && a >= 0 && a < FRAME) m[b][a] = c;
  }
};
/** A ring around the face. The colour may change with the way round (0 is the top, 1 is all the way) and the distance. */
function ring(m: Pixels, from: number, to: number, colour: (turn: number, r: number) => string | null) {
  for (let y = 0; y < FRAME; y++) for (let x = 0; x < FRAME; x++) {
    const r = Math.hypot(x - MID, y - MID);
    if (r < from || r >= to) continue;
    const c = colour((Math.atan2(x - MID, MID - y) / (Math.PI * 2) + 1) % 1, r);
    if (c) m[y][x] = c;
  }
}
const at = (turn: number, r: number): [number, number] => [MID + Math.sin(turn * Math.PI * 2) * r, MID - Math.cos(turn * Math.PI * 2) * r];
const art = (m: Pixels, rows: string[], x: number, y: number, colours: Record<string, string>) => rows.forEach((row, j) => [...row].forEach((l, i) => l !== "." && dot(m, x + i, y + j, colours[l])));
/** Two tones, light on the upper left, so the ring looks round. */
const tones = (light: string, base: string, dark: string) => (turn: number, r: number) => (r > 22 ? dark : turn > 0.55 && turn < 0.95 ? light : base);

const FRAMES: Record<string, () => Pixels> = {
  "frame-flowers"() {
    const m = blank();
    ring(m, 19.2, 22.4, (t) => (Math.floor(t * 40) % 2 ? "#57a03f" : "#86c95a"));
    for (let i = 0; i < 20; i++) {
      const [x, y] = at(i / 20 + 0.025, 23.2);
      dot(m, x - 0.5, y - 0.5, "#6fb84c", 2, 2);
    }
    const colours = ["#ff9ec0", "#ffffff", "#ffb35c", "#b9a4ff", "#ff7f8e"];
    for (let i = 0; i < 10; i++) {
      const [x, y] = at(i / 10, 22);
      const c = colours[i % 5];
      dot(m, x - 1, y - 2, c, 3, 5);
      dot(m, x - 2, y - 1, c, 5, 3);
      dot(m, x, y, "#ffd84f");
      dot(m, x - 1, y, "#f0ac2e");
    }
    return m;
  },
  "frame-frog"() {
    const m = blank();
    ring(m, 19.2, 23.4, tones("#a5e68c", "#86d275", "#4f9f57"));
    const eye = ["..ddddd..", ".dgggggd.", "dggWWWggd", "dgWWKKWgd", "dgWWKKWgd", "dggWWWggd", ".dgggggd."];
    art(m, eye, 7, 1, { d: "#4f9f57", g: "#86d275", W: "#ffffff", K: "#15171e" });
    art(m, eye, 36, 1, { d: "#4f9f57", g: "#86d275", W: "#ffffff", K: "#15171e" });
    // Two hands hold the picture.
    for (const x of [9, 35]) art(m, [".gg.gg..", "gggggggg", "dggdggdg"], x, 42, { g: "#86d275", d: "#4f9f57" });
    return m;
  },
  "frame-cat"() {
    const m = blank();
    ring(m, 19.2, 23.4, (t, r) => (r > 22.4 ? "#c96f2c" : Math.floor(t * 24) % 3 === 0 ? "#d9843a" : "#f7a34f"));
    const ear = ["o...........", "ooo.........", "oaoo........", "oaaaoo......", "oappaaoo....", "oapppaaaoo..", "oappppaaaaoo", "oaappppaaaao", ".oaapppaaaao"];
    const c = { o: "#c96f2c", a: "#f7a34f", p: "#ffb7b0" };
    art(m, ear, 6, 1, c);
    art(m, ear.map((r) => [...r].reverse().join("")), 34, 1, c);
    // The tail comes round the side.
    for (let i = 0; i < 15; i++) {
      const [x, y] = at(0.34 + i * 0.012, 23.4 + Math.sin(i / 4.7) * 1.6);
      dot(m, x - 1, y - 1, i < 4 ? "#fff1dc" : i % 5 === 0 ? "#d9843a" : "#f7a34f", 3, 3);
    }
    return m;
  },
  "frame-snow"() {
    const m = blank();
    ring(m, 19.2, 23, (t, r) => (r > 22 ? "#5a8fd8" : Math.floor(t * 30) % 2 ? "#9fd0ff" : "#c9e6ff"));
    // Snow lies on the upper half and hangs down a little.
    for (let i = 0; i < 46; i++) {
      const turn = 0.77 + (i / 46) * 0.46;
      const [x, y] = at(turn % 1, 23);
      const deep = 3 + ((i * 7) % 5 === 0 ? 2 : 0) + (i % 9 === 4 ? 1 : 0);
      dot(m, x - 1, y - 2, "#ffffff", 3, deep);
    }
    const flake = ["..W..", "W.W.W", ".WWW.", "W.W.W", "..W.."];
    art(m, flake, 1, 34, { W: "#ffffff" });
    art(m, flake, 45, 37, { W: "#e4f3ff" });
    for (const [x, y] of [[8, 45], [40, 47], [48, 29], [2, 26]]) dot(m, x, y, "#ffffff", 2, 2);
    return m;
  },
  "frame-flame"() {
    const m = blank();
    for (let y = 0; y < FRAME; y++) for (let x = 0; x < FRAME; x++) {
      const [dx, dy] = [x - MID, y - MID];
      const r = Math.hypot(dx, dy);
      if (r < 19.2) continue;
      const turn = Math.atan2(dx, -dy);
      // Long tongues at the top, short ones at the bottom.
      const long = 2.4 + (1 + Math.cos(turn)) * 0.8 + Math.max(0, Math.sin(turn * 11 + 1)) * (1 + Math.cos(turn)) * 1.5;
      const deep = (r - 20) / long;
      if (deep < 1) m[y][x] = deep < 0.25 ? "#fff0a0" : deep < 0.5 ? "#ffd03c" : deep < 0.76 ? "#ff8a2c" : "#e8452c";
    }
    for (const [x, y] of [[4, 8], [46, 6], [1, 20], [49, 18]]) dot(m, x, y, "#ff8a2c", 2, 2);
    return m;
  },
  "frame-crown"() {
    const m = blank();
    ring(m, 19.2, 23.6, (t, r) => (r > 22.6 ? "#b9781c" : r < 21 ? "#ffe98c" : t > 0.55 && t < 0.9 ? "#ffe05c" : "#f5bd34"));
    for (let i = 1; i < 8; i++) {
      const [x, y] = at(i / 8, 21.8);
      const c = i % 2 ? "#ff5e7c" : "#58b8ff";
      dot(m, x - 1, y - 1, "#b9781c", 4, 4);
      dot(m, x, y, c, 2, 2);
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
    return m;
  },
};
export const FRAME_IDS = Object.keys(FRAMES);
export const drawFrame = (id: string): Pixels | null => FRAMES[id]?.() ?? null;

/** Every frame is painted once per page. Four screen pixels for one of the drawing, so it stays sharp on a big card. */
const painted: Record<string, string> = {};
export function frameUrl(id: string): string | null {
  if (painted[id]) return painted[id];
  if (typeof document === "undefined") return null;
  const map = drawFrame(id);
  const el = document.createElement("canvas");
  const k = 4;
  el.width = el.height = FRAME * k;
  const c = el.getContext("2d");
  if (!map || !c) return null;
  map.forEach((row, y) => row.forEach((colour, x) => {
    if (!colour) return;
    c.fillStyle = colour;
    c.fillRect(x * k, y * k, k, k);
  }));
  return (painted[id] = el.toDataURL());
}

type CardColours = { paper: string; soft: string; ink: string; mute: string; line: string };
const LIGHT: CardColours = { paper: "255 255 255", soft: "255 255 255", ink: "21 23 30", mute: "70 74 92", line: "214 218 230" };
const DARK: CardColours = { paper: "16 20 44", soft: "30 36 72", ink: "240 243 255", mute: "186 196 230", line: "60 70 118" };
const CARDS: Record<string, { dark: boolean; colours: Partial<CardColours>; back: string }> = {
  "card-mint": { dark: false, colours: { paper: "214 245 228", line: "176 222 198", mute: "52 84 70" }, back: "linear-gradient(180deg,#d6f5e4,#a9e4c8)" },
  "card-peach": { dark: false, colours: { paper: "255 230 214", line: "246 200 178", mute: "104 66 50" }, back: "linear-gradient(180deg,#ffe6d6,#ffbfae)" },
  "card-grape": { dark: false, colours: { paper: "234 224 255", line: "210 192 246", mute: "78 62 116" }, back: "linear-gradient(180deg,#eae0ff,#c9b2ff)" },
  "card-sea": { dark: true, colours: { paper: "12 62 110", soft: "10 48 90", line: "44 104 158", mute: "184 220 246" }, back: "radial-gradient(circle at 16% 78%,rgb(255 255 255/.16) 0 5px,transparent 6px),radial-gradient(circle at 84% 60%,rgb(255 255 255/.14) 0 8px,transparent 9px),radial-gradient(circle at 74% 92%,rgb(255 255 255/.12) 0 4px,transparent 5px),linear-gradient(180deg,#0c3e6e,#06203f)" },
  "card-night": { dark: true, colours: {}, back: "radial-gradient(circle at 12% 62%,#fff 0 1px,transparent 1.6px),radial-gradient(circle at 88% 54%,#f4ffa8 0 1.4px,transparent 2px),radial-gradient(circle at 62% 96%,#fff 0 1px,transparent 1.6px),radial-gradient(circle at 34% 97%,#aebdf5 0 1.4px,transparent 2px),radial-gradient(circle at 94% 84%,#fff 0 1px,transparent 1.6px),linear-gradient(180deg,#10142c,#2a2160)" },
};
export const CARD_IDS = Object.keys(CARDS);

/** The colours of a card. They stand on the card itself, so everything on it takes them. */
export function cardStyle(id: string, picture: string | null, dark: boolean): Record<string, string> | null {
  const own = CARDS[id];
  if (!own && !picture) return null;
  const c = { ...((own ? own.dark : dark) ? DARK : LIGHT), ...own?.colours };
  return {
    ...Object.fromEntries(Object.entries(c).map(([k, v]) => [`--${k}`, v])),
    // Buttons on it are blue with white letters on every theme.
    "--co": "52 78 222", "--coink": "40 62 190", "--onco": "255 255 255",
    color: `rgb(${c.ink})`,
    backgroundColor: `rgb(${c.paper})`,
    backgroundImage: picture ? `linear-gradient(rgb(${c.paper} / .55), rgb(${c.paper} / .8)), url("${picture}")` : own.back,
    backgroundSize: "cover",
    backgroundPosition: "center",
  };
}
