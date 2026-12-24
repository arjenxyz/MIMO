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
  /** Buttons and links. */
  co: string; coink: string;
  hl: string;
};
export type DockThemeId = "pond" | "sunset";
export type DockTheme = {
  id: DockThemeId;
  name: string;
  note: string;
  colours: Colours;
  /** Missing: the picture goes with the hour. */
  hill?: HillLook;
};

export const DOCK_THEMES: DockTheme[] = [
  {
    id: "pond", name: "Pond", note: "The first one",
    colours: { paper: "255 255 255", ink: "21 23 30", mute: "91 96 112", line: "227 230 238", soft: "241 243 251", rail: "247 248 252", mist: "223 233 255", co: "43 68 214", coink: "29 47 158", hl: "233 255 94" },
  },
  {
    id: "sunset", name: "Sunset", note: "Warm and slow",
    colours: { paper: "255 253 250", ink: "51 25 14", mute: "116 80 64", line: "245 224 210", soft: "254 241 231", rail: "254 246 239", mist: "255 228 210", co: "180 58 14", coink: "142 42 8", hl: "255 217 90" },
    hill: { sky: ["#a8324e", "#d4524a", "#f58549", "#ffc861"], cloud: ["#ffe3b8", "#ffb98a", "#ee8a72"], far: "#a85a5c", grass: ["#d9b354", "#9a8a40", "#7f7639", "#645f33"], lights: ["#fff0b0", "#ffd166"] },
  },
];

export const DOCK_THEME_KEY = "mimo.dockTheme";
export const dockTheme = (id: string | null | undefined): DockTheme => DOCK_THEMES.find((t) => t.id === id) ?? DOCK_THEMES[0];

/** The colour variables of a theme, also for a small sample of it. */
export const themeVars = (t: DockTheme): Record<string, string> => Object.fromEntries(Object.entries(t.colours).map(([k, v]) => [`--${k}`, v]));

/** The rules for The Dock's page. */
export const dockThemeCss = DOCK_THEMES.slice(1)
  .map((t) => `:root[data-dock="${t.id}"]{${Object.entries(themeVars(t)).map(([k, v]) => `${k}:${v}`).join(";")}}`)
  .join("\n");

/** Runs before the first paint, so nobody sees the wrong colours for a moment. */
export const dockThemeScript = `try{var d=localStorage.getItem("${DOCK_THEME_KEY}");if(d)document.documentElement.dataset.dock=d}catch(e){}`;
