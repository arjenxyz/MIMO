import type { ItemKind } from "./market";
import { MIDDLE } from "./designFile";
import { clearFlat, cutMiddle, planRing, ringOf, thinner, type RingPlan } from "./designFit";
import { alike, calm, closes, gif, greys, places, sheetShape, slip, thereAndBack } from "./designGif";
import { SPEC, type Design } from "./designSpec";

/**
 * A GIF from a sheet or a video, made on this device. A GIF is big, so it is a little smaller than a still picture;
 * the sizes and speeds below are tried until the file is small enough.
 */
const SIZES: Record<ItemKind, number[]> = { frame: [416, 312, 240], card: [480, 400, 320], banner: [720, 600, 480] };
/** Of a long video only the first seconds are used. */
const LONGEST = 5;
/** …and fewer when it has to go backwards too. */
const ONE_WAY = 3;
const FPS = 10;

type Moment = { draw: (c: CanvasRenderingContext2D, w: number, h: number) => void };
function canvas(w: number, h: number) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  const c = el.getContext("2d", { willReadFrequently: true })!;
  c.imageSmoothingQuality = "high";
  return { el, c };
}
/** Draws a part of a picture so that it fills the sheet from its middle. */
function cover(c: CanvasRenderingContext2D, from: CanvasImageSource, p: { x: number; y: number; w: number; h: number }, w: number, h: number) {
  const k = Math.min(p.w / w, p.h / h);
  c.drawImage(from, p.x + (p.w - w * k) / 2, p.y + (p.h - h * k) / 2, w * k, h * k, 0, 0, w, h);
}
const rest = () => new Promise((ok) => setTimeout(ok, 0));
const small = (m: Moment, w: number, h: number) => {
  const s = canvas(w, h);
  m.draw(s.c, w, h);
  return greys({ data: s.c.getImageData(0, 0, w, h).data, w, h });
};
async function picture(url: string) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

/** "yes": the places show the same picture. "maybe": only the shape is right. */
export async function sheetOf(kind: ItemKind, d: Design): Promise<"yes" | "maybe" | "no"> {
  if (d.type === "image/gif" || !sheetShape(kind, d.w, d.h)) return "no";
  const img = await picture(d.url);
  const n = 40;
  const m = Math.round((n * SPEC[kind].h) / SPEC[kind].w);
  const all = places(kind, d.w, d.h).map((p) => small({ draw: (c, w, h) => cover(c, img, p, w, h) }, n, m));
  return alike(all, n, m) ? "yes" : "maybe";
}

/** Every place of the sheet, put exactly on the first one. */
async function fromSheet(kind: ItemKind, d: Design): Promise<Moment[]> {
  const img = await picture(d.url);
  const all = places(kind, d.w, d.h);
  // First on a small copy, then again around that place on a bigger one.
  const [n, m] = [128, Math.round((128 * SPEC[kind].h) / SPEC[kind].w)];
  const at = (p: (typeof all)[0], s = { x: 0, y: 0 }): Moment => ({ draw: (c, w, h) => cover(c, img, { ...p, x: p.x + s.x, y: p.y + s.y }, w, h) });
  const first = small(at(all[0]), n, m);
  const big = small(at(all[0]), n * 3, m * 3);
  const slips = all.map((p, i) => {
    if (!i) return { x: 0, y: 0 };
    const a = slip(first, small(at(p), n, m), n, m, 5);
    const rough = { x: (a.x * p.w) / n, y: (a.y * p.h) / m };
    const b = slip(big, small(at(p, rough), n * 3, m * 3), n * 3, m * 3, 2);
    return { x: rough.x + (b.x * p.w) / (n * 3), y: rough.y + (b.y * p.h) / (m * 3) };
  });
  // The edges are left out as far as the places have slipped, so nothing of the next place is seen.
  const edge = Math.max(...slips.flatMap((s) => [Math.abs(s.x), Math.abs(s.y)])) + all[0].w * 0.008;
  return all.map((p, i) => at({ x: p.x + edge, y: p.y + edge, w: p.w - edge * 2, h: p.h - edge * 2 }, slips[i]));
}

/** The moments of a video, ten in a second. */
async function fromVideo(url: string, kind: ItemKind, said: (part: number) => void): Promise<{ all: Moment[]; closed: boolean }> {
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  const event = (name: string) =>
    new Promise<void>((ok, no) => {
      const late = setTimeout(() => no(new Error("slow")), 15_000);
      v.addEventListener(name, () => (clearTimeout(late), ok()), { once: true });
      v.addEventListener("error", () => (clearTimeout(late), no(new Error("video"))), { once: true });
    });
  const ready = event("loadeddata");
  v.src = url;
  v.load();
  await ready;
  const long = Math.min(LONGEST, Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 3);
  const n = Math.max(6, Math.round(long * FPS));
  const w = SIZES[kind][0];
  const h = Math.round((w * SPEC[kind].h) / SPEC[kind].w);
  const all: Moment[] = [];
  for (let i = 0; i < n; i++) {
    const there = event("seeked");
    v.currentTime = Math.min(long - 0.02, (i / n) * long + 0.001);
    await there;
    const still = canvas(w, h);
    cover(still.c, v, { x: 0, y: 0, w: v.videoWidth, h: v.videoHeight }, w, h);
    all.push({ draw: (c, a, b) => c.drawImage(still.el, 0, 0, a, b) });
    said(i / n);
  }
  v.removeAttribute("src");
  v.load();
  const [a, b] = [96, Math.round((96 * h) / w)];
  const closed = closes(all.map((m) => small(m, a, b)), a, b);
  // One that goes there and back is two times as long, so a shorter part is enough.
  return { all: closed ? all : all.slice(0, ONE_WAY * FPS), closed };
}

/** Makes the GIF. `source`: a sheet, or the address of a video on this device. Null: it stays too big. */
export async function moveDesign(kind: ItemKind, source: Design | string, said: (part: number) => void = () => {}): Promise<File | null> {
  const video = typeof source === "string";
  const { all, closed } = video ? await fromVideo(source, kind, (p) => said(p * 0.5)) : { all: await fromSheet(kind, source), closed: false };
  const ratio = SPEC[kind].h / SPEC[kind].w;
  // The ring of a frame grows or shrinks until it touches the face, in the same way in every step.
  let plan: RingPlan = { k: 1 };
  if (kind === "frame") {
    const n = 416;
    const t = canvas(n, n);
    all[0].draw(t.c, n, n);
    const p = { data: t.c.getImageData(0, 0, n, n).data, w: n, h: n };
    if (p.data[(n * (n / 2) + n / 2) * 4 + 3] > 40) clearFlat(p);
    plan = planRing(ringOf(p), SPEC.frame.face / SPEC.frame.w);
  }
  // Big and smooth first; a video may also lose every second step.
  const tries = video ? SIZES[kind].flatMap((w, i) => (i ? [{ w, skip: 1, colours: 96 }, { w, skip: 2, colours: 64 }] : [{ w, skip: 1, colours: 128 }])) : SIZES[kind].map((w) => ({ w, skip: 1, colours: 160 }));
  for (const [n, t] of tries.entries()) {
    const [w, h] = [t.w, Math.round(t.w * ratio)];
    const used = all.filter((_, i) => i % t.skip === 0);
    const steps: Uint8ClampedArray[] = [];
    for (const m of used) {
      const plain = canvas(w, h);
      m.draw(plain.c, w, h);
      let px = plain.c.getImageData(0, 0, w, h);
      if (kind === "frame") {
        const clean = clearFlat({ data: px.data, w, h });
        if (plan.band) px = new ImageData(new Uint8ClampedArray(thinner({ data: px.data, w, h }, plan.band).data), w, h);
        else if (plan.k !== 1) {
          plain.c.putImageData(px, 0, 0);
          const big = canvas(w, h);
          big.c.drawImage(plain.el, (w - w * plan.k) / 2, (h - h * plan.k) / 2, w * plan.k, h * plan.k);
          px = big.c.getImageData(0, 0, w, h);
        }
        cutMiddle({ data: px.data, w, h }, (w * SPEC.frame.face) / SPEC.frame.w / 2 * MIDDLE[clean ? "clean" : "painted"]);
      }
      if (steps.length) calm(steps[steps.length - 1], px.data, video ? 30 : 42);
      steps.push(px.data);
      said((video ? 0.5 : 0) + (video ? 0.5 : 1) * ((n + steps.length / used.length) / tries.length));
      await rest();
    }
    const order = closed ? [...steps.keys()] : thereAndBack(steps.length);
    // A sheet has few steps: they go slowly.
    const delay = video ? (1000 / FPS) * t.skip : Math.round(1900 / order.length / 10) * 10;
    const bytes = gif(order.map((i) => steps[i]), w, h, delay, t.colours, kind === "frame");
    if (bytes.length <= SPEC.bytes) return new File([bytes as BlobPart], `mimo-${kind}.gif`, { type: "image/gif" });
    await rest();
  }
  return null;
}
