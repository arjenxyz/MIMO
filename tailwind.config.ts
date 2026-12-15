import type { Config } from "tailwindcss";

const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  // Dark follows the system unless a theme is chosen in Settings (html[data-theme]).
  darkMode: ["variant", ["@media (prefers-color-scheme: dark) { &:not([data-theme=light] *) }", "&:is([data-theme=dark] *)"]],
  content: ["./app/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: v("paper"),
        ink: v("ink"),
        mute: v("mute"),
        line: v("line"),
        soft: v("soft"),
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
        serif: ["Iowan Old Style", "Charter", "Georgia", "Cambria", "serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      borderRadius: { xl: "14px", "2xl": "18px" },
    },
  },
  plugins: [],
};
export default config;
