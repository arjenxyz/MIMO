import type { ItemKind } from "./market";

/**
 * The sizes of the things in the Market, in one place: the page for designers (/design), its templates, its check
 * and the developer's form all read them from here.
 *
 * When a size changes: write the new numbers here, raise SPEC.version and put a line in SPEC.changes. If the SHAPE of
 * something changes, also give dock_items a `spec` number, so the designs made for the old shape (all of them are 1) keep it.
 */
export const SPEC = {
  version: 2,
  changes: [
    { version: 1, date: "2026-12-24", en: "The first sizes.", tr: "İlk ölçüler." },
    { version: 2, date: "2026-12-25", en: "Card: the lowest part is free now, so your drawing is seen clearly there. The size is the same.", tr: "Kart: en alt kısım artık boş, çizimin orada net görünüyor. Ölçü aynı." },
  ],
  bytes: 2 * 1024 * 1024,
  /** The picture has a round face of `face` in its middle. */
  frame: { w: 416, h: 416, min: 208, face: 320 },
  /** `under`: this much of the top is behind the banner. `edge`: this much of the left and right may be cut off. `stage`: the lowest part, with no words over it. */
  card: { w: 640, h: 960, min: 320, under: 320, edge: 80, stage: 180 },
  /** The round face of the member and the close button stand over it. */
  banner: { w: 960, h: 360, min: 480, edge: 40, face: { x: 186, y: 366, r: 165 }, close: { x: 822, y: 30, s: 108 } },
} as const;
/** A picture may be bigger, up to this. */
export const DESIGN_MAX = 2400;
export const TYPES: Record<string, string> = { "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/jpeg": "jpg" };

export type Design = {
  url: string;
  type: string;
  bytes: number;
  w: number;
  h: number;
  /** How much of the round middle is painted, 0 to 1. */
  middle: number;
  /** How much of the line around the face is empty, 0 to 1. */
  gap: number;
  /** How much of the edge of the face is covered, 0 to 1. */
  over?: number;
  /** How light it is, 0 to 1: a first guess for the colour of the words on a card. */
  light?: number;
};
export type Note = { bad: boolean; en: string; tr: string };

/** What is wrong with a design (`bad`), and what could be better. */
export function checkDesign(kind: ItemKind, d: Omit<Design, "url">): Note[] {
  const s = SPEC[kind];
  const out: Note[] = [];
  const add = (bad: boolean, en: string, tr: string) => out.push({ bad, en, tr });
  if (!TYPES[d.type]) add(true, "Use a PNG, WebP, GIF or JPG picture.", "PNG, WebP, GIF veya JPG kullan.");
  if (d.bytes > SPEC.bytes) add(true, "The file is too big. It can have 2 MB at most.", "Dosya çok büyük. En fazla 2 MB olabilir.");
  if (d.w > DESIGN_MAX || d.h > DESIGN_MAX) add(true, `The picture is too big. ${s.w} × ${s.h} is enough.`, `Resim çok büyük. ${s.w} × ${s.h} yeter.`);
  if (d.w < s.min) add(true, `The picture is too small. Make it ${s.w} × ${s.h}.`, `Resim çok küçük. ${s.w} × ${s.h} yap.`);
  // A GIF is smaller on purpose: a big one would never fit into 2 MB.
  else if (d.w < s.w && d.type !== "image/gif") add(false, `It may look a little blurry. ${s.w} × ${s.h} is better.`, `Biraz bulanık durabilir. ${s.w} × ${s.h} daha iyi olur.`);
  const off = Math.abs(d.w / d.h / (s.w / s.h) - 1);
  if (kind === "frame") {
    if (off > 0.01) add(true, "A frame must be square.", "Çerçeve kare olmalı.");
    else if (d.type === "image/jpeg") add(true, "A JPG can’t have a clear middle. Save the frame as PNG or WebP.", "JPG’nin ortası şeffaf olamaz. Çerçeveyi PNG veya WebP olarak kaydet.");
    else if (d.middle > 0.03) add(true, "The middle must be clear: the face is there.", "Ortası şeffaf olmalı: orada kişinin yüzü var.");
    else if ((d.over ?? 0) > 0.5) add(false, "The ring is thick and covers the edge of the face a little. A bigger hole in the middle looks better.", "Halka kalın, yüzün kenarını biraz kapatıyor. Ortadaki boşluk daha büyük olursa daha iyi durur.");
    else if (d.gap > 0.25) add(false, "There is a gap between the face and the frame. Let the frame touch the circle.", "Yüz ile çerçeve arasında boşluk var. Çerçeve daireye değsin.");
  } else if (off > 0.4) add(true, kind === "card" ? "A card is higher than it is wide." : "A banner is much wider than it is high.", kind === "card" ? "Kart dikey olmalı: boyu eninden uzun." : "Banner yatay olmalı: eni boyundan çok daha uzun.");
  else if (off > 0.08) add(false, `The shape is different, so a part of it is cut off. ${s.w} × ${s.h} fits.`, `Şekli farklı, bu yüzden bir kısmı kesilir. ${s.w} × ${s.h} tam oturur.`);
  return out;
}
