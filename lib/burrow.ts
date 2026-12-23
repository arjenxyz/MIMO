import { LOOKS, type Sky } from "./meadow";

/**
 * Mimo's home under the meadow, drawn as SVG text: a band of soil, then a warm room with a
 * shelf, a lamp and a bed, and on a wide page a store room for seeds. Only numbers and the
 * colours below go into this text.
 */
export type Burrow = {
  svg: string;
  /** Where Mimo stands (x is its middle), and where it sleeps. */
  stand: { x: number; y: number };
  bed: { x: number; y: number };
};

const n = (v: number) => String(Math.round(v * 10) / 10);

/** A line of soil from edge to edge, filled down to the bottom. */
function layer(w: number, h: number, y: number, tall: number, phase: number, fill: string) {
  let d = `M0 ${n(h)}`;
  for (let x = 0; x <= w + 16; x += 16) d += `L${x} ${n(y + tall * Math.sin(x / 120 + phase) + tall * 0.4 * Math.sin(x / 47 + phase * 2))}`;
  return `<path d="${d}V${n(h)}Z" fill="${fill}"/>`;
}

/** A dug-out room with a flat floor; `grow` makes the same shape a little bigger or smaller. */
function room(l: number, r: number, floor: number, tall: number, grow: number, fill: string) {
  const a = l - grow;
  const b = r + grow;
  const t = floor - tall - grow;
  const c = Math.min((b - a) / 2, tall * 0.95);
  const h = floor - t;
  return `<path d="M${n(a)} ${n(floor)}C${n(a - h * 0.1)} ${n(floor - h * 0.62)} ${n(a + c * 0.36)} ${n(t)} ${n(a + c)} ${n(t)}L${n(b - c)} ${n(t)}C${n(b - c * 0.36)} ${n(t)} ${n(b + h * 0.1)} ${n(floor - h * 0.58)} ${n(b)} ${n(floor)}Z" fill="${fill}"/>`;
}

const at = (x: number, y: number, s: number, inner: string) => `<g transform="translate(${n(x)} ${n(y)}) scale(${Math.round(s * 100) / 100})">${inner}</g>`;

function shelf() {
  const books: [string, number, number][] = [
    ["#2b44d6", 11, 38],
    ["#ffffff", 9, 32],
    ["#e9ff5e", 12, 42],
    ["#1d30ae", 10, 35],
    ["#a9b7ff", 11, 40],
    ["#c04c3c", 9, 30],
  ];
  let x = -52;
  let out = "";
  for (const [fill, w, h] of books) {
    out += `<rect x="${x}" y="${-h}" width="${w}" height="${h}" rx="2" fill="${fill}"/><rect x="${x + 2.5}" y="${-h + 6}" width="${w - 5}" height="2.4" fill="#0b1f66" opacity=".25"/>`;
    x += w + 1.5;
  }
  out += `<path d="M20 0L31-34 40-31 30 0Z" fill="#fff"/><path d="M20 0L31-34 34-33 23.5 0Z" fill="#d5dcff"/>`;
  // A small plant in a pot at the end of the row.
  out += `<path d="M44-15h18l-3 15H47Z" fill="#2b44d6"/><path d="M53-15V-28" stroke="#5f7d1f" stroke-width="2.4"/><path d="M53-24C41-38 38-32 39-28 44-23 49-22 53-24ZM53-26C62-42 68-36 67-31 63-26 57-24 53-26Z" fill="#a5bc2a"/>`;
  return out + `<rect x="-60" width="128" height="8" rx="4" fill="#c04c3c"/><path d="M-44 8v10l10-10ZM52 8v10L42 8Z" fill="#c04c3c"/>`;
}

function lamp(drop: number, floor: number) {
  return (
    `<path d="M-24 ${drop}L-70 ${floor}H70L24 ${drop}Z" fill="#e9ff5e" opacity=".34"/><ellipse cy="${floor}" rx="70" ry="5" fill="#e9ff5e" opacity=".5"/>` +
    `<path d="M0 0V${drop - 22}" stroke="#c04c3c" stroke-width="3.5"/><circle cy="${drop}" r="9" fill="#e9ff5e"/><path d="M-27 ${drop}a27 23 0 0 1 54 0Z" fill="#2b44d6"/><path d="M8 ${drop - 21.5}a27 23 0 0 1 19 21.500H12Z" fill="#1d30ae"/>`
  );
}

const BED =
  `<rect x="-76" y="-46" width="11" height="46" rx="5.5" fill="#1d30ae"/><rect x="66" y="-60" width="11" height="60" rx="5.5" fill="#1d30ae"/>` +
  `<rect x="-70" y="-26" width="140" height="19" rx="6" fill="#2b44d6"/><rect x="-66" y="-36" width="132" height="14" rx="7" fill="#fff"/>` +
  `<path d="M-66-33a6 6 0 0 1 6-6H22V-17H-66Z" fill="#e9ff5e"/><path d="M12-39H22V-17H12Z" fill="#c4db3b"/><rect x="28" y="-47" width="38" height="17" rx="8.5" fill="#fff"/><path d="M30-36a8.5 8.5 0 0 0 7 6h22a8.5 8.5 0 0 0 7-6Z" fill="#d5dcff"/>`;

/** A picture of one flower on the wall. */
const PICTURE = `<rect x="-22" y="-27" width="44" height="54" rx="5" fill="#c04c3c"/><rect x="-17" y="-22" width="34" height="44" rx="2" fill="#bcdcff"/><path d="M-17 12Q0 4 17 10V22H-17Z" fill="#5682f2"/><path d="M0 16V-4" stroke="#0b1f66" stroke-width="2"/><path d="M0-1C-11-2-10-14-8-17-4-15-1-9 0-1ZM0-1C11-2 10-14 8-17 4-15 1-9 0-1Z" fill="#ff8a70"/><path d="M0-1C-4-7-3-13 0-18 3-13 4-7 0-1Z" fill="#e0634e"/>`;

const TABLE = `<path d="M-26-30L-31 0M26-30L31 0" stroke="#c04c3c" stroke-width="6" stroke-linecap="round"/><rect x="-40" y="-37" width="80" height="9" rx="4.5" fill="#e0634e"/><path d="M-24-37C-17-43-8-42-3-38 2-42 11-43 18-37Z" fill="#fff"/><path d="M-3-38V-37" stroke="#a9b7ff" stroke-width="2"/><path d="M24-51h11v10a4 4 0 0 1-4 4h-3a4 4 0 0 1-4-4Z" fill="#2b44d6"/><path d="M35-48q6 1 0 7" fill="none" stroke="#2b44d6" stroke-width="2.5"/>`;

/** Jars and a sack with seeds, for new words. */
const STORE =
  `<rect x="-52" y="-62" width="104" height="7" rx="3.5" fill="#c04c3c"/>` +
  [
    [-36, "#e9ff5e"],
    [-6, "#ffffff"],
    [24, "#a9b7ff"],
  ]
    .map(
      ([x, c]) =>
        `<rect x="${x}" y="-90" width="22" height="28" rx="6" fill="#dbe6ff"/><path d="M${x}-76h22v8a6 6 0 0 1-6 6h-10a6 6 0 0 1-6-6Z" fill="${c}"/><rect x="${Number(x) + 2}" y="-95" width="18" height="7" rx="2" fill="#2b44d6"/>`,
    )
    .join("") +
  `<path d="M-40 0C-52-14-44-32-30-36L-34-44H-10L-14-36C0-32 6-14-4 0Z" fill="#c9d2ff"/><path d="M-14-36C0-32 6-14-4 0H-16C-8-12-10-28-20-36Z" fill="#a9b7ff"/><path d="M-32-38h20" stroke="#2b44d6" stroke-width="3" stroke-linecap="round"/><path d="M-22-12V-22M-22-19c-7-6-9-3-8-1 2 2 5 2 8 1ZM-22-20c6-6 9-3 8-1-2 2-5 3-8 1Z" fill="#7d9b2f" stroke="#7d9b2f" stroke-width="1.5"/>` +
  `<path d="M16-24h28l-4 24H20Z" fill="#2b44d6"/><path d="M34-24h10l-4 24h-8Z" fill="#1d30ae"/><path d="M30-24V-34" stroke="#5f7d1f" stroke-width="3"/><path d="M30-31C16-44 13-38 14-34 20-28 25-28 30-31ZM30-33C40-46 47-40 45-36 41-31 35-30 30-33Z" fill="#a5bc2a"/>`;

const stone = (x: number, y: number, s: number, a: string, b: string) =>
  `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(s * 1.5)}" ry="${s}" fill="${a}"/><ellipse cx="${n(x - s * 0.4)}" cy="${n(y - s * 0.35)}" rx="${n(s * 0.7)}" ry="${n(s * 0.28)}" fill="${b}"/>`;

/** The book worm in the soil, with its glasses. */
const WORM = `<path d="M-46 6C-34-10-24 14-10 2-2-6 2-10 12-8" fill="none" stroke="#ff9db0" stroke-width="13" stroke-linecap="round"/><path d="M-38 4l3 8M-25 2l2 9M-12-2l4 8" stroke="#e0798e" stroke-width="2.4" stroke-linecap="round"/><circle cx="8" cy="-10" r="5.5" fill="#fff" stroke="#080c34" stroke-width="2.2"/><circle cx="20" cy="-9" r="5.5" fill="#fff" stroke="#080c34" stroke-width="2.2"/><circle cx="9.5" cy="-9.5" r="2" fill="#080c34"/><circle cx="21" cy="-8.5" r="2" fill="#080c34"/>`;

export function drawBurrow({ width: w, height: h, sky }: { width: number; height: number; sky: Sky }): Burrow {
  const look = LOOKS[sky];
  const [, mid, deep] = look.stems;
  const wide = w >= 900;
  const floor = h - 12;
  const tall = wide ? 178 : 146;
  const l = wide ? w * 0.075 : Math.max(26, w * 0.06);
  const r = wide ? w * 0.7 : w - l;
  const band = floor - tall - 74;
  const hollow = "#060a2c";

  let svg = layer(w, h, Math.max(14, band), 8, 2, mid) + layer(w, h, Math.max(58, band + 66), 9, 0.4, deep);
  const pebbles: [number, number, number][] = wide
    ? [
        [0.03, 32, 8],
        [0.3, 26, 10],
        [0.325, 36, 6],
        [0.54, 30, 7],
        [0.93, 26, 11],
        [0.905, 38, 6],
      ]
    : [
        [0.1, 30, 7],
        [0.62, 26, 6],
        [0.93, 32, 8],
      ];
  for (const [x, y, s] of pebbles) svg += stone(w * x, Math.max(14, band) + y, s, look.hills[2], look.hills[1]);
  if (w >= 340) svg += at(w * (wide ? 0.76 : 0.4), Math.max(14, band) + (wide ? 36 : 34), wide ? 1 : 0.8, WORM);

  if (wide) {
    // The store room and the way to it.
    const sl = w * 0.775;
    const sr = w * 0.94;
    svg += room(sl, sr, floor, 122, 14, hollow) + `<rect x="${n(r - 20)}" y="${n(floor - 66)}" width="${n(sl - r + 40)}" height="66" fill="${hollow}"/>`;
    svg += room(l, r, floor, tall, 15, hollow);
    svg += `<rect x="${n(r - 24)}" y="${n(floor - 54)}" width="${n(sl - r + 48)}" height="54" fill="#e0634e"/>`;
    svg += room(sl, sr, floor, 122, 0, "#ff8a70") + room(sl + 12, sr - 12, floor, 110, 0, "#ffb09c");
    svg += at((sl + sr) / 2, floor, 1, STORE);
  } else svg += room(l, r, floor, tall, 11, hollow);
  svg += room(l, r, floor, tall, 0, "#ff8a70") + room(l + (wide ? 22 : 13), r - (wide ? 22 : 13), floor, tall - (wide ? 18 : 12), 0, "#ffb09c");

  const s = wide ? 1 : Math.min(0.95, Math.max(0.62, (r - l) / 400));
  const span = r - l;
  const lampX = l + span * (wide ? 0.47 : 0.45);
  const ceiling = floor - tall + (wide ? 16 : 10);
  const drop = wide ? 58 : 46;
  svg += at(lampX, ceiling, 1, lamp(drop, floor - ceiling));
  svg += at(l + span * (wide ? 0.21 : 0.235), floor - (wide ? 88 : 70), s, shelf());
  const bedX = l + span * (wide ? 0.82 : 0.77);
  svg += at(bedX, floor, s, BED);
  if (wide) svg += at(l + span * 0.2, floor, 1, TABLE) + at(l + span * 0.7, floor - 112, 1, PICTURE);
  else if (span > 480) svg += at(l + span * 0.2, floor, 0.9, TABLE);

  const end = wide ? w * 0.94 + 24 : r + 14;
  svg += `<rect x="${n(l - (wide ? 24 : 14))}" y="${n(floor)}" width="${n(end - l + (wide ? 24 : 14))}" height="12" rx="6" fill="#e0634e"/><rect x="${n(l - (wide ? 24 : 14))}" y="${n(floor)}" width="${n(end - l + (wide ? 24 : 14))}" height="5" rx="2.5" fill="#ff8a70"/>`;
  return { svg, stand: { x: lampX, y: floor }, bed: { x: bedX - 14 * s, y: floor - 37 * s } };
}
