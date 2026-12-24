import type { HillLook } from "./pixelHill";

/**
 * The colours of The Dock. Everybody chooses their own; the choice stays on the device.
 * A theme changes the colour variables of the page while The Dock is open, and the pixel picture at the top.
 */
type Colours = {
  paper: string; ink: string; mute: string; line: string; soft: string;
  /** The channel column. */
  rail: string;
  /** Calm notes. */
  mist: string;
  /** Buttons, links; `onco` is the text on it. */
  co: string; coink: string; onco: string;
  hl: string;
  ok?: string; okbg?: string; bad?: string; badbg?: string; warn?: string; warnbg?: string;
};
export type DockThemeId = "pond" | "cherry" | "sunset" | "forest" | "lavender" | "midnight" | "cafe" | "arcade";
export type DockTheme = {
  id: DockThemeId;
  name: string;
  note: string;
  dark: boolean;
  colours: Colours;
  /** Missing: the picture goes with the hour. */
  hill?: HillLook;
};

const DARK = { ok: "118 220 160", okbg: "20 54 40", bad: "255 146 156", badbg: "70 28 38", warn: "245 206 112", warnbg: "62 48 18" };

export const DOCK_THEMES: DockTheme[] = [
  {
    id: "pond", name: "Pond", note: "The first one", dark: false,
    colours: { paper: "255 255 255", ink: "21 23 30", mute: "91 96 112", line: "227 230 238", soft: "241 243 251", rail: "247 248 252", mist: "223 233 255", co: "43 68 214", coink: "29 47 158", onco: "255 255 255", hl: "233 255 94" },
  },
  {
    id: "cherry", name: "Cherry", note: "Pink trees in spring", dark: false,
    colours: { paper: "255 252 253", ink: "48 18 34", mute: "118 76 95", line: "244 218 228", soft: "253 238 244", rail: "253 243 247", mist: "252 223 234", co: "184 32 94", coink: "146 20 72", onco: "255 255 255", hl: "255 212 112" },
    hill: { sky: ["#c23a77", "#d95f92", "#ef94b4", "#ffd3dd"], cloud: ["#ffffff", "#ffe4ec", "#fbbfd2"], far: "#e79ab6", grass: ["#c5e08a", "#86bd66", "#6daa5a", "#53904c"], fall: { colours: ["#ffd9e5", "#ff9dbd", "#ffffff"], way: "down" } },
  },
  {
    id: "sunset", name: "Sunset", note: "Warm and slow", dark: false,
    colours: { paper: "255 253 250", ink: "51 25 14", mute: "116 80 64", line: "245 224 210", soft: "254 241 231", rail: "254 246 239", mist: "255 228 210", co: "180 58 14", coink: "142 42 8", onco: "255 255 255", hl: "255 217 90" },
    hill: { sky: ["#a8324e", "#d4524a", "#f58549", "#ffc861"], cloud: ["#ffe3b8", "#ffb98a", "#ee8a72"], far: "#a85a5c", grass: ["#d9b354", "#9a8a40", "#7f7639", "#645f33"], fall: { colours: ["#fff0b0", "#ffd166"], way: "up" } },
  },
  {
    id: "forest", name: "Forest", note: "Green and quiet", dark: false,
    colours: { paper: "253 255 251", ink: "20 36 24", mute: "76 98 78", line: "218 231 214", soft: "237 246 233", rail: "244 249 241", mist: "214 238 208", co: "26 106 58", coink: "16 78 42", onco: "255 255 255", hl: "214 244 96" },
    hill: { sky: ["#1b6b57", "#2f8a68", "#67b584", "#c3e6a8"], cloud: ["#f2ffe6", "#d4efc4", "#a5d6a4"], far: "#4f9a68", grass: ["#a4d65a", "#4f9a45", "#3b8440", "#2a6b38"], fall: { colours: ["#e2b04a", "#d9793b", "#b8d957"], way: "down" } },
  },
  {
    id: "lavender", name: "Lavender", note: "Soft purple", dark: false,
    colours: { paper: "254 253 255", ink: "34 22 58", mute: "94 80 120", line: "228 220 244", soft: "244 239 253", rail: "248 245 254", mist: "230 220 252", co: "104 52 192", coink: "80 34 156", onco: "255 255 255", hl: "188 243 214" },
    hill: { sky: ["#6a3fc0", "#8a62d6", "#b395ec", "#f0d6ff"], cloud: ["#ffffff", "#efe2ff", "#cfb8f5"], far: "#9d86d6", grass: ["#c9b0f5", "#8f78cf", "#7b66bd", "#6453a4"], fall: { colours: ["#ffffff", "#e6c8ff"], way: "up" } },
  },
  {
    id: "midnight", name: "Midnight", note: "Dark, with stars", dark: true,
    colours: { paper: "17 22 48", ink: "233 238 255", mute: "162 174 216", line: "46 56 102", soft: "28 35 70", rail: "12 16 37", mist: "35 48 100", co: "148 174 255", coink: "180 198 255", onco: "14 18 42", hl: "233 255 94", ...DARK },
    hill: { sky: ["#0a1038", "#121a50", "#1d2a70", "#33469a"], cloud: ["#4a5cae", "#38498f", "#2b3a78"], far: "#1d3166", grass: ["#4d8a9a", "#2c5a74", "#234b66", "#1a3a55"], veil: "rgba(16,26,96,.26)", stars: true, fall: { colours: ["#ffffff", "#c6d2ff"], way: "down" } },
  },
  {
    id: "cafe", name: "Café", note: "Dark and cosy", dark: true,
    colours: { paper: "36 27 24", ink: "248 236 224", mute: "200 176 158", line: "78 61 53", soft: "52 40 35", rail: "28 21 18", mist: "74 53 39", co: "247 181 112", coink: "255 203 148", onco: "36 24 16", hl: "255 214 120", ...DARK },
    hill: { sky: ["#3a2320", "#5a342a", "#8a5038", "#d08a52"], cloud: ["#c98f6c", "#a06c52", "#7a5040"], far: "#5e4034", grass: ["#a88a4e", "#6e6236", "#5a5130", "#463f28"], veil: "rgba(50,24,10,.2)", stars: true, fall: { colours: ["#ffd98a", "#ffb765"], way: "up" } },
  },
  {
    id: "arcade", name: "Arcade", note: "Black and neon", dark: true,
    colours: { paper: "16 16 20", ink: "240 244 240", mute: "164 172 170", line: "50 54 60", soft: "29 31 36", rail: "10 10 13", mist: "22 54 42", co: "84 232 150", coink: "140 246 186", onco: "8 24 16", hl: "255 122 200", ...DARK },
    hill: { sky: ["#0c0a1c", "#1e1140", "#4a1a78", "#e0409a"], cloud: ["#8a3fd0", "#6428a8", "#451c80"], far: "#2a1658", grass: ["#54e896", "#1c5a4a", "#17473e", "#123632"], veil: "rgba(20,6,50,.18)", stars: true, fall: { colours: ["#54e896", "#ff7ac8", "#5ad1ff"], way: "up" } },
  },
];

export const DOCK_THEME_KEY = "mimo.dockTheme";
export const dockTheme = (id: string | null | undefined): DockTheme => DOCK_THEMES.find((t) => t.id === id) ?? DOCK_THEMES[0];

/** The colour variables of a theme, also for a small sample of it. */
export const themeVars = (t: DockTheme): Record<string, string> => Object.fromEntries(Object.entries(t.colours).map(([k, v]) => [`--${k}`, v]));

const DARKS = `:is(${DOCK_THEMES.filter((t) => t.dark).map((t) => `[data-dock="${t.id}"]`).join(",")})`;
/** Rules for The Dock's page: the variables, and what a dark theme needs besides them. */
export const dockThemeCss = [
  ...DOCK_THEMES.slice(1).map((t) => `:root[data-dock="${t.id}"]{color-scheme:${t.dark ? "dark" : "light"} !important;${Object.entries(themeVars(t)).map(([k, v]) => `${k}:${v}`).join(";")}}`),
  // Light letters on a light button cannot be read: they turn dark.
  `${DARKS} :is(.bg-co.text-white,.btn-primary,.bg-co .text-white\\/80){color:rgb(var(--onco))}`,
  `${DARKS} :is(.bg-hl.text-ink,.hover\\:bg-hl:hover){color:#15171e}`,
  // Yellow that is half clear gets muddy on a dark page.
  `${DARKS} :is(${[30, 40, 50, 60, 70].map((n) => `.bg-hl\\/${n}`).join(",")}){background-color:rgb(var(--hl)/.17)}`,
].join("\n");

/** Runs before the first paint, so nobody sees the wrong colours for a moment. */
export const dockThemeScript = `try{var d=localStorage.getItem("${DOCK_THEME_KEY}");if(d)document.documentElement.dataset.dock=d}catch(e){}`;
