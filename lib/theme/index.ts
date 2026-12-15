/**
 * Light / dark / follow-the-system. The choice lives in localStorage so it is
 * there before React loads; the inline script in the layout applies it before
 * the first paint, and applyTheme() keeps it in step after a change.
 */
export type ThemePref = "system" | "light" | "dark";

export const THEME_KEY = "mimo-theme";
export const THEME_COLOR = { light: "#ffffff", dark: "#0f1220" } as const;

export function readTheme(): ThemePref {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

/** Status-bar colour follows the chosen theme, or the system when there is none. */
function syncThemeColor(pref: ThemePref) {
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
    if (!m.dataset.media) m.dataset.media = m.getAttribute("media") ?? "";
    const dark = (m.dataset.media || "").includes("dark");
    if (pref === "system") {
      if (m.dataset.media) m.setAttribute("media", m.dataset.media);
      m.content = dark ? THEME_COLOR.dark : THEME_COLOR.light;
    } else {
      m.removeAttribute("media");
      m.content = THEME_COLOR[pref];
    }
  });
}

export function applyTheme(pref: ThemePref) {
  const root = document.documentElement;
  if (pref === "system") delete root.dataset.theme;
  else root.dataset.theme = pref;
  syncThemeColor(pref);
}

export function saveTheme(pref: ThemePref) {
  try {
    if (pref === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, pref);
  } catch {
    /* private mode: the choice lasts until the tab closes */
  }
  applyTheme(pref);
}

/** Runs in <head> before paint, so a saved theme never flashes the other one. */
export const themeScript = `(function(){try{var p=localStorage.getItem("${THEME_KEY}");if(p==="light"||p==="dark")document.documentElement.dataset.theme=p;}catch(e){}})();`;
