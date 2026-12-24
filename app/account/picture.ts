import { CLOUD, drawBalloon, drawRidge, drawWave } from "@/lib/pond";
import { BADGE_ART, RANK_ART } from "@/lib/badgeArt";
import type { Badge } from "@/lib/journey";
import { PAL_COLORS, palFrame, type Pose } from "@/lib/pixelPal";

const W = 1080;
const H = 1350;

function load(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("picture"));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

/** The Mimo card as a PNG to keep or to send. It is drawn on the device; it has the first name and numbers, never the email. */
export async function cardPicture(card: { name: string; rank: string; rankIndex: number; stats: [value: string, label: string][]; badges: Badge[]; hat?: Pose["hat"] }): Promise<Blob> {
  const at = (x: number, y: number, s: number, art: string, more = "") => `<g transform="translate(${x} ${y}) scale(${s})" ${more}>${art}</g>`;
  const won = card.badges.filter((b) => b.won).slice(-5);
  const gap = 176;
  const medals = won
    .map((b, i) => {
      const { art, box, colour } = BADGE_ART[b.id];
      const s = 112 / Math.max(box[2], box[3]);
      const x = W / 2 + (i - (won.length - 1) / 2) * gap;
      return `<circle cx="${x}" cy="1106" r="72" fill="${colour}" stroke="#fff" stroke-width="7"/>${at(x - (box[0] + box[2] / 2) * s, 1106 - (box[1] + box[3] / 2) * s, s, art)}`;
    })
    .join("");
  const pal = palFrame({ act: "stand", tick: 1, hat: card.hat })
    .map((row, y) => [...row].map((c, x) => (c === "." ? "" : `<rect x="${x}" y="${y}" width="1.03" height="1.03" fill="${PAL_COLORS[c]}"/>`)).join(""))
    .join("");
  const back = await load(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="#1d55dc"/><stop offset=".6" stop-color="#5b93fa"/><stop offset="1" stop-color="#c4dcff"/></linearGradient><linearGradient id="w" x2="0" y2="1"><stop stop-color="#2f66e6"/><stop offset="1" stop-color="#16329c"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#s)"/><circle cx="905" cy="170" r="84" fill="#e9ff5e"/><circle cx="905" cy="170" r="130" fill="#e9ff5e" opacity=".12"/>${at(250, 470, 1.3, CLOUD, 'fill="#fff" opacity=".6"')}${at(905, 520, 0.85, drawBalloon("coral"))}${at(130, 590, 0.5, drawBalloon("pink"))}${at(620, 430, 0.42, drawBalloon("lime"))}<g transform="translate(0 640)"><path d="${drawRidge(W, 160, 30, 18, 1, 360)}" fill="#7ea8f8"/></g><rect y="730" width="${W}" height="${H - 730}" fill="url(#w)"/><g transform="translate(0 712)"><path d="${drawWave(W + 90, 60, 12)}" fill="#2f66e6"/></g>${at(W / 2, 750, 2.3, RANK_ART[card.rankIndex])}${at(W / 2 - 13 * 14, 750 - 21 * 14 + 28, 14, pal, 'shape-rendering="crispEdges"')}${medals}</svg>`,
  );
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("canvas");
  const css = getComputedStyle(document.documentElement);
  const body = getComputedStyle(document.body);
  const family = (name: string) => css.getPropertyValue(name).trim() || body.getPropertyValue(name).trim();
  const show = [family("--font-show"), family("--font-show-ext"), "system-ui", "sans-serif"].filter(Boolean).join(", ");
  await Promise.all([document.fonts.load(`800 90px ${show}`, `${card.name} ğşİ`), document.fonts.load(`600 34px ${show}`)]).catch(() => undefined);

  c.drawImage(back, 0, 0);
  c.fillStyle = "#fff";
  c.textBaseline = "alphabetic";
  // The name gets smaller until it fits beside the sun.
  let size = 124;
  do {
    c.font = `800 ${size}px ${show}`;
    size -= 6;
  } while (c.measureText(card.name).width > 690 && size > 40);
  c.fillText(card.name, 76, 196);
  c.font = `700 44px ${show}`;
  c.fillText(`${card.rank} on the word pond`, 80, 268);

  c.textAlign = "center";
  const numbers = won.length ? 926 : 1040;
  card.stats.forEach(([value, label], i) => {
    const x = W / 2 + (i - (card.stats.length - 1) / 2) * 320;
    c.font = `800 84px ${show}`;
    c.fillStyle = "#e9ff5e";
    c.fillText(value, x, numbers);
    c.font = `600 34px ${show}`;
    c.fillStyle = "#fff";
    c.fillText(label, x, numbers + 48);
  });
  c.font = `800 48px ${show}`;
  c.fillText("mimo", W / 2, 1264);
  c.font = `600 30px ${show}`;
  c.fillText("Learn English words with me", W / 2, 1310);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("blob"))), "image/png"));
}
