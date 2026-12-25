/**
 * The colours for the card of a member.
 * Everything is our own: one letter or one step is one pixel. Frames are in marketFrames.ts, banners in marketScenes.ts.
 */

import { PAINTED } from "./painted";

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

/** Cards that move: the four colours of their sky, from the top to the ground. The drawings are in marketCards.ts. */
export const MOVING_CARDS: Record<string, { dark: boolean; sky: [string, string, string, string] }> = {
  "card-pond": { dark: false, sky: ["#d2f2ee", "#bdebe6", "#a6e2dc", "#93d9cf"] },
  "card-reef": { dark: true, sky: ["#0b3a68", "#0f4a80", "#125a96", "#176cac"] },
  "card-space": { dark: true, sky: ["#12133a", "#181a4c", "#22235f", "#2e2c74"] },
  "card-party": { dark: true, sky: ["#2a1650", "#351b64", "#43227a", "#542a92"] },
  "card-snow": { dark: false, sky: ["#dcecfd", "#cfe4fb", "#c2dbf8", "#d6e6fa"] },
  "card-camp": { dark: true, sky: ["#0e1a3c", "#13244c", "#1a305e", "#234070"] },
  "card-garden": { dark: false, sky: ["#dcf3ff", "#cdedff", "#bfe7fb", "#d6f2d0"] },
  "card-cats": { dark: false, sky: ["#ffeede", "#ffe6d0", "#ffdfc4", "#ffd8b8"] },
  "card-race": { dark: false, sky: ["#d8ecff", "#c8e3ff", "#b8daff", "#a8d2fb"] },
  "card-rain": { dark: true, sky: ["#1f2d58", "#26376a", "#30457e", "#3c5490"] },
  "card-ghosts": { dark: true, sky: ["#1e1240", "#291853", "#372068", "#4a2c80"] },
  "card-dino": { dark: false, sky: ["#ffefd2", "#ffe6be", "#ffdcac", "#ffd09a"] },
  "card-train": { dark: true, sky: ["#101a50", "#162264", "#1e2d78", "#28398c"] },
  "card-balloons": { dark: false, sky: ["#d4e9ff", "#c0dfff", "#aed5ff", "#a2d0fb"] },
  "card-beach": { dark: false, sky: ["#ffe9da", "#ffe0cd", "#ffd6c0", "#ffccb4"] },
  "card-bakery": { dark: false, sky: ["#ffe4ee", "#ffdbe8", "#ffd3e2", "#ffcadc"] },
  "card-coins": { dark: true, sky: ["#1f1a52", "#272064", "#312878", "#3d328c"] },
  "card-dragon": { dark: true, sky: ["#241635", "#2c1b40", "#36214c", "#42295a"] },
  "card-robots": { dark: true, sky: ["#14233f", "#1a2c4e", "#22385f", "#2b4672"] },
  "card-roofs": { dark: true, sky: ["#33174a", "#4a1f5c", "#6e2c68", "#9a4070"] },
  // The cards of the full sets (marketSets.ts): their banner ends in the first colour.
  "card-set-ocean": { dark: true, sky: ["#0f4d80", "#0e4674", "#0c3d68", "#0a345a"] },
  "card-set-sakura": { dark: false, sky: ["#ffe6ee", "#ffdfe8", "#ffd6e2", "#ffcddb"] },
  "card-set-forest": { dark: true, sky: ["#12384a", "#143f50", "#174858", "#1b5260"] },
  "card-set-ice": { dark: true, sky: ["#1c4a8c", "#1f5398", "#2560a8", "#2f70b8"] },
  "card-set-city": { dark: true, sky: ["#1c0f40", "#25124e", "#32165e", "#451c72"] },
  "card-set-castle": { dark: true, sky: ["#3b3258", "#403660", "#453b68", "#4a4070"] },
  "card-set-galaxy": { dark: true, sky: ["#171246", "#1d1656", "#261c68", "#33247c"] },
  "card-set-candy": { dark: false, sky: ["#ffe4ee", "#ffdce9", "#ffd4e4", "#ffccdf"] },
};
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a: number[], b: number[], part: number) => a.map((v, i) => Math.round(v + (b[i] - v) * part)).join(" ");
/** Cards on which something moves: pixels, and the paintings of painted.ts. */
const PAINTED_CARDS = Object.entries(PAINTED).filter(([id]) => id.startsWith("card-")).map(([id, p]) => [id, { dark: p.dark === true, sky: p.sky! }] as const);
export const cardMoves = (id: string) => id in MOVING_CARDS || (id in PAINTED && id in CARDS);
for (const [id, { dark, sky }] of [...Object.entries(MOVING_CARDS), ...PAINTED_CARDS]) {
  const [paper, ink] = [rgb(PAINTED[id]?.paper ?? sky[0]), (dark ? DARK : LIGHT).ink.split(" ").map(Number)];
  CARDS[id] = {
    dark,
    colours: { paper: paper.join(" "), soft: dark ? mix(paper, [0, 0, 0], 0.28) : "255 255 255", mute: mix(paper, ink, id in PAINTED ? 0.9 : 0.74), line: mix(paper, ink, 0.2) },
    back: id in PAINTED ? `linear-gradient(180deg,${sky.join()})` : `linear-gradient(180deg,${sky[0]} 60%,${sky[3]})`,
  };
}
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
    // A picture is softer behind the words, and clear at the bottom, where the card leaves room for it.
    backgroundImage: picture ? `linear-gradient(rgb(${c.paper} / .5), rgb(${c.paper} / .62) max(45%, calc(100% - 150px)), rgb(${c.paper} / 0) max(76%, calc(100% - 84px))), url("${picture}")` : own.back,
    backgroundSize: "cover",
    backgroundPosition: picture ? "center bottom" : "center",
  };
}
