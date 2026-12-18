/**
 * MIMO is light only. Older versions saved a light/dark choice in localStorage;
 * the inline script in the layout clears it before the first paint, so nobody
 * gets dark, whatever they chose before or what their device uses.
 */
export const THEME_KEY = "mimo-theme";
export const THEME_COLOR = "#ffffff";

/** Runs in <head> before paint. */
export const themeScript = `(function(){try{localStorage.removeItem("${THEME_KEY}");}catch(e){}var r=document.documentElement;delete r.dataset.theme;r.style.colorScheme="light";})();`;
