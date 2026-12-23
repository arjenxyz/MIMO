/** The hour of the day as one of four skies, and the flower for each day of the week on the home page. */

export type Sky = "morning" | "day" | "evening" | "night";

/** Which sky an hour (0–23) has. */
export function skyAt(hour: number): Sky {
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 18) return "day";
  if (hour >= 18 && hour < 21) return "evening";
  return "night";
}

type Tint = [string, string, string];
const LIME: Tint = ["#e9ff5e", "#c4db3b", "#a5bc2a"];
const WHITE: Tint = ["#ffffff", "#cbd5ff", "#a9b7ff"];
const CORAL: Tint = ["#ff8a70", "#e0634e", "#c04c3c"];
type Rand = () => number;
type At = (t: number) => [number, number];

function random(seed: number): Rand {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const n = (v: number) => String(Math.round(v * 10) / 10);
const between = (r: Rand, a: number, b: number) => a + r() * (b - a);

function curve(x: number, y: number, h: number, bend: number): { d: string; at: At } {
  const p = [
    [x, y],
    [x + bend * 0.1, y - h * 0.4],
    [x + bend * 0.45, y - h * 0.8],
    [x + bend, y - h],
  ];
  const at: At = (t) => {
    const u = 1 - t;
    const c = [u ** 3, 3 * u * u * t, 3 * u * t * t, t ** 3];
    return [c.reduce((s, k, i) => s + k * p[i][0], 0), c.reduce((s, k, i) => s + k * p[i][1], 0)];
  };
  return { d: `M${n(p[0][0])} ${n(p[0][1])}C${p.slice(1).flat().map(n).join(" ")}`, at };
}

/** The way the stem points at `t`, in degrees from straight up. */
function lean(at: At, t: number) {
  const a = at(Math.max(0, t - 0.03));
  const b = at(Math.min(1, t + 0.03));
  return (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI + 90;
}

function leaf([x, y]: [number, number], l: number, w: number, angle: number, fill: string) {
  return `<path transform="translate(${n(x)} ${n(y)}) rotate(${n(angle)})" d="M0 0C${n(-w)} ${n(-l * 0.35)} ${n(-w * 0.7)} ${n(-l * 0.8)} 0 ${n(-l)}C${n(w * 0.7)} ${n(-l * 0.8)} ${n(w)} ${n(-l * 0.35)} 0 0Z" fill="${fill}"/>`;
}

type Plant = { r: Rand; x: number; y: number; h: number; bend: number; stem: string; tint: Tint; eye: string };

function stalk({ r, x, y, h, bend, stem }: Plant, width: number, leaves: number) {
  const { d, at } = curve(x, y, h, bend);
  let svg = `<path d="${d}" fill="none" stroke="${stem}" stroke-width="${n(h * width)}" stroke-linecap="round"/>`;
  for (let i = 0; i < leaves; i++) {
    const t = 0.14 + (0.5 * i) / leaves + r() * 0.05;
    svg += leaf(at(t), h * between(r, 0.24, 0.32), h * 0.045, lean(at, t) + (i % 2 ? -1 : 1) * between(r, 28, 44), stem);
  }
  return { svg, at };
}

function head(at: At, scale: number, inner: string) {
  const [x, y] = at(1);
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(lean(at, 1))}) scale(${scale.toFixed(3)})">${inner}</g>`;
}

function poppy(p: Plant) {
  const { svg, at } = stalk(p, 0.016, 2);
  const [a, b, c] = p.tint;
  return (
    svg +
    head(
      at,
      p.h / 170,
      `<path d="M-30-14C-34-40-12-52 2-44 18-54 36-38 30-14 22 4-20 4-30-14Z" fill="${b}"/><path d="M-33-20C-26-34-8-30 0-18 10-32 28-34 33-20 34 2 16 10 0 10S-34 2-33-20Z" fill="${a}"/><path d="M0-18C-6-6-4 4 0 10 5 3 6-8 0-18Z" fill="${c}"/><path d="M-24-12Q-20 0-10 6M24-12Q20 0 10 6" fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/>`,
    )
  );
}

function daisy(p: Plant) {
  const { svg, at } = stalk(p, 0.014, 2);
  const [a, b, c] = p.tint;
  const petals = (fill: string, len: number, off: number) =>
    `<path fill="${fill}" d="${Array.from({ length: 15 }, (_, i) => {
      const t = ((24 * i + off) * Math.PI) / 180;
      const at2 = (x: number, y: number) => `${n(x * Math.cos(t) - y * Math.sin(t))} ${n(x * Math.sin(t) + y * Math.cos(t))}`;
      return `M${at2(0, -6)}C${at2(-7, -16)} ${at2(-6, 3 - len)} ${at2(0, -len)}C${at2(6, 3 - len)} ${at2(7, -16)} ${at2(0, -6)}Z`;
    }).join("")}"/>`;
  return (
    svg +
    head(
      at,
      p.h / 190,
      `<g transform="rotate(${n(between(p.r, -16, 16))}) scale(1 .8)">${petals(b, 37, 12)}${petals(a, 34, 0)}<circle r="10" fill="${c}"/><circle cx="-2" cy="-3" r="6" fill="${p.eye}"/></g>`,
    )
  );
}

function tulip(p: Plant) {
  const { svg, at } = stalk(p, 0.018, 2);
  const [a, b, c] = p.tint;
  return (
    svg +
    head(
      at,
      p.h / 180,
      `<path d="M-8 4C-26-14-18-44-6-54 4-44 6-20 0 4ZM8 4C26-14 18-44 6-54-4-44-6-20 0 4Z" fill="${b}"/><path d="M0 6C-30 6-28-30-23-48-10-42-2-26 0 6ZM0 6C30 6 28-30 23-48 10-42 2-26 0 6Z" fill="${a}"/><path d="M0 6C-9-12-7-34 0-46 7-34 9-12 0 6Z" fill="${c}"/>`,
    )
  );
}

function sprout(x: number, y: number, h: number, stem: string, fill: string) {
  return `<path d="M${n(x)} ${n(y)}V${n(y - h * 0.5)}" stroke="${stem}" stroke-width="${n(h * 0.09)}" stroke-linecap="round"/>${leaf([x, y - h * 0.45], h * 0.62, h * 0.2, -48, fill)}${leaf([x, y - h * 0.45], h * 0.62, h * 0.2, 48, fill)}`;
}

/** One small flower for a day of the week: in bloom when the learner studied, a sprout when the day is still to come. */
export function drawDay(state: "done" | "missed" | "ahead", index: number): string {
  if (state === "done") {
    const kind = (["daisy", "tulip", "poppy"] as const)[index % 3];
    return { daisy, tulip, poppy }[kind]({ r: random(index + 1), x: 20, y: 58, h: 44, bend: [-3, 3, 2][index % 3], stem: "#a9bcff", tint: [WHITE, LIME, CORAL][index % 3], eye: "#0b1f66" });
  }
  if (state === "missed") return `<path d="M13 57h14" stroke="#8fa9fa" stroke-width="2.4" stroke-linecap="round"/>`;
  return sprout(20, 58, 22, "#7391f4", "#8fa9fa");
}
