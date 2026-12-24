/**
 * The pictures of the moving emoji: Mimo and the friends from the pond. Their names are in emoteNames.ts.
 */
import { duck, frog, hand, mimo, sheet, snail, thing, type Sheet } from "./emoteArt";

export type Emote = { code: string; /** Milliseconds for one picture. */ ms: number; frames: number; draw: (t: number) => Sheet };

const wave = (t: number, n: number, size = 1) => Math.round(Math.sin((t / n) * Math.PI * 2) * size);
/** A number that looks random but is always the same for the same i. */
const luck = (i: number, k = 1) => (((Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1) + 1) % 1;
const make = (code: string, frames: number, ms: number, draw: (p: Sheet, t: number) => void): Emote => ({
  code,
  frames,
  ms,
  draw: (t) => {
    const p = sheet();
    draw(p, t % frames);
    return p;
  },
});

/** Three tongues of fire that go up and down in turns; each has a yellow heart. */
function flames(p: Sheet, t: number, base = 32) {
  const tongues = [[4, 17, 0], [10, 25, 3], [16, 30, 6], [22, 26, 1], [28, 18, 4]];
  const height = (x: number, k: number) =>
    Math.max(...tongues.map(([cx, h, at]) => (h + 2.4 * Math.sin(((t + at) / 8) * Math.PI * 2)) * k - Math.abs(x - cx - Math.sin(((t + at) / 8) * Math.PI * 2) * 0.8) * 2.5));
  const s = sheet();
  for (let x = 1; x < 31; x++)
    for (const [k, c] of [[1, "R"], [0.86, "F"], [0.6, "f"]] as const) {
      const h = Math.max(0, Math.round(height(x, k)));
      s.rect(x, base - h, 1, h, c);
    }
  s.onto(p, 0, 0, null);
  for (let i = 0; i < 4; i++) p.px([3, 11, 21, 29][i], 9 - ((t + i * 2) % 8), i % 2 ? "F" : "R");
}

export const EMOTES: Emote[] = [
  make("mimo-hi", 8, 110, (p, t) => {
    mimo(p, { x: -3, y: 1, eyes: t < 4 ? "open" : "happy", mouth: "laugh", leaf: t >> 1 });
    hand(p, 23 + [0, 1, 2, 1, 0, 1, 2, 1][t], 10 + [2, 1, 1, 0, 2, 1, 1, 0][t], "B", 6, 7);
  }),
  make("mimo-love", 10, 110, (p, t) => {
    const press = [0, 1, 1, 0, 0, 0, 1, 1, 0, 0][t];
    mimo(p, { y: 2, press, eyes: "heart", mouth: "laugh", leaf: t >> 2 });
    [[0, 0, "heart"], [24, 3, "heartS"], [2, 5, "heartS"], [25, 8, "heart"]].forEach(([x, k, n]) => {
      const u = (t + Number(k)) % 10;
      if (u < 8) thing(p, u > 5 ? "heartXS" : String(n), Number(x) + (u % 4 < 2 ? 0 : 1) + (u > 5 ? 2 : 0), 14 - u * 2);
    });
  }),
  make("mimo-laugh", 6, 80, (p, t) => {
    const up = [0, -2, -3, -2, 0, 0][t];
    mimo(p, { y: 1 + up, press: t === 0 || t === 5 ? 2 : 0, eyes: "tight", mouth: "laugh", leaf: t % 2 });
    const d = t % 3;
    thing(p, "drop", 1 - d, 14 + up + d * 2);
    thing(p, "drop", 28 + d, 14 + up + d * 2);
  }),
  make("mimo-cry", 8, 100, (p, t) => {
    mimo(p, { y: -1, x: t % 2 ? 0 : 1, press: 1, eyes: "tight", mouth: "wail", blush: false, brow: "sad" });
    const s = sheet();
    for (let y = 17; y < 30; y++)
      for (const x of [8, 22]) {
        const k = (y + 16 - t * 2) % 4;
        s.rect(x, y, 3, 1, "A").px(x + (k < 2 ? 0 : 2), y, "a");
      }
    s.round(2, 28, 28, 3, "A", [2, 0], [2]);
    for (let i = 0; i < 4; i++) s.rect(4 + ((i * 7 + t) % 24), 29, 3, 1, "a");
    s.onto(p);
  }),
  make("mimo-angry", 6, 70, (p, t) => {
    const s = t % 2 ? 1 : -1;
    mimo(p, { x: s, y: 2, skin: "mad", eyes: "open", brow: "mad", mouth: "teeth", blush: false, top: false });
    // Smoke from both sides of the head.
    for (const [x, k] of [[5, 0], [20, 3]]) {
      const u = (t + k) % 6;
      if (u < 5) thing(p, "steam", x + (x < 10 ? -u : u) , 8 - u * 2);
    }
    thing(p, "bang", 14 + s, 2 + (t % 2), "K");
  }),
  make("mimo-sleep", 16, 130, (p, t) => {
    const breath = t < 8 ? 1 : 0;
    mimo(p, { x: -2, y: 2, press: 3 + breath, eyes: "shut", mouth: breath ? "small" : "o", leaf: 0 });
    [0, 8].forEach((k, i) => {
      const u = (t + k) % 16;
      if (u < 13) thing(p, i || u < 5 ? "zS" : "z", 21 + (u >> 2) + (u % 4 < 2 ? 0 : 1), 11 - u, "W");
    });
  }),
  make("mimo-party", 12, 90, (p, t) => {
    const up = Math.abs(wave(t, 12, 3));
    mimo(p, { y: 2 - up, eyes: "happy", mouth: "grin", top: false });
    thing(p, "party", 11, 5 - up);
    hand(p, 0, 14 - up * 2, "B");
    hand(p, 27, 14 - up * 2, "B");
    for (let i = 0; i < 16; i++) p.px(Math.floor(luck(i) * 32), (Math.floor(luck(i, 2) * 32) + Math.round((t * 32) / 12)) % 32, "RfvVAP"[i % 6]).px(Math.floor(luck(i) * 32) + (t % 2), (Math.floor(luck(i, 2) * 32) + Math.round((t * 32) / 12)) % 32, "RfvVAP"[i % 6]);
  }),
  make("mimo-cool", 16, 100, (p, t) => {
    const y = Math.min(0, -14 + t * 3);
    mimo(p, { y: 1, press: t === 5 ? 1 : 0, eyes: t < 5 ? "open" : "none", mouth: t < 5 ? "flat" : "smile" });
    thing(p, "glasses", 7, 15 + y + (t === 5 ? 1 : 0), null);
    if (t > 7 && t < 12) thing(p, "spark", 23, 11 - (t % 2), null);
  }),
  make("mimo-think", 12, 140, (p, t) => {
    mimo(p, { x: -2, y: 1, eyes: "side", gaze: t < 6 ? 1 : 0, mouth: "flat", leaf: t >> 2 });
    hand(p, 9, 22 + (t % 4 < 2 ? 0 : 1), "B", 7, 5);
    thing(p, "ask", 25, 3 + wave(t, 12, 2));
  }),
  make("mimo-wow", 10, 90, (p, t) => {
    const up = t < 2 ? 0 : t < 4 ? -3 : -1 - (t % 2);
    mimo(p, { y: 2 + up, press: t < 2 ? 3 : 0, eyes: t < 2 ? "open" : "wide", mouth: t < 2 ? "flat" : "huge", leaf: t });
    if (t > 2) [[0, 4], [27, 2], [1, 24], [27, 22]].forEach(([x, y], i) => (t + i) % 3 && thing(p, "star", x, y, "K"));
  }),
  make("mimo-read", 12, 130, (p, t) => {
    mimo(p, { y: -1, eyes: "down", gaze: [-1, -1, 0, 0, 1, 1, -1, -1, 0, 0, 1, 1][t], mouth: "small", leaf: t >> 2 });
    const s = sheet();
    s.round(2, 20, 28, 10, "R", [1], [1]).rect(4, 20, 11, 8, "W").rect(17, 20, 11, 8, "W").rect(15, 20, 2, 9, "w");
    for (const y of [22, 24, 26]) s.rect(6, y, 7, 1, "q").rect(19, y, 7, 1, "q");
    // One page turns over.
    s.onto(p);
    if (t >= 9) sheet().rect([18, 14, 5][t - 9], [18, 16, 18][t - 9], [9, 3, 9][t - 9], [9, 11, 9][t - 9], "W").rect([18, 14, 5][t - 9] + 1, 21, [7, 1, 7][t - 9], 1, "q").onto(p);
    hand(p, 0, 22, "B", 4, 5);
    hand(p, 28, 22, "B", 4, 5);
  }),
  make("mimo-fire", 8, 80, (p, t) => {
    flames(p, t);
    mimo(p, { y: 1, press: t % 4 < 2 ? 3 : 4, eyes: "open", brow: "mad", mouth: "grin", top: false });
  }),
  make("mimo-yes", 10, 90, (p, t) => {
    const d = [0, 1, 3, 1, 0, 1, 3, 1, 0, 0][t];
    mimo(p, { x: -2, y: 1, press: d, eyes: "happy", mouth: "smile" });
    thing(p, "tick", 22, 2 + (t > 7 ? 1 : 0));
  }),
  make("mimo-no", 8, 80, (p, t) => {
    const g = [0, -2, -3, -2, 0, 2, 3, 2][t];
    mimo(p, { x: Math.sign(g), y: 1, gaze: g, eyes: "shut", brow: "mad", mouth: "sad", blush: false });
    thing(p, "cross", 24, 1);
  }),
  make("mimo-coffee", 14, 120, (p, t) => {
    const sip = t > 7 && t < 12;
    mimo(p, { x: -2, y: 1, eyes: sip ? "shut" : "half", mouth: sip ? "none" : "small", leaf: t >> 3 });
    thing(p, "cup", sip ? 11 : 15, sip ? 18 : 22);
    hand(p, sip ? 8 : 12, sip ? 21 : 25, "B", 5, 4);
    if (!sip) for (let i = 0; i < 6; i++) p.px(18 + (i % 3) * 2 + (((t >> 1) + i) % 2), 20 - ((t + i * 3) % 8), "w");
  }),
  make("mimo-dance", 8, 110, (p, t) => {
    const side = [-2, -1, 1, 2, 2, 1, -1, -2][t];
    mimo(p, { x: side, y: 1 - (t % 4 === 1 || t % 4 === 2 ? 2 : 0), eyes: "happy", mouth: "laugh", feet: t < 4 ? 1 : 2, leaf: t >> 1 });
    hand(p, t < 4 ? 0 : 1, t < 4 ? 9 : 19, "B");
    hand(p, t < 4 ? 26 : 27, t < 4 ? 19 : 9, "B");
    thing(p, t < 4 ? "note" : "notes", t < 4 ? 26 : 1, 1 + (t % 2), "W");
  }),
  make("frog-yum", 14, 90, (p, t) => {
    // It waits, catches the fly and is happy.
    const out = [0, 0, 0, 0, 0, 1, 2, 2, 1, 0, 0, 0, 0, 0][t];
    frog(p, { x: -3, y: 3, eyes: t > 8 ? "happy" : "open", gaze: t < 8 ? 1 : 0, mouth: out ? "o" : t > 8 ? (t % 2 ? "cat" : "small") : "wide" });
    if (out) {
      const s = sheet();
      const n = out * 7;
      for (let i = 0; i < n; i++) s.rect(13 + i, 22 - Math.round(i * 1.05), 2, 2, "r");
      s.disc(14 + n, 22 - Math.round(n * 1.05), 1, 1, "P").onto(p);
    }
    if (t < 7) thing(p, "fly", 25 + (t % 2), 5 + wave(t, 7, 2), "K");
    if (t === 7) thing(p, "fly", 25, 5);
  }),
  make("frog-shy", 12, 120, (p, t) => {
    const s = t % 6 < 3 ? 0 : 1;
    frog(p, { x: wave(t, 12), y: 2, press: 1, eyes: t < 8 ? "side" : "shut", gaze: -1, mouth: "wave" });
    p.rect(3 + wave(t, 12), 19, 6, 3, "P").rect(23 + wave(t, 12), 19, 6, 3, "P");
    hand(p, 9 + s, 25, "G", 5, 4);
    hand(p, 18 - s, 25, "G", 5, 4);
    if (t > 2 && t < 10) thing(p, "heartS", 13, 6 - (t >> 2));
  }),
  make("frog-rain", 8, 90, (p, t) => {
    for (let i = 0; i < 15; i++) {
      const x = Math.floor(luck(i, 3) * 32);
      const y = (Math.floor(luck(i, 5) * 32) + t * 4) % 32;
      p.rect(x, y, 1, 3, i % 2 ? "A" : "a");
    }
    frog(p, { y: 3, press: 2, eyes: "half", mouth: "sad", brow: "sad", blush: false });
    const s = sheet();
    s.rect(15, 5, 2, 8, "h").onto(p);
    const q = sheet();
    q.round(2, 1, 28, 7, "G", [9, 6, 3, 1], [0]).light("G", "g", "h").rect(15, 2, 2, 6, "h");
    for (const x of [4, 9, 21, 26]) q.px(x, 7, "_");
    q.onto(p);
    for (const [x, k] of [[2, 0], [28, 4]]) p.rect(x, 9 + ((t + k) % 8) * 2, 1, 2, "A");
  }),
  make("frog-music", 8, 110, (p, t) => {
    const n = [0, 1, 2, 1, 0, 1, 2, 1][t];
    frog(p, { y: 3, press: n, eyes: "shut", mouth: "wide" });
    const s = sheet();
    for (let x = 1; x < 31; x++) {
      const y = Math.round(16 - 12 * Math.sqrt(Math.max(0, 1 - ((x - 15.5) / 14.5) ** 2)));
      if (y < 13) s.rect(x, y + n, 1, x < 4 || x > 27 ? 4 : 2, "N");
    }
    s.round(0, 12 + n, 5, 9, "R", [1], [1]).round(27, 12 + n, 5, 9, "R", [1], [1]).rect(1, 14 + n, 1, 4, "r").rect(28, 14 + n, 1, 4, "r");
    s.onto(p);
    thing(p, "note", 1 + (t % 2), 6 - (t % 4), "W");
    thing(p, "notes", 26 - (t % 2), 2 + (t % 4), "W");
  }),
  make("duck-run", 6, 70, (p, t) => {
    const k = t % 2;
    for (const [y, a] of [[7, 0], [13, 3], [23, 1]]) p.rect(((a * 2 + 12 - t * 2) % 12) - 3, y, 5, 1, "q");
    duck(p, { x: 2, y: k ? -1 : 0, eyes: "wide", beak: "open", feet: k + 1, blush: false });
    hand(p, 1, k ? 14 : 18, "Y", 6, 4);
    hand(p, 27, k ? 18 : 14, "Y", 5, 4);
    thing(p, "sweat", 27 - (t % 3), 3 + (t % 3) * 2);
    if (k) p.rect(3, 29, 3, 2, "w").rect(0, 28, 2, 2, "w");
  }),
  make("duck-snack", 10, 110, (p, t) => {
    const bite = t % 5;
    duck(p, { y: 1, press: bite === 2 ? 1 : 0, eyes: bite > 2 ? "happy" : "open", beak: bite < 2 ? "open" : "shut" });
    const s = sheet();
    s.art([".iiiiiiii.", "iSSSSSSSSi", "iSSsSSSSSi", "iSSSSSsSSi", "iSSSSSSSSi", ".iiiiiiii."], 11, 22 - (bite < 2 ? 1 : 0));
    if (t > 1) s.rect(14, 20, 3, 3, "_");
    if (t > 6) s.rect(16, 20, 4, 4, "_");
    s.onto(p);
    hand(p, 6, 23, "Y", 6, 4);
    hand(p, 20, 23, "Y", 6, 4);
    if (bite > 1) for (let i = 0; i < 4; i++) p.px(10 + i * 4, 28 + ((bite + i) % 3), "i");
  }),
  make("snail-fast", 6, 70, (p, t) => {
    for (const [y, a] of [[3, 0], [11, 5], [30, 2]]) p.rect(33 - ((a * 6 + t * 6) % 36), y, 7, 1, "q");
    // A rocket is tied to its shell.
    const f = sheet();
    f.round(26, 5, 4 + (t % 3), 4, "F", [1], [1]).rect(26, 6, 2 + (t % 2), 2, "f").onto(p, 0, t % 2, null);
    const s = sheet();
    s.round(14, 4, 12, 6, "W", [1], [1]).rect(14, 8, 12, 1, "w").rect(12, 5, 2, 4, "R").rect(11, 6, 1, 2, "R").rect(17, 6, 3, 2, "A").rect(23, 2, 3, 2, "R").rect(23, 10, 3, 1, "R");
    snail(p, { x: -1 + (t % 2), y: 2, stalk: t % 2, mouth: "o" });
    s.onto(p, 1, t % 2);
  }),
  make("snail-peek", 18, 100, (p, t) => {
    const hide = [0, 0, 0, 0, 2, 4, 6, 6, 6, 6, 6, 6, 6, 5, 4, 3, 1, 0][t];
    const jump = t === 7 || t === 9 ? -1 : 0;
    snail(p, { y: 1 + jump, hide, eyes: t === 2 ? "shut" : "open", mouth: t < 4 ? "o" : "small", stalk: t > 13 ? 1 : 0 });
    if (t < 4) thing(p, "bang", 1, 0);
    if (hide === 6) {
      // Two eyes look out of the dark door of the shell.
      sheet().disc(18, 21, 4, 3, "K").onto(p, 0, jump);
      const look = t > 9 ? 1 : 0;
      if (t !== 8) sheet().rect(15, 20, 3, 3, "W").rect(19, 20, 3, 3, "W").rect(15 + look, 21, 2, 2, "K").rect(19 + look, 21, 2, 2, "K").onto(p, 0, jump, null);
    }
  }),
];

const BY_CODE = new Map(EMOTES.map((e) => [e.code, e]));
export const emoteOf = (code: string) => BY_CODE.get(code);
