/**
 * The meadow on the home page, drawn as SVG text. Every word the learner has started is a
 * flower; words that are fading hang their heads. The same input always gives the same picture.
 * Nothing a person typed goes into this text: only numbers and the colours below.
 */

export type Sky = "morning" | "day" | "evening" | "night";

/** Which sky an hour (0–23) has. */
export function skyAt(hour: number): Sky {
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 18) return "day";
  if (hour >= 18 && hour < 21) return "evening";
  return "night";
}

type Look = {
  top: string;
  mid: string;
  low: string;
  /** Hills from far to near. */
  hills: [string, string, string, string];
  /** Stems from far to near; the last is also the ground. */
  stems: [string, string, string];
  wilt: string;
};

export const LOOKS: Record<Sky, Look> = {
  morning: {
    top: "#2c49dc",
    mid: "#5a72f0",
    low: "#ffc4b0",
    hills: ["#93a0f8", "#6b80f2", "#3f57de", "#263aba"],
    stems: ["#3a50d2", "#1f309f", "#101a66"],
    wilt: "#8495f5",
  },
  day: {
    top: "#1c53dc",
    mid: "#3b78ee",
    low: "#bcdcff",
    hills: ["#7ea5fa", "#5682f2", "#2f5de2", "#1c44be"],
    stems: ["#2a55d6", "#17389f", "#0b1f66"],
    wilt: "#7f9cf7",
  },
  evening: {
    top: "#1d30ae",
    mid: "#2b44d6",
    low: "#8c9dff",
    hills: ["#6379f2", "#475ee4", "#2c42cc", "#1c2b9e"],
    stems: ["#2a3fc4", "#1b2a98", "#0e1550"],
    wilt: "#7284f0",
  },
  night: {
    top: "#0a0f42",
    mid: "#151f70",
    low: "#3448b8",
    hills: ["#2b3da6", "#22318e", "#1a2674", "#121b58"],
    stems: ["#1b2878", "#121b58", "#080c34"],
    wilt: "#5668d2",
  },
};

type Tint = [string, string, string];
const LIME: Tint = ["#e9ff5e", "#c4db3b", "#a5bc2a"];
const WHITE: Tint = ["#ffffff", "#cbd5ff", "#a9b7ff"];
const CORAL: Tint = ["#ff8a70", "#e0634e", "#c04c3c"];
const LILAC: Tint = ["#a9b7ff", "#8294f5", "#6a7deb"];
const BLUE: Tint = ["#2b44d6", "#1d30ae", "#4a61ea"];
const FADED: [string, string] = ["#c3b4de", "#9886bc"];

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
const pick = <T,>(r: Rand, list: readonly T[]): T => list[Math.floor(r() * list.length)];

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

function spike(p: Plant) {
  const { svg, at } = stalk(p, 0.013, 3);
  let out = svg;
  for (let i = 0; i < 13; i++) {
    const t = 0.5 + (0.5 * i) / 12;
    const s = p.h * (0.075 - 0.0036 * i);
    for (const side of [-1, 1]) out += leaf(at(t), s * 1.25, s * 0.42, lean(at, t) + side * (62 - i * 2.4), p.tint[(side > 0 ? i : i + 1) % 2]);
  }
  return out + leaf(at(1), p.h * 0.05, p.h * 0.012, lean(at, 1), p.tint[0]);
}

function globe(p: Plant) {
  const { svg, at } = stalk(p, 0.013, 1);
  let lines = "";
  let dots = "";
  for (let i = 0; i < 46; i++) {
    const a = i * 2.39996;
    const d = 30 * Math.sqrt((i + 0.5) / 46);
    const x = n(d * Math.cos(a));
    const y = n(d * Math.sin(a));
    lines += `M0 0L${x} ${y}`;
    dots += `<circle cx="${x}" cy="${y}" r="${n(3.9 - d * 0.03)}" fill="${i % 3 ? p.tint[0] : p.tint[2]}"/>`;
  }
  return svg + head(at, p.h / 200, `<path d="${lines}" stroke="${p.tint[1]}" stroke-width=".9"/>${dots}`);
}

function frond({ x, y, h, bend, stem }: Omit<Plant, "tint" | "eye">, a: string, b: string) {
  const { d, at } = curve(x, y, h, bend);
  let out = `<path d="${d}" fill="none" stroke="${stem}" stroke-width="${n(h * 0.013)}" stroke-linecap="round"/>`;
  for (let i = 0; i < 11; i++) {
    const t = 0.16 + (0.8 * i) / 10;
    const l = h * 0.24 * Math.sin(Math.PI * (0.25 + 0.07 * i));
    out += leaf(at(t), l, l * 0.2, lean(at, t) - 58, a) + leaf(at(t), l, l * 0.2, lean(at, t) + 58, b);
  }
  return out + leaf(at(1), h * 0.08, h * 0.017, lean(at, 1), a);
}

/** A flower that hangs its head to the right (side 1) or the left (-1). */
function wilted(x: number, y: number, h: number, side: 1 | -1, stem: string) {
  const s = side;
  const tx = x + s * h * 0.36;
  const ty = y - h * 0.56;
  return (
    `<path d="M${n(x)} ${n(y)}C${n(x)} ${n(y - h * 0.7)} ${n(x + s * h * 0.1)} ${n(y - h)} ${n(x + s * h * 0.24)} ${n(y - h * 0.93)}Q${n(x + s * h * 0.37)} ${n(y - h * 0.86)} ${n(tx)} ${n(ty - h * 0.08)}" fill="none" stroke="${stem}" stroke-width="${n(h * 0.018)}" stroke-linecap="round"/>` +
    leaf([x + s * h * 0.015, y - h * 0.42], h * 0.3, h * 0.045, s * -128, stem) +
    leaf([x, y - h * 0.26], h * 0.28, h * 0.045, s * 122, stem) +
    `<g transform="translate(${n(tx)} ${n(ty - h * 0.1)}) rotate(${180 - s * 6}) scale(${(h / 190).toFixed(3)})"><path d="M-17-6C-26-28-18-48-9-54-2-46 2-48 9-52 19-46 26-26 17-6 8 6-8 6-17-6Z" fill="${FADED[0]}"/><path d="M-3 2C-12-16-10-36-9-54M4 2C10-16 9-34 9-52" stroke="${FADED[1]}" stroke-width="2.4" fill="none"/><path d="M-14-6Q0-20 14-6 8 8 0 8T-14-6Z" fill="${stem}"/></g>`
  );
}

function sprout(x: number, y: number, h: number, stem: string, fill: string) {
  return `<path d="M${n(x)} ${n(y)}V${n(y - h * 0.5)}" stroke="${stem}" stroke-width="${n(h * 0.09)}" stroke-linecap="round"/>${leaf([x, y - h * 0.45], h * 0.62, h * 0.2, -48, fill)}${leaf([x, y - h * 0.45], h * 0.62, h * 0.2, 48, fill)}`;
}

function grass(r: Rand, w: number, y: number, count: number, low: number, high: number, fills: string[]) {
  const d = fills.map(() => "");
  for (let i = 0; i < count; i++) {
    const x = between(r, -10, w + 10);
    const h = between(r, low, high);
    const b = between(r, -0.45, 0.45) * h;
    const t = (between(r, 1.6, 3.4) * high) / 60;
    d[Math.floor(r() * fills.length)] += `M${n(x - t)} ${n(y)}Q${n(x + b * 0.2)} ${n(y - h * 0.65)} ${n(x + b)} ${n(y - h)} ${n(x + b * 0.3 + t)} ${n(y - h * 0.55)} ${n(x + t)} ${n(y)}Z`;
  }
  return fills.map((f, i) => `<path d="${d[i]}" fill="${f}"/>`).join("");
}

function hill(w: number, h: number, y: number, tall: number, fill: string, phase: number) {
  let d = `M-20 ${n(h)}`;
  for (let x = -20; x <= w + 40; x += 20) d += `L${x} ${n(y + tall * Math.sin((x / w) * 4.2 + phase) + tall * 0.4 * Math.sin((x / w) * 9 + phase * 2))}`;
  return `<path d="${d}L${w + 40} ${n(h)}Z" fill="${fill}"/>`;
}

const FLOWERS = { poppy, daisy, tulip, spike, globe };
type Kind = keyof typeof FLOWERS;
const KINDS = Object.keys(FLOWERS) as Kind[];

/** The big flowers in front, placed by hand: [where across, height, bend, kind, colour]. */
type Front = [number, number, number, Kind, Tint];
const FRONT_WIDE: Front[] = [
  [0.945, 1.1, 8, "daisy", WHITE],
  [0.245, 0.92, -6, "poppy", CORAL],
  [0.725, 1.06, -6, "tulip", LIME],
  [0.475, 0.96, -6, "poppy", CORAL],
  [0.36, 1, 6, "spike", LIME],
  [0.56, 1, 6, "daisy", WHITE],
  [0.8, 0.92, 8, "poppy", CORAL],
  [0.14, 0.74, 8, "daisy", WHITE],
  [0.87, 0.96, 8, "spike", LIME],
  [0.32, 0.8, -10, "tulip", WHITE],
  [0.07, 0.86, -6, "spike", LIME],
];
const FRONT_TALL: Front[] = [
  [0.66, 0.98, 8, "poppy", CORAL],
  [0.4, 0.92, -8, "daisy", WHITE],
  [0.96, 1.02, 6, "tulip", LIME],
  [0.03, 0.98, -8, "spike", LIME],
];

/** The middle of the name, where the stem leaves the ground, and the side the head falls to. */
export type Tag = { x: number; y: number; root: number; side: 1 | -1 };
export type Meadow = {
  /** The sky, the hills and the small flowers: it never moves. */
  back: string;
  /** The big flowers and the ground: these sway. */
  front: string;
  /** Where the name of each fading word goes. */
  tags: Tag[];
  /** How many flowers are in bloom in the picture. */
  bloom: number;
};

/** Fills places evenly: the first few flowers don't all stand on one side. */
function spread(count: number) {
  return Array.from({ length: count }, (_, i) => ({ i, k: (i * 0.618034 + 0.3) % 1 }))
    .sort((a, b) => a.k - b.k)
    .map((x, rank) => ({ i: x.i, rank }))
    .sort((a, b) => a.i - b.i)
    .map((x) => x.rank);
}

export function drawMeadow(o: {
  width: number;
  height: number;
  /** Where the sky ends, in px from the top. */
  horizon: number;
  /** The height of a big flower, in px: everything else follows it. */
  big: number;
  sky: Sky;
  /** Words in bloom. */
  bloom: number;
  /** Fading words to draw, at most three. */
  fading: number;
  /** New words waiting today: sprouts at the front. */
  sprouts: number;
}): Meadow {
  const { width: w, height: h, horizon: y0, big, sky } = o;
  const wide = w >= 900;
  const look = LOOKS[sky];
  const [far, mid, near] = look.stems;
  const r = random(wide ? 7 : 11);

  // How the flowers share out the words: big ones first, then the middle, then the far field.
  const fronts = wide ? FRONT_WIDE : w >= 560 ? FRONT_WIDE.filter((_, i) => i % 2 === 0 || i === 1) : FRONT_TALL;
  const midCount = Math.max(1, Math.floor(w / (big * 0.27)));
  const farCount = Math.max(1, Math.floor(w / (big * 0.16)));
  const inFront = Math.min(fronts.length, o.bloom);
  const inMid = Math.min(midCount, o.bloom - inFront);
  const inFar = Math.min(farCount, o.bloom - inFront - inMid);
  const midRank = spread(midCount);
  const farRank = spread(farCount);

  const sunX = w * (wide ? 0.775 : 0.79);
  const sunR = big * (wide ? 0.33 : 0.225);
  const sunY = y0 - sunR * (sky === "day" ? 1.5 : sky === "night" ? 1.7 : 0.35);
  let back = `<defs><linearGradient id="md-sky" x2="0" y2="1"><stop offset="0" stop-color="${look.top}"/><stop offset="${((y0 / h) * 0.7).toFixed(2)}" stop-color="${look.mid}"/><stop offset="${(y0 / h).toFixed(2)}" stop-color="${look.low}"/></linearGradient><radialGradient id="md-glow"><stop offset=".3" stop-color="#e9ff5e" stop-opacity="${sky === "night" ? 0.22 : 0.55}"/><stop offset="1" stop-color="#e9ff5e" stop-opacity="0"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#md-sky)"/>`;
  if (sky === "night") {
    const stars = random(5);
    for (let i = 0; i < w / 14; i++) back += `<circle cx="${n(stars() * w)}" cy="${n(stars() * y0 * 0.95)}" r="${n(between(stars, 0.7, 1.9))}" fill="#fff" opacity="${n(between(stars, 0.3, 0.9))}"/>`;
  }
  back += `<circle cx="${n(sunX)}" cy="${n(sunY)}" r="${n(sunR * 2.6)}" fill="url(#md-glow)"/>`;
  if (sky === "night") {
    const m = sunR * 0.72;
    back += `<path transform="translate(${n(sunX)} ${n(sunY)})" d="M${n(m * 0.3)} ${n(-m * 0.95)}A${n(m)} ${n(m)} 0 1 0 ${n(m * 0.95)} ${n(m * 0.3)}A${n(m * 0.8)} ${n(m * 0.8)} 0 0 1 ${n(m * 0.3)} ${n(-m * 0.95)}Z" fill="#e9ff5e"/>`;
  } else back += `<circle cx="${n(sunX)}" cy="${n(sunY)}" r="${n(sunR)}" fill="#e9ff5e"/>`;

  back += hill(w, h, y0, big * 0.12, look.hills[0], 0.6) + hill(w, h, y0 + big * 0.2, big * 0.12, look.hills[1], 2.4);
  for (let i = 0; i < farCount; i++) {
    const p: Plant = {
      r,
      x: (w * (i + 0.5)) / farCount + between(r, -6, 6),
      y: y0 + big * 0.4 + between(r, 0, 10),
      h: big * between(r, 0.34, 0.5),
      bend: between(r, -10, 10),
      stem: far,
      tint: pick(r, [LILAC, LILAC, WHITE, LIME, LILAC]),
      eye: far,
    };
    const svg = FLOWERS[pick(r, KINDS)](p);
    if (farRank[i] < inFar) back += svg;
  }
  back += hill(w, h, y0 + big * 0.38, big * 0.07, look.hills[2], 4) + grass(r, w, y0 + big * 0.5, w / 9, big * 0.08, big * 0.2, [look.hills[2], far]);
  for (let i = 0; i < midCount; i++) {
    const p: Plant = {
      r,
      x: (w * (i + 0.5)) / midCount + between(r, -9, 9),
      y: y0 + big * 0.72 + between(r, 0, 14),
      h: big * between(r, 0.5, 0.76),
      bend: between(r, -20, 20),
      stem: mid,
      tint: pick(r, [WHITE, LIME, LILAC, LIME, CORAL]),
      eye: mid,
    };
    const svg = FLOWERS[pick(r, KINDS)](p);
    // A place with no word yet holds a fern now and then, so a new meadow isn't bare.
    if (midRank[i] < inMid) back += svg;
    else if (i % 3 === 0) back += frond({ ...p, h: p.h * 0.8 }, look.hills[1], look.hills[2]);
  }
  back += hill(w, h, y0 + big * 0.68, big * 0.06, look.hills[3], 1.2) + grass(r, w, y0 + big * 0.84, w / 8, big * 0.1, big * 0.3, [look.hills[3], mid]);

  let front = "";
  const sway = (svg: string, i: number) => `<g class="sway" style="animation-delay:${-((i * 1.7) % 5).toFixed(1)}s">${svg}</g>`;
  const ground = y0 + big * 1.16;
  const edge = wide ? 0.985 : 0.93;
  front += frond({ r, x: w * 0.02, y: ground, h: big * 0.8, bend: -8, stem: near }, mid, look.hills[3]);
  front += frond({ r, x: w * edge, y: ground, h: big * 0.7, bend: 10, stem: near }, mid, look.hills[3]);
  fronts.slice(0, inFront).forEach(([x, tall, bend, kind, tint], i) => {
    front += sway(FLOWERS[kind]({ r, x: x * w, y: ground, h: big * tall, bend, stem: near, tint, eye: near }), i);
  });

  // Where each hanging head is, so the names below never touch: [across, height, side the head falls to].
  const places: [number, number, 1 | -1][] = wide
    ? [
        [0.42, 0.62, 1],
        [0.58, 0.6, -1],
        [0.74, 0.64, 1],
      ]
    : w >= 560
      ? [
          [0.2, 0.6, 1],
          [0.8, 0.58, -1],
          [0.5, 0.62, 1],
        ]
      : [
          [0.27, 0.6, 1],
          [0.73, 0.58, -1],
          [0.51, 0.44, 1],
        ];
  const tags: Tag[] = [];
  const foot = y0 + big * (wide ? 0.68 : 0.85);
  places.slice(0, Math.max(0, Math.min(3, o.fading))).forEach(([x, tall, side], i) => {
    front += sway(wilted(x * w - side * big * tall * 0.36, foot, big * tall, side, look.wilt), i + 3);
    tags.push({ x: x * w, y: foot - big * tall * 0.22, root: x * w - side * big * tall * 0.36, side });
  });

  front += hill(w, h, y0 + big * 1.02, big * 0.04, near, 0.3) + grass(r, w, y0 + big * 1.14, w / 7, big * 0.12, big * 0.34, [near, near, mid]);
  // On a wide screen the sprouts stay between the numbers and the button.
  const beds = wide ? [0.36, 0.42, 0.48, 0.54, 0.6].filter((x) => x * w > 350 && x * w < w - 410) : [0.09, 0.37, 0.63, 0.91];
  beds.slice(0, Math.max(0, o.sprouts)).forEach((x, i) => {
    front += sprout(x * w, y0 + big * (wide ? 1.06 : 0.95) + (i % 2) * big * 0.03, big * 0.13, "#7d9b2f", "#c4db3b");
  });
  // The ground gets darker toward the numbers and the button.
  front += `<defs><linearGradient id="md-ground" x2="0" y2="1"><stop offset="0" stop-color="${near}" stop-opacity="0"/><stop offset=".5" stop-color="${near}"/></linearGradient></defs><rect y="${n(y0 + big * 0.92)}" width="${w}" height="${n(h - y0 - big * 0.92)}" fill="url(#md-ground)"/>`;

  return { back, front, tags, bloom: inFront + inMid + inFar };
}

/** One small flower for a day of the week: in bloom when the learner studied, a sprout when the day is still to come. */
export function drawDay(state: "done" | "missed" | "ahead", index: number): string {
  if (state === "done") {
    const kind = (["daisy", "tulip", "poppy"] as const)[index % 3];
    return FLOWERS[kind]({ r: random(index + 1), x: 20, y: 58, h: 44, bend: [-3, 3, 2][index % 3], stem: "#1b2a98", tint: BLUE, eye: "#e9ff5e" });
  }
  if (state === "missed") return `<path d="M13 57h14" stroke="#cdd3e6" stroke-width="2.4" stroke-linecap="round"/>`;
  return sprout(20, 58, 22, "#b9c0d6", "#cdd3e6");
}
