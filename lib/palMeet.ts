import type { Pose } from "./pixelPal";

/**
 * Two friends meet: one comes to the other, they play a little, and it goes home again, flying or under
 * its parachute. `scene` says where both are at a moment; `join` (below) finds two that have time.
 * Everything is in the page's own pixels: x is the middle of a body, y is the line it stands on.
 */
export type Spot = { x: number; y: number };
export type Game = "ball" | "tag" | "leap";
export type Plan = { game: Game; back: "fly" | "chute"; /** The home of the one that comes. */ from: Spot; /** Where the other one was. */ was: number; /** Where they play. */ at: Spot; /** The guest stands on the right (1) or the left (-1). */ side: 1 | -1; /** How high they may go while they play. */ up: number };
export type Puppet = Spot & { act: Pose["act"]; /** Looks to the left. */ left: boolean; turn: number; chute: boolean };
export type Scene = { guest: Puppet; host: Puppet; ball: Spot | null; done: boolean };

/** Between the middles of two that stand together. */
export const GAP = 34;
const GREET = 800;
/** The jump before the parachute opens. */
export const HIGH = 110;
const PASS = 640;
const PASSES = 6;
const LEAP = 720;
const TAG = 4200;
const PLAY: Record<Game, number> = { ball: PASS * PASSES, tag: TAG, leap: LEAP * 4 };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);
/** 0 at both ends, 1 in the middle. */
const arc = (t: number) => 4 * t * (1 - t);
const trip = (a: Spot, b: Spot) => Math.max(1100, Math.min(3000, Math.hypot(a.x - b.x, a.y - b.y) * 4.5));

export function planMeeting(o: { guest: Spot; host: Spot & { left: number; right: number }; up: number; rolls: [number, number] }): Plan {
  // Room for a leap on both sides, also on a small phone.
  const free = Math.min(GAP * 2, (o.host.right - o.host.left) / 2);
  const x = Math.max(o.host.left + free, Math.min(o.host.right - free, o.host.x));
  return {
    game: (["ball", "tag", "leap"] as const)[Math.min(2, Math.floor(o.rolls[0] * 3))],
    back: o.rolls[1] < 0.6 ? "chute" : "fly",
    from: { x: o.guest.x, y: o.guest.y },
    was: o.host.x,
    at: { x, y: o.host.y },
    side: o.guest.x < o.host.x ? -1 : 1,
    up: Math.max(20, o.up),
  };
}

export function scene(p: Plan, ms: number): Scene {
  const { at, side, from } = p;
  const place = { x: at.x + side * GAP, y: at.y };
  const guest: Puppet = { ...place, act: "stand", left: side > 0, turn: 0, chute: false };
  const host: Puppet = { ...at, act: "stand", left: side < 0, turn: 0, chute: false };
  const out: Scene = { guest, host, ball: null, done: false };
  const hop = (who: Puppet, t: number, high = 12) => {
    who.y -= arc(t % 1) * Math.min(high, p.up);
    who.act = "hop";
  };

  let t = ms;
  const come = trip(from, place);
  if (t < come) {
    const k = ease(t / come);
    guest.x = mix(from.x, place.x, k);
    guest.y = mix(from.y, place.y, k) - arc(t / come) * Math.min(56, p.up);
    guest.act = "fly";
    guest.left = place.x < from.x;
    // The other one sees it and makes some room.
    const go = Math.min(1, t / Math.max(1, Math.abs(at.x - p.was) * 14));
    host.x = mix(p.was, at.x, go);
    if (go < 1) {
      host.act = "walk";
      host.left = at.x < p.was;
    }
    return out;
  }
  t -= come;
  if (t < GREET) {
    hop(guest, (t / GREET) * 2);
    hop(host, (t / GREET) * 2);
    return out;
  }
  t -= GREET;
  if (t < PLAY[p.game]) {
    if (p.game === "ball") {
      const n = Math.floor(t / PASS);
      const k = (t % PASS) / PASS;
      const [a, b] = n % 2 ? [host, guest] : [guest, host];
      const inner = (who: Puppet) => who.x + (who === guest ? -side : side) * 13;
      out.ball = { x: mix(inner(a), inner(b), k), y: at.y - 14 - arc(k) * Math.min(38, p.up) };
      // The one that threw it jumps, the other one waits for it.
      if (k < 0.45) hop(a, k / 0.45, 8);
      return out;
    }
    if (p.game === "tag") {
      // Up and down the edge: who was behind is in front after each turn.
      const a = (t / TAG) * Math.PI * 4;
      const x = at.x + (side * GAP) / 2 + Math.sin(a) * GAP * 0.9;
      const left = Math.cos(a) < 0;
      const near = GAP / 2 - 1;
      // They start and end in their own places.
      const own = Math.min(1, t / 250, (TAG - t) / 250);
      guest.x = mix(place.x, x + side * near, own);
      host.x = mix(at.x, x - side * near, own);
      for (const who of [guest, host]) {
        who.act = "walk";
        who.left = left;
      }
      return out;
    }
    // Over each other and back, one after the other.
    const n = Math.floor(t / LEAP);
    const k = Math.min(1, (t % LEAP) / (LEAP * 0.8));
    const [who, over] = n < 2 ? [guest, host] : [host, guest];
    const a = who.x;
    const b = over.x + (over.x - who.x);
    who.x = n % 2 ? mix(b, a, k) : mix(a, b, k);
    who.y -= arc(k) * Math.min(46, p.up);
    who.act = k < 1 ? "hop" : "stand";
    who.left = n % 2 ? a < b : b < a;
    who.turn = k < 1 ? (who.left ? -1 : 1) * 360 * ease(k) : 0;
    over.left = who.x < over.x;
    return out;
  }
  t -= PLAY[p.game];
  if (t < GREET) {
    hop(guest, (t / GREET) * 2);
    hop(host, (t / GREET) * 2);
    return out;
  }
  t -= GREET;
  host.left = from.x < at.x;
  guest.left = from.x < place.x;
  if (p.back === "chute") {
    const jump = 520;
    const float = trip(place, from) + 700;
    const top = { x: mix(place.x, from.x, 0.12), y: Math.min(place.y, from.y) - HIGH };
    if (t < jump) {
      const k = t / jump;
      guest.x = mix(place.x, top.x, k);
      guest.y = mix(place.y, top.y, 1 - (1 - k) * (1 - k));
      guest.act = "hop";
      return out;
    }
    if (t < jump + float) {
      const k = (t - jump) / float;
      guest.x = mix(top.x, from.x, ease(k));
      guest.y = mix(top.y, from.y, k);
      guest.act = "glide";
      guest.chute = true;
      guest.turn = Math.sin(k * 11) * 9 * Math.min(1, (1 - k) * 5);
      return out;
    }
  } else {
    const home = trip(place, from);
    if (t < home) {
      const k = ease(t / home);
      guest.x = mix(place.x, from.x, k);
      guest.y = mix(place.y, from.y, k) - arc(t / home) * Math.min(56, p.up);
      guest.act = "fly";
      return out;
    }
  }
  return { ...out, guest: { ...guest, ...from }, done: true };
}

/** One of them on the page. */
export type Actor = {
  who: "mimo" | "duck";
  /** It lives off the page and only comes to visit. */
  away: boolean;
  /** On the page now. */
  seen: () => boolean;
  /** Nobody holds it, nobody writes, and it is awake. */
  ready: () => boolean;
  /** Where it stands, and how far it can walk. */
  spot: () => Spot & { left: number; right: number };
  /** The lower right corner of the video over it: they pass behind the video, never in front. */
  roof: () => Spot | null;
  begin: () => void;
  put: (p: Puppet, ball: Spot | null, roof: Spot | null) => void;
  end: () => void;
};

const actors = new Set<Actor>();
let timer: ReturnType<typeof setTimeout> | undefined;
let stop: (() => void) | null = null;
/** The height of one of them, over the line it stands on. */
const TALL = 46;

function later(ms: number) {
  clearTimeout(timer);
  timer = actors.size > 1 ? setTimeout(start, ms) : undefined;
}

function start() {
  if (stop) return;
  const free = document.visibilityState === "visible" ? [...actors].filter((a) => a.seen() && a.ready()) : [];
  const mimo = free.find((a) => a.who === "mimo" && !a.away) ?? free.find((a) => a.who === "mimo");
  const duck = free.find((a) => a.who === "duck" && !a.away) ?? free.find((a) => a.who === "duck");
  if (!mimo || !duck || (mimo.away && duck.away)) return later(6000);
  const guest = mimo.away ? mimo : duck.away ? duck : Math.random() < 0.5 ? mimo : duck;
  const host = guest === mimo ? duck : mimo;
  const roof = () => duck.roof() ?? mimo.roof();
  const h = host.spot();
  const g = guest.spot();
  const top = roof();
  const up = top === null ? 110 : Math.min(110, Math.min(h.y, g.y) - top.y - TALL);
  const plan = planMeeting({ guest: g, host: h, up, rolls: [Math.random(), Math.random()] });
  guest.begin();
  host.begin();
  let ms = 0;
  let last = performance.now();
  let raf = 0;
  stop = () => {
    cancelAnimationFrame(raf);
    stop = null;
    guest.end();
    host.end();
    later(40_000 + Math.random() * 40_000);
  };
  const frame = (now: number) => {
    ms += Math.min(50, now - last);
    last = now;
    // The page changed under them: a tab, the size, the end of the video.
    const here = host.spot();
    if (!guest.seen() || !host.seen() || Math.abs(here.y - h.y) > 2 || Math.abs(here.left - h.left) > 2) return stop?.();
    const s = scene(plan, ms);
    const r = roof();
    guest.put(s.guest, null, r);
    host.put(s.host, s.ball, r);
    if (s.done) return stop?.();
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
}

/** Puts one on the page into the game. Gives back how to take it out. */
export function join(a: Actor): () => void {
  actors.add(a);
  if (!stop) later(9000 + Math.random() * 6000);
  return () => {
    actors.delete(a);
    stop?.();
    if (actors.size < 2) later(0);
  };
}
