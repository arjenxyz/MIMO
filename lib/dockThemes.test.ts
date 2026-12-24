import { describe, expect, it } from "vitest";
import { DOCK_THEMES, dockTheme, dockThemeCss } from "./dockThemes";
import { HILL_H, paintHill } from "./pixelHill";

const light = (rgb: number[]) => {
  const [r, g, b] = rgb.map((n) => n / 255).map((n) => (n <= 0.03928 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const nums = (c: string) => (c[0] === "#" ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c.split(" ").map(Number));
const contrast = (a: string, b: string) => {
  const [x, y] = [light(nums(a)), light(nums(b))].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

describe("dock themes", () => {
  it("can be read in every theme", () => {
    const low: string[] = [];
    for (const { id, colours: c, hill } of DOCK_THEMES) {
      const pairs: [string, string | undefined, string | undefined, number][] = [
        ...(["paper", "rail", "soft", "mist"] as const).flatMap((b): [string, string, string, number][] => [[`ink on ${b}`, c.ink, c[b], 7], [`mute on ${b}`, c.mute, c[b], 4.5], [`co on ${b}`, c.co, c[b], 4.5]]),
        ["button", c.onco, c.fill ?? c.co, 4.5],
        ["button, pointer on it", c.onco, c.fillink ?? c.coink, 4.5],
        ["dark on hl", "#15171e", c.hl, 4.5],
        ["ok", c.ok, c.okbg, 4.5],
        ["bad", c.bad, c.badbg, 4.5],
        ["warn", c.warn, c.warnbg, 4.5],
        ["name on the picture", "#ffffff", hill?.sky[0], 4.5],
        ["name on the picture, lower", "#ffffff", hill?.sky[1], 3],
      ];
      for (const [what, a, b, min] of pairs) if (a && b && contrast(a, b) < min) low.push(`${id}: ${what} ${contrast(a, b).toFixed(2)}`);
    }
    expect(low).toEqual([]);
  });
  it("knows every theme, and falls back to the first", () => {
    expect(new Set(DOCK_THEMES.map((t) => t.id)).size).toBe(DOCK_THEMES.length);
    // A theme that is gone, but still saved on a device.
    expect(dockTheme("sunset").id).toBe("pond");
    for (const t of DOCK_THEMES.slice(1)) expect(dockThemeCss).toContain(`:root[data-dock="${t.id}"]`);
  });
  it("paints every picture on whole pixels", () => {
    for (const t of DOCK_THEMES)
      for (const tick of [1, 40, 333]) {
        const seen: number[] = [];
        const c = { fillStyle: "", fillRect: (...a: number[]) => void seen.push(...a) } as unknown as CanvasRenderingContext2D;
        paintHill(c, { w: 132, sky: "day", tick, look: t.hill });
        expect(seen.length).toBeGreaterThan(HILL_H);
        expect(seen.every(Number.isInteger)).toBe(true);
      }
  });
});
