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
