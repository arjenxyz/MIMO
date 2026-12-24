import type { BadgeId } from "./journey";
import { DUCK, SHELL, WORD_STAR, drawBalloon, drawFish, drawFlower, drawPad } from "./pond";
import { BOOK, CHEST_SPOT, LIGHTHOUSE } from "./pondSpots";

type Box = [number, number, number, number];
type Picture = { art: string; box: Box; colour: string };

const at = (x: number, y: number, s: number, art: string) => `<g transform="translate(${x} ${y}) scale(${s})">${art}</g>`;
const SPROUT = `<path d="M0 0V-22" stroke="#7d9b2f" stroke-width="6" stroke-linecap="round"/><path d="M0-20C-22-44-36-32-34-24-24-14-10-14 0-20ZM0-20C16-42 34-34 32-26 22-14 10-14 0-20Z" fill="#a5bc2a"/>`;
const SUN = `<path d="M-52 10A52 52 0 0 1 52 10Z" fill="#e9ff5e"/><path d="M-78 10H78" stroke="#2f66e6" stroke-width="10" stroke-linecap="round"/>`;
const MOON = `<circle r="46" fill="#eef1ff"/><circle cx="-14" cy="-12" r="9" fill="#cbd5ff"/><circle cx="16" cy="10" r="13" fill="#cbd5ff"/><circle cx="12" cy="-22" r="6" fill="#cbd5ff"/>`;

/** A drawing from the pond for each badge. The colours are the grounds of the round pictures. */
export const BADGE_ART: Record<BadgeId, Picture> = {
  "word-1": { art: at(0, 14, 0.9, drawPad()) + at(0, 14, 1, SPROUT), box: [-66, -56, 132, 112], colour: "#ffdcd2" },
  "days-3": { art: at(-34, 26, 0.55, drawPad()) + at(36, 26, 0.55, drawPad(undefined, true)) + at(0, 2, 0.62, drawPad("pink")), box: [-72, -56, 144, 112], colour: "#dfe9ff" },
  early: { art: at(0, 4, 1, SUN) + at(0, 22, 0.95, DUCK), box: [-84, -62, 168, 124], colour: "#ffc2b3" },
  "right-20": { art: drawFish("coral"), box: [-70, -52, 124, 104], colour: "#dfe9ff" },
  "days-7": { art: [0, 1, 2, 3, 4, 5, 6].map((i) => at(Math.cos((i / 7) * 6.283 - 1.57) * 34, Math.sin((i / 7) * 6.283 - 1.57) * 34 + 6, 0.38, drawFlower((["pink", "coral", "lime"] as const)[i % 3]))).join(""), box: [-62, -62, 124, 120], colour: "#b9b0f3" },
  "strong-10": { art: at(0, 18, 1.15, SHELL) + at(0, 14, 0.5, `<circle r="15" fill="#fff"/><circle cx="-4" cy="-5" r="5" fill="#dfe6ff"/>`), box: [-60, -56, 120, 112], colour: "#dfe9ff" },
  "word-100": { art: drawBalloon("coral"), box: [-82, -74, 164, 196], colour: "#dfe9ff" },
  "pack-1": { art: at(0, 14, 1, BOOK), box: [-92, -72, 184, 144], colour: "#a9b7ff" },
  "answers-1000": { art: CHEST_SPOT, box: [-66, -62, 132, 108], colour: "#e9ff5e" },
  "days-30": { art: MOON + at(42, -38, 0.9, WORD_STAR) + at(-46, 34, 0.6, WORD_STAR), box: [-70, -64, 140, 128], colour: "#2b44d6" },
  "word-500": { art: at(-44, 14, 0.62, drawBalloon("pink")) + at(46, 20, 0.56, drawBalloon("white")) + at(0, -22, 0.8, drawBalloon("lime")), box: [-94, -86, 188, 184], colour: "#7aa9ff" },
  "word-1000": { art: LIGHTHOUSE, box: [-98, -134, 196, 182], colour: "#1d55dc" },
};

/** The flower stands beside Mimo, who sits in the middle of the leaf. */
const side = (colour: Parameters<typeof drawFlower>[0]) => drawPad() + at(38, 2, 0.85, drawFlower(colour));
/** The leaf of each rank: from a seed to a lake full of flowers. */
export const RANK_ART: string[] = [
  at(0, 0, 0.62, drawPad()) + at(0, -2, 0.62, SPROUT),
  drawPad(),
  drawPad() + `<g transform="translate(36 2)"><path d="M6-4C-2-16 0-30 6-38 12-30 14-16 6-4Z" fill="#ffb3c4"/><path d="M6-2C-8-8-8-18-6-24 2-20 6-12 6-2ZM6-2C20-8 20-18 18-24 10-20 6-12 6-2Z" fill="#c4db3b"/></g>`,
  side("pink"),
  at(-52, 10, 0.55, drawPad("coral")) + at(54, 12, 0.5, drawPad("lime", true)) + side("pink"),
  at(-62, -6, 0.5, drawPad("lime")) + at(60, -8, 0.5, drawPad("coral", true)) + at(-44, 24, 0.5, drawPad(undefined, true)) + at(50, 26, 0.55, drawPad("pink")) + side("coral"),
  at(-70, -10, 0.5, drawPad("pink")) + at(66, -12, 0.5, drawPad("lime", true)) + at(0, -26, 0.4, drawPad("coral")) + at(-52, 26, 0.6, drawPad("coral", true)) + at(54, 28, 0.6, drawPad("pink")) + side("lime") + at(100, 20, 0.6, DUCK),
];
