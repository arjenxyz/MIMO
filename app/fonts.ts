import localFont from "next/font/local";

/** Self-hosted so builds never depend on a font CDN. */
export const appFont = localFont({
  src: [{ path: "./fonts/GeistVF.woff", weight: "100 900", style: "normal" }],
  variable: "--font-sans",
  display: "swap",
  fallback: ["system-ui", "Segoe UI", "Arial", "sans-serif"],
});

/**
 * Caveat (SIL Open Font License, see Caveat-OFL.txt), for the small handwritten
 * notes in the phone menu. Not preloaded: the browser fetches it only when the menu opens.
 */
export const handFont = localFont({
  src: [{ path: "./fonts/CaveatVF-latin.woff2", weight: "400 700", style: "normal" }],
  variable: "--font-hand",
  display: "swap",
  preload: false,
  fallback: ["Segoe Print", "Bradley Hand", "cursive"],
});

/**
 * Bricolage Grotesque (SIL Open Font License, see Bricolage-OFL.txt), the big letters on the
 * home page. Two files: the second has the Turkish ğ, ş and İ and is fetched only when a name needs it.
 */
export const showFont = localFont({
  src: [{ path: "./fonts/Bricolage-latin.woff2", weight: "200 800", style: "normal" }],
  variable: "--font-show",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF, U+0131, U+2000-206F, U+2122, U+2212" }],
});

export const showFontExt = localFont({
  src: [{ path: "./fonts/Bricolage-latin-ext.woff2", weight: "200 800", style: "normal" }],
  variable: "--font-show-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0100-0130, U+0132-02BA, U+1E00-1E9F" }],
});

/** Pixelify Sans (SIL Open Font License, see Pixelify-OFL.txt), for the pixel garden at the end of the home page. */
export const pixelFont = localFont({
  src: [{ path: "./fonts/Pixelify-latin.woff2", weight: "400 700", style: "normal" }],
  variable: "--font-pixel",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});
