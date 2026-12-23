import { LOOKS, type Sky } from "./meadow";

/**
 * The end of the home page in pixel art: Mimo's home, a flower pot turned upside down, with its
 * garden above and the soil below. All sizes are in big pixels. `dot` fills one box of them.
 */
export type Dot = (x: number, y: number, w: number, h: number, color: string) => void;

/** Height of the picture and of the ground line, in big pixels. */
export const GARDEN_H = 88;
export const GROUND = 46;

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const LETTERS: Record<string, string[]> = {
  A: [".#.", "#.#", "###", "#.#", "#.#"],
  B: ["##.", "#.#", "##.", "#.#", "##."],
  C: [".##", "#..", "#..", "#..", ".##"],
  I: ["###", ".#.", ".#.", ".#.", "###"],
  M: ["#...#", "##.##", "#.#.#", "#...#", "#...#"],
  O: ["###", "#.#", "#.#", "#.#", "###"],
  Z: ["###", "..#", ".#.", "#..", "###"],
};

const FLOWERS: string[][] = [
  ["C.C.C", "CCCCC", ".CEC.", "..G..", "G.G..", ".GG.G", "..GG.", "..G.."],
  [".W.W.", "WWYWW", ".WYW.", "W.G.W", "..G..", "G.G..", ".GG..", "..G.."],
  ["..L..", ".LLL.", ".LYL.", ".LLL.", "..G..", "..G.G", "..GG.", "..G.."],
  [".C...", "CYC..", ".C...", ".G...", ".GG..", ".G..."],
  [".W...", "WYW..", ".W...", ".G...", "GG...", ".G..."],
];
const FLOWER_INK: Record<string, string> = { C: "#ff8a70", E: "#e0634e", W: "#ffffff", Y: "#e9ff5e", L: "#a9b7ff", G: "#7d9b2f" };

/** Everything that stays still. It is drawn once for each size and hour. */
export function drawGarden(dot: Dot, w: number, sky: Sky) {
  const look = LOOKS[sky];
  const dark = sky === "night" || sky === "evening";
  const r = random(23);
  const sprite = (rows: string[], x: number, y: number, ink: (c: string) => string | undefined) =>
    rows.forEach((row, j) =>
      [...row].forEach((c, i) => {
        const color = c === "." ? undefined : ink(c);
        if (color) dot(x + i, y + j, 1, 1, color);
      }),
    );
  const write = (text: string, x: number, y: number, color: string) => {
    let at = x;
    for (const c of text) {
      sprite(LETTERS[c], at, y, () => color);
      at += LETTERS[c][0].length + 1;
    }
  };
  const disc = (cx: number, cy: number, rad: number, color: string) => {
    for (let y = -rad; y <= rad; y++) {
      const half = Math.floor(Math.sqrt((rad + 0.4) ** 2 - y * y));
      dot(cx - half, cy + y, half * 2 + 1, 1, color);
    }
  };

  // Sky: three colours mixed with the old checkerboard trick.
  const bands = [look.top, look.mid, look.low];
  for (let y = 0; y < GROUND; y++) {
    const t = (y / GROUND) * (bands.length - 1);
    const i = Math.min(bands.length - 2, Math.floor(t));
    dot(0, y, w, 1, bands[i]);
    for (let x = 0; x < w; x++) if ((t - i) * 16 > BAYER[y % 4][x % 4]) dot(x, y, 1, 1, bands[i + 1]);
  }
  const sunX = Math.round(w * 0.6);
  if (sky === "night") {
    disc(sunX, 13, 6, "#e9ff5e");
    // A bite out of the moon, in the colours of the sky behind it.
    for (let y = -6; y <= 6; y++)
      for (let x = -6; x <= 6; x++)
        if ((x - 4) ** 2 + (y + 3) ** 2 <= 30 && x * x + y * y <= 48) {
          const t = ((13 + y) / GROUND) * 2;
          const i = Math.min(1, Math.floor(t));
          dot(sunX + x, 13 + y, 1, 1, (t - i) * 16 > BAYER[(13 + y) % 4][(sunX + x) % 4] ? bands[i + 1] : bands[i]);
        }
  } else disc(sunX, sky === "day" ? 12 : 25, 7, "#e9ff5e");

  // Two rows of hills, in steps.
  for (let x = 0; x < w; x++) {
    const a = Math.round(33 + 4 * Math.sin(x / 17 + 1) + 2 * Math.sin(x / 7));
    dot(x, a, 1, GROUND - a, look.hills[1]);
  }
  for (let x = 0; x < w; x++) {
    const b = Math.round(39 + 3 * Math.sin(x / 13 + 4) + Math.sin(x / 5));
    dot(x, b, 1, GROUND - b, look.hills[2]);
  }

  const wide = w > 190;
  const g = GROUND;

  // Fence behind the garden.
  const fence = (from: number, to: number) => {
    const wood = dark ? "#8c9be8" : "#dfe6ff";
    const shade = dark ? "#6a7bd2" : "#b3c0f5";
    dot(from, g - 7, to - from, 1, shade);
    dot(from, g - 3, to - from, 1, shade);
    for (let x = from; x < to; x += 4) {
      dot(x, g - 9, 2, 9, wood);
      dot(x, g - 10, 1, 1, wood);
      dot(x + 1, g - 9, 1, 9, shade);
    }
  };
  fence(wide ? 66 : 57, wide ? 118 : 80);
  if (wide) fence(w - 84, w - 58);

  // Trees with bright fruit.
  const tree = (x: number, tall: number) => {
    const [light, mid, low] = dark ? ["#6d80ee", "#5467da", "#3f51bd"] : ["#bcc8ff", "#9aabff", "#7086f2"];
    dot(x - 1, g - tall, 3, tall, "#e0634e");
    dot(x + 1, g - tall, 1, tall, "#c04c3c");
    const y = g - tall - 4;
    disc(x, y, 8, low);
    disc(x - 1, y - 1, 7, mid);
    disc(x - 3, y - 4, 3, light);
    for (const [fx, fy] of [
      [-5, 1],
      [2, -5],
      [4, 2],
      [-1, 4],
    ]) {
      dot(x + fx, y + fy, 2, 2, "#e9ff5e");
      dot(x + fx + 1, y + fy + 1, 1, 1, "#a5bc2a");
    }
  };
  tree(w - 14, 12);
  if (wide) {
    tree(148, 14);
    tree(w - 34, 8);
  }

  // The home: a pot upside down.
  const hx = wide ? 26 : 18;
  for (let j = 0; j < 17; j++) {
    const half = 8 + Math.floor(j / 5);
    dot(hx - half, g - 22 + j, half * 2 + 1, 1, "#ff8a70");
    dot(hx + half - 3, g - 22 + j, 4, 1, "#e0634e");
    dot(hx - half, g - 22 + j, 2, 1, "#ffb09c");
  }
  dot(hx - 14, g - 5, 29, 5, "#e0634e");
  dot(hx - 14, g - 5, 29, 1, "#ffb09c");
  dot(hx + 11, g - 4, 4, 4, "#c04c3c");
  // Door and window.
  dot(hx - 6, g - 11, 7, 11, "#1b2a98");
  dot(hx - 5, g - 12, 5, 1, "#1b2a98");
  dot(hx - 5, g - 11, 5, 11, "#2b44d6");
  dot(hx - 1, g - 6, 1, 1, "#e9ff5e");
  dot(hx + 3, g - 15, 5, 5, "#c04c3c");
  dot(hx + 4, g - 14, 3, 3, dark ? "#e9ff5e" : "#bcdcff");
  dot(hx + 5, g - 14, 1, 3, "#c04c3c");
  // Chimney, and the sprout on the roof, the same as on Mimo's head.
  dot(hx + 4, g - 26, 3, 4, "#e0634e");
  dot(hx + 3, g - 27, 5, 1, "#ffb09c");
  sprite(["LLL..LLL", ".LLLLLL.", "...GG...", "...GG..."], hx - 7, g - 26, (c) => (c === "L" ? "#e9ff5e" : "#a5bc2a"));

  // A name board next to the door.
  const bx = hx + 18;
  dot(bx + 9, g - 5, 2, 5, "#c04c3c");
  dot(bx, g - 14, 21, 9, "#ffb09c");
  dot(bx, g - 6, 21, 1, "#e0634e");
  write("MIMO", bx + 1, g - 12, "#1b2a98");

  // Lamp.
  const lx = wide ? 126 : 86;
  dot(lx, g - 15, 1, 15, look.stems[2]);
  dot(lx - 2, g - 20, 5, 1, look.stems[2]);
  dot(lx - 1, g - 19, 3, 4, dark ? "#e9ff5e" : "#ffffff");
  if (dark)
    for (let y = -9; y <= 9; y++)
      for (let x = -9; x <= 9; x++) {
        const d = Math.hypot(x, y);
        if (d > 3 && d < 9 && (x + y) % 2 === 0 && (d < 6 || x % 2 === 0)) dot(lx + x, g - 17 + y, 1, 1, "rgba(233,255,94,.4)");
      }

  // Flowers, never in front of the door or where Mimo stands.
  const beds = wide ? [4, 62, 72, 80, 90, 99, 108, 136, 145, 158, 167, 176, w - 76, w - 67, w - 24] : [1, 62, 70, 78, w - 7];
  beds.forEach((x, i) => {
    const rows = FLOWERS[(i * 2 + 1) % FLOWERS.length];
    sprite(rows, x, g - rows.length, (c) => FLOWER_INK[c]);
  });

  // Grass on top of the soil.
  const grass = dark ? ["#a5bc2a", "#7d9b2f"] : ["#e9ff5e", "#c4db3b"];
  dot(0, g, w, 2, grass[0]);
  for (let x = 0; x < w; x++) {
    if (r() < 0.3) dot(x, g - 1, 1, 1, grass[0]);
    dot(x, g + 2, 1, 1 + Math.floor(r() * 3), grass[1]);
  }
  // Soil: darker with depth, with stones and lost letters.
  const soil = [look.stems[1], look.stems[2]];
  for (let y = g + 2; y < GARDEN_H; y++) {
    const t = Math.min(1, (y - g - 2) / 22);
    for (let x = 0; x < w; x++) {
      const speck = y < g + 6 && r() < 0.35;
      dot(x, y, 1, 1, speck || t * 16 > BAYER[y % 4][x % 4] ? soil[1] : soil[0]);
    }
  }
  for (let x = 0; x < w; x++) dot(x, g + 2, 1, 1 + Math.floor(r() * 3), grass[1]);
  const pebble = look.hills[3];
  for (let i = 0; i < w / 7; i++) {
    const x = Math.floor(r() * w);
    const y = g + 8 + Math.floor(r() * (GARDEN_H - g - 10));
    dot(x, y, 2 + Math.floor(r() * 2), 1, pebble);
    dot(x, y + 1, 2, 1, pebble);
  }
  const lost = look.hills[2];
  (wide
    ? ([
        ["A", 0.06, 68],
        ["B", 0.4, 57],
        ["C", 0.52, 71],
        ["Z", 0.66, 60],
        ["A", 0.95, 71],
      ] as const)
    : ([
        ["A", 0.04, 78],
        ["C", 0.93, 79],
      ] as const)
  ).forEach(([c, x, y]) => write(c, Math.round(w * x), y, lost));
}

/** The parts that move: letters from the chimney, stars or clouds, and a book worm in the soil. */
export function drawGardenLife(dot: Dot, w: number, sky: Sky, tick: number) {
  const wide = w > 190;
  const g = GROUND;
  const hx = wide ? 26 : 18;
  const letter = (c: string, x: number, y: number, color: string) => LETTERS[c].forEach((row, j) => [...row].forEach((p, i) => p === "#" && dot(x + i, y + j, 1, 1, color)));

  if (sky === "night" || sky === "evening") {
    const r = random(9);
    const many = sky === "night" ? w / 6 : w / 16;
    for (let i = 0; i < many; i++) {
      const x = Math.floor(r() * w);
      const y = Math.floor(r() * (sky === "night" ? 26 : 12));
      const beat = Math.floor(r() * 24);
      if (Math.abs(x - w * 0.6) < 11 && y > 3 && y < 23) continue;
      if ((tick + beat) % 24 > 3) dot(x, y, 1, 1, "#ffffff");
    }
  } else {
    const cloud = (x: number, y: number) => {
      const at = ((Math.round(x + tick / 6) + 20) % (w + 40)) - 20;
      dot(at + 3, y, 6, 1, "#ffffff");
      dot(at + 1, y + 1, 12, 2, "#ffffff");
      dot(at, y + 3, 16, 2, "#ffffff");
      dot(at + 1, y + 5, 14, 1, "#dfe6ff");
    };
    cloud(w * 0.3, 5);
    cloud(w * 0.82, 12);
    if (wide) cloud(w * 0.62, 3);
  }

  // One letter after another rises from the chimney and drifts away.
  for (let k = 0; k < 2; k++) {
    const t = (tick + k * 14) % 28;
    if (t > 18) continue;
    const c = "ABCZ"[Math.floor((tick + k * 14) / 28 + k) % 4];
    letter(c, hx + 4 + Math.round(Math.sin(t / 3) * 1.5) + Math.floor(t / 7), g - 33 - Math.floor(t * 0.7), sky === "day" ? "#ffffff" : "#d5dcff");
  }

  // The worm looks out of the soil, with glasses, and hides again.
  const phase = tick % 90;
  const up = phase < 40 ? 0 : phase < 44 ? phase - 39 : phase < 80 ? 5 : 85 - phase;
  if (up > 0) {
    const x = wide ? Math.round(w * 0.62) : 92;
    const h = Math.min(5, up) + 2;
    dot(x, g - h, 3, h, "#ff9db0");
    dot(x + 2, g - h, 1, h, "#e0798e");
    if (up > 2) {
      dot(x - 1, g - h + 1, 5, 2, "#15171e");
      dot(x - 1 + (tick % 20 < 10 ? 0 : 1), g - h + 1, 1, 1, "#ffffff");
      dot(x + 2 + (tick % 20 < 10 ? 0 : 1), g - h + 1, 1, 1, "#ffffff");
    }
    dot(x - 1, g - 1, 5, 1, "#a5bc2a");
  }
}
