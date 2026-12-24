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
export type DockThemeId = "pond" | "midnight";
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
    id: "midnight", name: "Midnight", note: "Dark, with stars", dark: true,
    colours: { paper: "17 22 48", ink: "233 238 255", mute: "162 174 216", line: "46 56 102", soft: "28 35 70", rail: "12 16 37", mist: "35 48 100", co: "148 174 255", coink: "180 198 255", onco: "14 18 42", hl: "233 255 94", ...DARK },
    hill: { sky: ["#0a1038", "#121a50", "#1d2a70", "#33469a"], cloud: ["#4a5cae", "#38498f", "#2b3a78"], far: "#1d3166", grass: ["#4d8a9a", "#2c5a74", "#234b66", "#1a3a55"], veil: "rgba(16,26,96,.26)", stars: true, snow: ["#ffffff", "#c6d2ff"] },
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
  // The colour of a role may be as dark as the page.
  `${DARKS} .role-name{color:color-mix(in oklab,var(--role) 45%,rgb(var(--ink)))}`,
  // Yellow that is half clear gets muddy on a dark page.
  `${DARKS} :is(${[30, 40, 50, 60, 70].map((n) => `.bg-hl\\/${n}`).join(",")}){background-color:rgb(var(--hl)/.17)}`,
].join("\n");

/** Runs before the first paint, so nobody sees the wrong colours for a moment. */
export const dockThemeScript = `try{var d=localStorage.getItem("${DOCK_THEME_KEY}");if(d)document.documentElement.dataset.dock=d}catch(e){}`;
