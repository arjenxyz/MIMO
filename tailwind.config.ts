import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";

const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  // MIMO is light only. dark: variants only apply under a .dark class, which is never set.
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: v("paper"),
        ink: v("ink"),
        mute: v("mute"),
        line: v("line"),
        soft: v("soft"),
        rail: v("rail"),
        mist: v("mist"),
        co: v("co"),
        coink: v("coink"),
        hl: v("hl"),
        ok: v("ok"),
        okbg: v("okbg"),
        bad: v("bad"),
        badbg: v("badbg"),
        warn: v("warn"),
        warnbg: v("warnbg"),
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "Segoe UI", "Arial", "sans-serif"],
        // One voice for headings and words: the same letters as the pond pages.
        serif: ["var(--font-show)", "var(--font-show-ext)", "var(--font-sans)", "system-ui", "sans-serif"],
        show: ["var(--font-show)", "var(--font-show-ext)", "var(--font-sans)", "system-ui", "sans-serif"],
        hand: ["var(--font-hand)", "Segoe Print", "Bradley Hand", "cursive"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      borderRadius: { xl: "14px", "2xl": "18px" },
    },
  },
  plugins: [
    // A page wider than it is high (from a tablet on). The width alone doesn't say it: a small window next to something else is narrow, too.
    plugin(({ addVariant }) => addVariant("lay-wide", "@media (min-width: 768px) and (min-aspect-ratio: 1/1)")),
  ],
};
export default config;
