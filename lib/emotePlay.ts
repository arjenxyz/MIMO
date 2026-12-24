/**
 * What moving emoji do when one is sent alone: it jumps out of the message and lives on the screen for some seconds.
 * Two of them find each other and play. Only movement is here, no drawing, so it can be tested.
 * Distances are pixels, times are seconds, and `y` of an actor is where its feet are.
 */
type Style = "roam" | "pace" | "dash" | "float" | "bounce" | "hop" | "stomp" | "stay" | "peek" | "rocket" | "roll" | "dance";
type Rain = {
  /** Names of THING, or "~" for confetti. */
  what: string[];
  /** Seconds between two. */
  every: number;
  /** Where they begin: anywhere low, in the sky, or at the emoji. */
  from: "low" | "sky" | "self";
  /** This many at once when it starts. */
  burst?: number;
  size?: [number, number];
};
type Act = { style: Style; rain?: Rain[]; /** The way the picture looks, when it is drawn from the side. */ looks?: 1 | -1 };

export const ACTS: Record<string, Act> = {
  "mimo-hi": { style: "roam", rain: [{ what: ["heartXS", "star"], every: 0.5, from: "self" }] },
  "mimo-love": { style: "float", rain: [{ what: ["heart", "heartS", "heartXS"], every: 0.06, from: "low", burst: 16, size: [2, 6] }] },
  "mimo-laugh": { style: "bounce", rain: [{ what: ["drop"], every: 0.25, from: "self" }] },
  "mimo-cry": { style: "stay", rain: [{ what: ["drop"], every: 0.035, from: "self" }, { what: ["drop"], every: 0.09, from: "sky", size: [2, 3] }] },
  "mimo-angry": { style: "stomp", rain: [{ what: ["puff"], every: 0.18, from: "self", size: [2, 4] }] },
  "mimo-sleep": { style: "float", rain: [{ what: ["z", "zS"], every: 0.3, from: "self", size: [2, 5] }] },
  "mimo-party": { style: "hop", rain: [{ what: ["~"], every: 0.02, from: "sky", burst: 50, size: [5, 9] }] },
  "mimo-cool": { style: "pace", rain: [{ what: ["spark"], every: 0.16, from: "self", size: [2, 4] }] },
  "mimo-think": { style: "pace", rain: [{ what: ["ask"], every: 0.4, from: "self", size: [2, 4] }] },
  "mimo-wow": { style: "bounce", rain: [{ what: ["star", "bang"], every: 0.12, from: "self", burst: 14, size: [2, 4] }] },
  "mimo-read": { style: "stay", rain: [{ what: ["A", "B", "C"], every: 0.14, from: "self", size: [3, 6] }] },
  "mimo-fire": { style: "dash", rain: [{ what: ["~fire"], every: 0.012, from: "self", size: [6, 14] }] },
  "mimo-yes": { style: "hop", rain: [{ what: ["tick"], every: 0.25, from: "self", burst: 8, size: [2, 4] }] },
  "mimo-no": { style: "stomp", rain: [{ what: ["cross"], every: 0.25, from: "self", burst: 8, size: [2, 4] }] },
  "mimo-coffee": { style: "stay", rain: [{ what: ["puff"], every: 0.2, from: "self", size: [2, 4] }, { what: ["heartXS"], every: 0.6, from: "self" }] },
  "mimo-dance": { style: "dance", rain: [{ what: ["note", "notes"], every: 0.12, from: "low", size: [2, 5] }] },
  "frog-yum": { style: "hop", rain: [{ what: ["fly"], every: 0.3, from: "low", size: [2, 4] }] },
  "frog-shy": { style: "peek", rain: [{ what: ["heartXS", "heartS"], every: 0.35, from: "self" }] },
  "frog-rain": { style: "hop", rain: [{ what: ["drop"], every: 0.016, from: "sky", size: [2, 4] }] },
  "frog-music": { style: "dance", rain: [{ what: ["note", "notes"], every: 0.1, from: "self", size: [2, 5] }] },
  "duck-run": { style: "dash", looks: 1, rain: [{ what: ["puff"], every: 0.07, from: "self", size: [1, 3] }] },
  "duck-snack": { style: "roam", rain: [{ what: ["bread"], every: 0.35, from: "sky", size: [2, 4] }] },
  "snail-fast": { style: "rocket", looks: -1, rain: [{ what: ["~fire"], every: 0.014, from: "self", size: [6, 14] }] },
  "snail-peek": { style: "roll", rain: [{ what: ["leaf"], every: 0.4, from: "sky" }] },
};

export type Actor = {
  id: number;
  code: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  /** Up from the feet: small hops while it walks. */
  lift: number;
  /** Turned, in radians, and which way it goes. */
  rot: number;
  dir: 1 | -1;
  /** From 0 (just out of the message) to 1. */
  grow: number;
  /** One fixed picture instead of the moving ones. */
  frame: number | null;
  until: number;
  leaving: boolean;
  games: number;
  busy: boolean;
  goal: { x: number; y: number } | null;
  wait: number;
  /** A shy one that has left the middle. */
  shy: boolean;
  due: number[];
};
/** A small thing that flies: a heart, a drop, a piece of confetti. */
export type Bit = { what: string; x: number; y: number; vx: number; vy: number; g: number; age: number; life: number; size: number; sway: number; color: number };
export type GameKind = "ball" | "tag" | "hug" | "dance" | "ride";
export type Game = { kind: GameKind; a: Actor; b: Actor; t: number; on: boolean; count: number; cool: number; ball: { x: number; y: number } | null; mid: number };
export type World = { w: number; h: number; floor: number; size: number; actors: Actor[]; bits: Bit[]; games: Game[]; rng: () => number; ids: number };

export const MOST_ACTORS = 4;
const MOST_BITS = 220;
const LIFE = 7;
const GRAVITY = 1900;

/** The same seed gives the same show, so everyone in the channel sees nearly the same. */
export function seeded(seed: number): () => number {
  let s = (seed ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const newWorld = (w: number, h: number, floor: number, size: number, seed: number): World => ({ w, h, floor, size, actors: [], bits: [], games: [], rng: seeded(seed), ids: 0 });
export const isOver = (o: World) => !o.actors.length && !o.bits.length;

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const between = (o: World, a: number, b: number) => a + o.rng() * (b - a);
const pickOf = <T>(o: World, list: readonly T[]) => list[Math.floor(o.rng() * list.length)];
const side = (o: World, x: number) => clamp(x, o.size / 2, o.w - o.size / 2);

/** One more emoji jumps out at this place. A full screen lets nobody in. */
export function enter(o: World, code: string, x: number, y: number): Actor | null {
  if (!ACTS[code] || o.actors.length >= MOST_ACTORS) return null;
  const a: Actor = {
    id: ++o.ids, code, x: side(o, x), y: clamp(y, o.size, o.floor), vx: between(o, 60, 220) * (x > o.w / 2 ? -1 : 1), vy: -between(o, 520, 700),
    age: 0, lift: 0, rot: 0, dir: x > o.w / 2 ? -1 : 1, grow: 0, frame: null, until: LIFE, leaving: false, games: 0, busy: false, goal: null, wait: 0, shy: false, due: [],
  };
  o.actors.push(a);
  for (const r of ACTS[code].rain ?? []) for (let i = 0; i < (r.burst ?? 0); i++) bit(o, r, a, true);
  return a;
}

function bit(o: World, r: Rain, a: Actor, burst = false) {
  if (o.bits.length >= MOST_BITS) return;
  const what = pickOf(o, r.what);
  const size = between(o, ...(r.size ?? [2, 3]));
  const b: Bit = { what, x: 0, y: 0, vx: 0, vy: 0, g: 0, age: 0, life: 1, size, sway: between(o, 0, 6.28), color: Math.floor(o.rng() * 6) };
  if (what === "~fire") Object.assign(b, { x: a.x - a.dir * o.size * 0.3 + between(o, -12, 12), y: a.y - o.size * between(o, 0.15, 0.6), vx: -a.vx * 0.08, vy: -between(o, 30, 120), life: between(o, 0.35, 0.8) });
  else if (r.from === "sky") Object.assign(b, { x: between(o, 0, o.w), y: burst ? between(o, 0, o.h * 0.5) : -20, vx: between(o, -20, 20), vy: what === "drop" ? between(o, 620, 820) : between(o, 130, 260), life: 6 });
  else if (r.from === "low") Object.assign(b, { x: between(o, 0, o.w), y: burst ? between(o, o.h * 0.3, o.h) : o.h + 20, vy: -between(o, 150, 330), life: between(o, 2, 4) });
  else {
    const turn = between(o, -Math.PI, 0);
    const fast = burst ? between(o, 220, 460) : between(o, 60, 150);
    const heavy = what === "drop" || what === "crumb";
    Object.assign(b, { x: a.x + between(o, -0.35, 0.35) * o.size, y: a.y - o.size * between(o, 0.45, 0.9), vx: Math.cos(turn) * fast, vy: Math.sin(turn) * fast - (heavy ? 160 : 0), g: heavy ? 900 : 0, life: burst ? 1.4 : between(o, 0.8, 1.6) });
  }
  o.bits.push(b);
}
const shower = (o: World, a: Actor, what: string[], n: number) => {
  for (let i = 0; i < n; i++) bit(o, { what, every: 1, from: "self", size: [2, 4] }, a, true);
};

/** Falls, and says if it stands on the floor. */
function fall(o: World, a: Actor, dt: number) {
  a.vy += GRAVITY * dt;
  a.x += a.vx * dt;
  a.y += a.vy * dt;
  if (a.x < o.size / 2 || a.x > o.w - o.size / 2) {
    a.x = side(o, a.x);
    a.vx *= -1;
  }
  if (a.y < o.floor) return false;
  a.y = o.floor;
  a.vy = 0;
  return true;
}
/** Runs to a place; true when it is there. */
function go(a: Actor, x: number, y: number, speed: number, dt: number, hops = true) {
  const dx = x - a.x;
  const dy = y - a.y;
  const far = Math.hypot(dx, dy);
  const step = speed * dt;
  if (Math.abs(dx) > 2) a.dir = dx > 0 ? 1 : -1;
  a.lift = hops ? Math.abs(Math.sin(a.age * 11)) * 12 : 0;
  if (far <= step) {
    a.x = x;
    a.y = y;
    a.vx = a.vy = a.lift = 0;
    return true;
  }
  a.vx = (dx / far) * speed;
  a.vy = (dy / far) * speed;
  a.x += a.vx * dt;
  a.y += a.vy * dt;
  return false;
}
/** Turns softly to its goal, so it makes curves. */
function fly(a: Actor, to: { x: number; y: number }, speed: number, dt: number) {
  const far = Math.hypot(to.x - a.x, to.y - a.y) || 1;
  const k = Math.min(1, dt * 5);
  a.vx += (((to.x - a.x) / far) * speed - a.vx) * k;
  a.vy += (((to.y - a.y) / far) * speed - a.vy) * k;
  a.x += a.vx * dt;
  a.y += a.vy * dt;
  if (Math.abs(a.vx) > 25) a.dir = a.vx > 0 ? 1 : -1;
  return far;
}
const anywhere = (o: World) => ({ x: between(o, o.size * 0.6, o.w - o.size * 0.6), y: between(o, o.size * 1.1, o.floor) });

function live(o: World, a: Actor, dt: number) {
  const { style } = ACTS[a.code];
  const air = style === "dash" || style === "float" || style === "rocket" || style === "peek";
  // First it jumps out of the message.
  if (a.goal === null && a.age < (air ? 0.55 : 3)) {
    const down = fall(o, a, dt);
    if (air ? a.age < 0.5 : !down) return;
    a.goal = style === "roam" || style === "pace" ? { x: side(o, a.x + between(o, -200, 200)), y: o.floor } : anywhere(o);
    if (style === "bounce") a.vx = 260 * a.dir;
    if (style === "roll") a.vx = 300 * a.dir;
    if (style === "rocket") a.goal.y = between(o, o.size * 1.4, o.floor);
    if (!air) a.wait = 0.2;
  }
  a.goal ??= anywhere(o);
  a.wait -= dt;
  switch (style) {
    case "roam":
    case "pace":
      a.lift = 0;
      if (a.wait > 0) return;
      if (go(a, a.goal.x, o.floor, style === "roam" ? 230 : 110, dt, style === "roam")) {
        a.goal = { x: style === "roam" ? anywhere(o).x : side(o, a.x + (a.x > o.w / 2 ? -1 : 1) * between(o, 90, 240)), y: o.floor };
        a.wait = between(o, 0.3, 0.9);
      }
      return;
    case "dash":
      a.lift = Math.abs(Math.sin(a.age * 16)) * 8;
      if (fly(a, a.goal, clamp(o.w * 0.75, 420, 780), dt) < o.size * 0.7) a.goal = anywhere(o);
      return;
    case "float":
      a.lift = Math.sin(a.age * 2.4) * 10;
      if (fly(a, a.goal, 120, dt) < 40) a.goal = anywhere(o);
      return;
    case "bounce":
      if (fall(o, a, dt)) a.vy = -between(o, 780, clamp(Math.sqrt(2 * GRAVITY * Math.max(80, o.floor - o.size * 1.3)), 800, 1500));
      a.dir = a.vx > 0 ? 1 : -1;
      return;
    case "hop":
    case "stomp":
      if (!fall(o, a, dt)) {
        a.wait = style === "hop" ? 0.22 : 0.16;
        return;
      }
      if (a.vx && a.wait > 0) {
        a.vx = 0;
        if (style === "stomp") shower(o, a, ["puff"], 4);
      }
      if (a.wait > 0) return;
      a.dir = a.x < o.w * 0.2 ? 1 : a.x > o.w * 0.8 ? -1 : o.rng() < 0.25 ? (-a.dir as 1 | -1) : a.dir;
      a.vy = style === "hop" ? -between(o, 620, 900) : -430;
      a.vx = a.dir * (style === "hop" ? between(o, 140, 300) : 70);
      a.wait = 0.2;
      return;
    case "stay":
      a.vx = 0;
      fall(o, a, dt);
      return;
    case "dance":
      a.vx = 0;
      fall(o, a, dt);
      a.dir = Math.sin(a.age * 4) > 0 ? 1 : -1;
      a.x = side(o, a.x + Math.cos(a.age * 4) * 190 * dt);
      a.lift = Math.abs(Math.sin(a.age * 8)) * 20;
      a.rot = Math.sin(a.age * 4) * 0.14;
      return;
    case "peek": {
      // Too shy to stay: it runs out, looks in from one edge, hides, and comes again from another place.
      const turn = 2.1;
      const off = o.size * 0.6;
      if (!a.shy) {
        if (!go(a, a.x > o.w / 2 ? o.w + off : -off, a.y, 620, dt)) return;
        a.shy = true;
        a.wait = 0;
      }
      if (a.wait <= 0) {
        a.wait = turn;
        a.dir = a.dir > 0 ? -1 : 1;
        a.goal = anywhere(o);
      }
      const u = 1 - a.wait / turn;
      const out = Math.sin(Math.min(1, Math.min(u, 1 - u) * 4) * (Math.PI / 2));
      a.frame = u > 0.35 && u < 0.62 ? 9 : 4;
      a.x = a.dir > 0 ? -off + o.size * 0.85 * out : o.w + off - o.size * 0.85 * out;
      a.y = a.goal.y;
      a.rot = a.dir * 0.3 * out;
      a.vx = a.vy = 0;
      return;
    }
    case "rocket":
      race(o, a, dt);
      return;
    case "roll":
      if (a.y < o.floor - 1) return void fall(o, a, dt);
      if (a.wait <= -1.7) a.wait = 1.3;
      if (a.wait > 0) {
        // It stops and looks out.
        a.rot = 0;
        a.frame = a.wait > 0.95 ? 9 : 14;
        return;
      }
      a.frame = 8;
      a.x += a.vx * dt;
      if (a.x < o.size / 2 || a.x > o.w - o.size / 2) {
        a.x = side(o, a.x);
        a.vx *= -1;
      }
      a.dir = a.vx > 0 ? 1 : -1;
      a.rot += (a.vx / (o.size * 0.28)) * dt;
      a.y = o.floor;
  }
}
/** Straight across the screen, out on one side and back higher or lower. True each time it turns. */
function race(o: World, a: Actor, dt: number) {
  a.goal ??= anywhere(o);
  a.vx = a.dir * clamp(o.w * 0.9, 520, 1000);
  a.x += a.vx * dt;
  a.y += (a.goal.y - a.y) * Math.min(1, dt * 7);
  a.lift = Math.sin(a.age * 9) * 6;
  if (a.dir > 0 ? a.x < o.w + o.size : a.x > -o.size) return false;
  a.dir = a.dir > 0 ? -1 : 1;
  a.goal = { x: 0, y: between(o, o.size * 1.8, o.floor) };
  a.y = a.goal.y;
  return true;
}

/* ---- Two that meet ---- */
const has = (a: Actor, b: Actor, ...codes: string[]) => codes.includes(a.code) || codes.includes(b.code);
export function gameFor(o: World, a: Actor, b: Actor): GameKind {
  if (has(a, b, "snail-fast") && a.code !== b.code) return "ride";
  if (has(a, b, "mimo-love", "mimo-cry", "frog-shy")) return "hug";
  if (has(a, b, "mimo-dance", "frog-music", "mimo-party")) return "dance";
  if (has(a, b, "duck-run", "mimo-angry", "mimo-fire")) return "tag";
  return pickOf(o, ["ball", "tag", "ball", "dance", "hug"] as const);
}
function meet(o: World) {
  const free = o.actors.filter((a) => !a.busy && !a.leaving && a.age > 1.8);
  const a = free.find((x) => !x.games);
  const b = a && free.find((x) => x !== a && x.games < 2);
  if (!a || !b) return;
  for (const x of [a, b]) Object.assign(x, { busy: true, games: x.games + 1, rot: 0, frame: null, lift: 0 });
  const mid = clamp((a.x + b.x) / 2, Math.min(o.w / 2, o.size * 1.8), Math.max(o.w / 2, o.w - o.size * 1.8));
  o.games.push({ kind: gameFor(o, a, b), a: a.x <= b.x ? a : b, b: a.x <= b.x ? b : a, t: 0, on: false, count: 0, cool: 0, ball: null, mid });
}
/** True while they still play. */
function play(o: World, g: Game, dt: number): boolean {
  const { a, b } = g;
  const run = 520;
  const face = () => {
    a.dir = 1;
    b.dir = -1;
  };
  if (g.on) g.t += dt;
  g.cool -= dt;
  if (g.kind === "ball") {
    const d = clamp(o.w * 0.26, o.size * 0.95, 220);
    if (!g.on) {
      const one = go(a, g.mid - d, o.floor, run, dt);
      const two = go(b, g.mid + d, o.floor, run, dt);
      if (!one || !two) return true;
      face();
      g.on = true;
    }
    const time = 0.62;
    const n = Math.floor(g.t / time);
    const u = (g.t % time) / time;
    if (n > g.count) {
      g.count = n;
      o.bits.push({ what: "star", x: n % 2 ? b.x : a.x, y: o.floor - o.size * 0.95, vx: 0, vy: -80, g: 0, age: 0, life: 0.5, size: 2, sway: 0, color: 0 });
    }
    if (n >= 8) return false;
    const [from, to] = n % 2 ? [b, a] : [a, b];
    g.ball = { x: from.x + (to.x - from.x) * u, y: o.floor - o.size * 0.85 - Math.sin(u * Math.PI) * clamp(o.h * 0.22, 70, 170) };
    // The one who gets the ball jumps to it.
    from.lift = Math.max(0, Math.sin((0.3 - u) * 5)) * 18;
    to.lift = u > 0.7 ? Math.sin(((u - 0.7) / 0.3) * (Math.PI / 2)) * 18 : 0;
    return true;
  }
  if (g.kind === "tag") {
    g.on = true;
    const [it, away] = g.count % 2 ? [b, a] : [a, b];
    away.goal ??= anywhere(o);
    if (fly(away, away.goal, 430, dt) < o.size * 0.6) away.goal = anywhere(o);
    fly(it, away, g.cool > 0 ? 120 : 640, dt);
    for (const x of [a, b]) {
      x.lift = Math.abs(Math.sin(x.age * 14)) * 9;
      x.x = side(o, x.x);
      x.y = clamp(x.y, o.size, o.floor);
    }
    if (g.cool <= 0 && Math.hypot(it.x - away.x, it.y - away.y) < o.size * 0.7) {
      shower(o, away, ["star", "bang"], 7);
      g.count++;
      g.cool = 0.8;
      it.goal = anywhere(o);
    }
    return g.t < 5.5;
  }
  if (g.kind === "hug" || g.kind === "dance") {
    const d = o.size * (g.kind === "hug" ? 0.4 : 0.62);
    if (!g.on) {
      const one = go(a, g.mid - d, o.floor, run, dt);
      const two = go(b, g.mid + d, o.floor, run, dt);
      if (!one || !two) return true;
      g.on = true;
      face();
      shower(o, a, g.kind === "hug" ? ["heart", "heartS"] : ["star", "note"], 8);
    }
    const hop = Math.abs(Math.sin(g.t * 6.5));
    a.lift = hop * 20;
    b.lift = g.kind === "hug" ? hop * 20 : (1 - hop) * 20;
    if (g.kind === "hug") {
      a.rot = 0.1;
      b.rot = -0.1;
    } else {
      // Round and round: they change places.
      a.x = g.mid - Math.cos(g.t * 3.2) * d;
      b.x = g.mid + Math.cos(g.t * 3.2) * d;
      a.rot = Math.sin(g.t * 6.5) * 0.16;
      b.rot = -a.rot;
    }
    if (g.cool <= 0) {
      bit(o, { what: g.kind === "hug" ? ["heart", "heartS", "heartXS"] : ["note", "notes", "star"], every: 1, from: "self", size: [2, 5] }, o.rng() < 0.5 ? a : b);
      g.cool = 0.07;
    }
    return g.t < (g.kind === "hug" ? 2.8 : 3.93);
  }
  // A ride on the rocket of the snail.
  const [snail, guest] = a.code === "snail-fast" ? [a, b] : [b, a];
  if (!g.on) {
    const one = go(snail, g.mid, o.floor, run, dt);
    const two = go(guest, g.mid, o.floor - o.size * 0.72, run, dt);
    if (!one || !two) return true;
    g.on = true;
    snail.goal = { x: 0, y: o.floor };
    shower(o, guest, ["star", "bang"], 8);
  }
  if (race(o, snail, dt)) g.count++;
  guest.x = snail.x - snail.dir * o.size * 0.12;
  guest.y = snail.y - o.size * 0.72;
  guest.dir = snail.dir;
  guest.lift = snail.lift;
  guest.rot = -snail.dir * 0.12;
  if (g.cool <= 0) {
    bit(o, o.rng() < 0.85 ? { what: ["~fire"], every: 1, from: "self", size: [5, 11] } : { what: ["star"], every: 1, from: "self", size: [2, 3] }, snail);
    g.cool = 0.03;
  }
  return g.count < 3 || Math.abs(snail.x - o.w / 2) > o.w * 0.2;
}

export function step(o: World, dt: number) {
  meet(o);
  o.games = o.games.filter((g) => {
    if (play(o, g, dt)) return true;
    for (const x of [g.a, g.b]) {
      Object.assign(x, { busy: false, rot: 0, lift: 0, vx: 0, vy: 0, wait: 0.7, shy: false, goal: { x: x.x, y: x.y }, until: Math.max(x.age + 1, Math.min(x.until, x.age + 1.4)) });
      shower(o, x, ["heartS", "star"], 6);
    }
    return false;
  });
  // Somebody new who can still play is worth waiting for.
  const newcomer = o.actors.some((a) => !a.games && !a.leaving && a.age < 1.9);
  for (const a of o.actors) {
    a.age += dt;
    a.grow = Math.min(1, a.age / 0.3);
    const act = ACTS[a.code];
    if (!a.busy && !a.leaving && a.age > a.until && !(newcomer && a.games < 2 && o.actors.length > 1)) {
      a.leaving = true;
      a.frame = null;
      a.dir = a.x > o.w / 2 ? 1 : -1;
      a.rot = 0;
    }
    if (a.leaving) go(a, a.dir > 0 ? o.w + o.size * 2 : -o.size * 2, act.style === "float" ? a.y - 40 : Math.min(o.floor, a.y + 6), clamp(o.w * 0.6, 380, 700), dt);
    else if (!a.busy) live(o, a, dt);
    (act.rain ?? []).forEach((r, i) => {
      if (a.leaving || a.age > a.until - 0.8 || (a.busy && r.from !== "self")) return;
      a.due[i] = (a.due[i] ?? 0.25) - dt;
      while (a.due[i] <= 0) {
        a.due[i] += r.every;
        bit(o, r, a);
      }
    });
  }
  o.actors = o.actors.filter((a) => !a.leaving || (a.x > -o.size && a.x < o.w + o.size));
  for (const b of o.bits) {
    b.age += dt;
    b.vy += b.g * dt;
    b.x += (b.vx + Math.sin(b.age * 3 + b.sway) * (b.what === "drop" ? 0 : 26)) * dt;
    b.y += b.vy * dt;
  }
  o.bits = o.bits.filter((b) => b.age < b.life && b.y < o.h + 40 && b.y > -80);
}
