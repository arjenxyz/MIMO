/**
 * The colours for the card of a member.
 * Everything is our own: one letter or one step is one pixel. Frames are in marketFrames.ts, banners in marketScenes.ts.
 */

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
