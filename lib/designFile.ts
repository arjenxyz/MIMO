import type { ItemKind } from "./market";
import { DESIGN_MAX, SPEC, type Design } from "./designSpec";

/** Opens a picture from this device and looks at it here: nothing is sent. Null: it can't be opened. */
export async function readDesign(file: File): Promise<Design | null> {
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement | null>((ok) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => ok(null);
    i.src = url;
  });
  if (!img?.naturalWidth) {
    URL.revokeObjectURL(url);
    return null;
  }
  const out: Design = { url, type: file.type, bytes: file.size, w: img.naturalWidth, h: img.naturalHeight, middle: 0, gap: 0 };
  if (out.w > DESIGN_MAX || out.h > DESIGN_MAX) return out;
  // The clear middle of a frame, on a small copy.
  const n = 208;
  const el = document.createElement("canvas");
  el.width = el.height = n;
  const c = el.getContext("2d", { willReadFrequently: true });
  if (!c) return out;
  c.drawImage(img, 0, 0, n, n);
  const px = c.getImageData(0, 0, n, n).data;
  const r = (n / 2) * (SPEC.frame.face / SPEC.frame.w);
  const count = { in: 0, full: 0, line: 0, empty: 0 };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const at = Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2);
    const solid = px[(y * n + x) * 4 + 3] > 40;
    // Ears, hats and hands may come a little over the face.
    if (at < r * 0.7) {
      count.in++;
      if (solid) count.full++;
    } else if (at > r && at < r + 3) {
      count.line++;
      if (!solid) count.empty++;
    }
  }
  return { ...out, middle: count.full / count.in, gap: count.empty / count.line };
}

/** An empty picture in the right size, with the places to think of. `k`: how many times bigger. */
export function template(kind: ItemKind, k = 1): HTMLCanvasElement {
  const { w, h } = SPEC[kind];
  const el = document.createElement("canvas");
  el.width = w * k;
  el.height = h * k;
  const c = el.getContext("2d")!;
  c.scale(k, k);
  const words = (text: string, x: number, y: number, size: number) => {
    c.font = `700 ${size}px system-ui, sans-serif`;
    c.textAlign = "center";
    c.fillStyle = "#15171e";
    c.fillText(text, x, y);
  };
  const dashes = (draw: () => void, colour = "#e0356f") => {
    c.beginPath();
    draw();
    c.setLineDash([12, 8]);
    c.lineWidth = 3;
    c.strokeStyle = colour;
    c.stroke();
  };
  if (kind === "frame") {
    const { face } = SPEC.frame;
    c.fillStyle = "#cfe0ff";
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = "destination-out";
    c.beginPath();
    c.arc(w / 2, h / 2, face / 2, 0, 7);
    c.fill();
    c.globalCompositeOperation = "source-over";
    dashes(() => c.arc(w / 2, h / 2, face / 2, 0, 7));
    words("FACE", w / 2, h / 2 - 4, 40);
    words(`keep it clear, ${face} px`, w / 2, h / 2 + 30, 22);
    words("DRAW HERE", w / 2, 32, 22);
    return el;
  }
  c.fillStyle = "#cfe0ff";
  c.fillRect(0, 0, w, h);
  const block = (draw: () => void) => {
    c.beginPath();
    draw();
    c.fillStyle = "#ffc2d6";
    c.fill();
  };
  if (kind === "card") {
    const { under, edge } = SPEC.card;
    block(() => c.rect(0, 0, w, under));
    dashes(() => c.rect(edge, edge, w - edge * 2, h - edge * 2));
    words("UNDER THE BANNER", w / 2, under / 2 + 20, 38);
    words("nobody sees this part", w / 2, under / 2 + 56, 26);
    words("DRAW HERE", w / 2, 590, 48);
    words("name and words stand over it", w / 2, 632, 28);
    words("this edge may be cut off", w / 2, h - 32, 26);
  } else {
    const { edge, face, close } = SPEC.banner;
    block(() => c.arc(face.x, face.y, face.r, 0, 7));
    block(() => c.rect(close.x, close.y, close.s, close.s));
    dashes(() => c.rect(edge, edge, w - edge * 2, h - edge * 2));
    words("FACE", face.x, 300, 36);
    words("×", close.x + close.s / 2, close.y + 72, 56);
    words("DRAW HERE", 580, 180, 48);
    words("the edge may be cut off", 580, 220, 26);
  }
  return el;
}
