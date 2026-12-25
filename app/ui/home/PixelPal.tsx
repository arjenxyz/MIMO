"use client";

import { useEffect, useRef, useState } from "react";
import { PAL_COLORS, PAL_H, PAL_W, palFrame, type Pose } from "@/lib/pixelPal";
import { GEAR_H, GEAR_W, GEAR_X, GEAR_Y, gearFrame, type Gear } from "@/lib/palGear";
import { speedOf, tossOf, type Sample } from "@/lib/palToss";
import { useTheme } from "../pond/useTheme";

export type PalMood = "help" | "walk" | "happy" | "sleep";

const FRAME = 140;
const SAY: Record<PalMood | "perch" | "home", string[]> = {
  help: ["Oh no! This word is weak.", "Help me! Start a session.", "A review makes it strong."],
  walk: ["Hi! I’m Mimo.", "Hold me and throw me!", "New words are here!", "Let’s learn!"],
  happy: ["Well done!", "Hold me and throw me!", "Your words are happy.", "See you tomorrow!"],
  sleep: ["Zzz… good night.", "Zzz… five more minutes."],
  perch: ["I can fly!", "I come with you.", "It is nice here."],
  home: ["This is my home!", "I live under your words.", "The fish are my friends."],
};

/** What Mimo says while someone plays with it. */
const PLAY = {
  held: ["Hey! Put me down!", "You found me!", "I can see everything!", "That tickles!"],
  chute: ["Wheee!", "What a view!", "Look, I am flying!"],
  rocket: ["3, 2, 1… go!", "To the stars!", "My rockets are ready!"],
  side: ["Whoa!", "Too fast!"],
  dizzy: ["I am dizzy…", "Everything turns!"],
};

/** ground: on its place; fly: with its own propeller; the others are throws. */
type Mode = "ground" | "fly" | "held" | "drop" | "up" | "glide" | "down" | "rocket" | "tumble";

/** Where Mimo stands: on the top edge of an element marked data-perch, `shift` px from its right end. */
type Spot = { el: HTMLElement; shift: number };

/**
 * Mimo, a small pixel helper. It lives on the big lily pad (data-perch="pad"): it worries about the
 * fading words, hops when the day's work is done and sleeps at night. When the page is scrolled and
 * its place leaves the screen, its sprout turns like a propeller and it flies along, then lands on
 * the part being read. Places are kept in the coordinates of the page's own box, so Mimo scrolls
 * with what it stands on. `stay`: it never leaves its pad (pages with forms and long lists).
 *
 * Mimo can be picked up and thrown. Up: it comes down with a parachute. Down: rockets take it back
 * up. To the side: it rolls through the air and gets dizzy. A shake makes it dizzy too.
 */
export function PixelPal({ scale, mood, stay = false }: { scale: number; mood: PalMood; stay?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const gear = useRef<HTMLCanvasElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);
  const spin = useRef<HTMLSpanElement>(null);
  const theme = useTheme();
  const worn = useRef(theme);
  const redraw = useRef<(() => void) | null>(null);
  /** Set by a drag, so the click that follows it is not a tap. */
  const dragged = useRef(false);
  const toss = useRef<((kind: "up" | "down") => void) | null>(null);
  const talk = useRef<(text: string, low?: boolean) => void>(() => {});
  const hop = useRef(0);
  const perched = useRef<"" | "perch" | "home">("");
  const said = useRef(0);
  const [line, setLine] = useState<{ text: string; shift: number; low?: boolean } | null>(null);
  const w = PAL_W * scale;
  const h = PAL_H * scale;

  useEffect(() => {
    const el = box.current;
    const layer = el?.parentElement;
    const page = layer?.closest("main");
    const root = layer?.offsetParent as HTMLElement | null;
    const ctx = canvas.current?.getContext("2d");
    const pad = root?.querySelector<HTMLElement>('[data-perch="pad"]');
    if (!el || !root || !ctx || !pad) return;

    const pos = { x: 0, y: 0 };
    let tick = 0;
    let flip = false;
    let wait = 0;
    let spot: Spot = { el: pad, shift: Math.round((pad.offsetWidth - w) / 2) };

    const gearCtx = gear.current?.getContext("2d");
    let extra: Omit<Gear, "tick"> = {};
    let empty = true;
    let pose: Pose = { act: "stand", tick: 1 };
    let mirror = false;
    /** The flag or the parachute may reach over the edge of the window: then it is in the other hand. */
    const paint = (nextPose: Pose = pose, nextMirror = mirror) => {
      pose = nextPose;
      mirror = nextMirror;
      const on = worn.current;
      const busy = pose.act === "sleep" || pose.act === "held" || pose.act === "dizzy" || extra.rocket;
      const all: Gear = { ...extra, tick: pose.tick, silk: on?.silk, hand: busy ? undefined : on?.hand, left: pos.x + w + 20 * scale > root.clientWidth };
      if (gearCtx) {
        const none = !all.chute && !all.rocket && !all.dizzy && !all.hand;
        if (!none || !empty) gearCtx.clearRect(0, 0, GEAR_W, GEAR_H);
        empty = none;
        if (!none)
          gearFrame(all).forEach((row, j) => {
            for (let i = 0; i < GEAR_W; i++) {
              if (row[i] === ".") continue;
              gearCtx.fillStyle = PAL_COLORS[row[i]];
              gearCtx.fillRect(i, j, 1, 1);
            }
          });
      }
      ctx.clearRect(0, 0, PAL_W, PAL_H);
      palFrame({ ...pose, hat: on?.hat }).forEach((row, j) => {
        for (let i = 0; i < PAL_W; i++) {
          const c = row[i];
          if (c === ".") continue;
          ctx.fillStyle = PAL_COLORS[c];
          ctx.fillRect(mirror ? PAL_W - 1 - i : i, j, 1, 1);
        }
      });
    };
    redraw.current = () => paint();
    /** Leans by `deg` around the middle of the body. */
    const lean = (deg: number) => {
      if (spin.current) spin.current.style.transform = deg ? `rotate(${deg.toFixed(1)}deg)` : "";
    };
    const place = (up = 0) => {
      // What it says stays on the screen while Mimo moves.
      const said = bubble.current;
      if (said) {
        const from = root.getBoundingClientRect().left;
        const middle = from + pos.x + w / 2;
        said.style.left = `${w / 2 - 96 + Math.min(from + root.clientWidth - 104, Math.max(104, middle)) - middle}px`;
      }
      el.style.transform = `translate(${Math.round(pos.x)}px, ${Math.round(pos.y - up * scale)}px)`;
      // Off its leaf it may go under the end of the page, and that must not make the page longer.
      if (page) page.style.overflowY = mode === "ground" ? "" : "clip";
    };
    /** The place of a spot in the page's box. */
    const find = (s: Spot) => {
      const a = root.getBoundingClientRect();
      const b = s.el.getBoundingClientRect();
      return { x: b.right - a.left - w - s.shift, y: b.top - a.top - h };
    };
    /** The part of the page's box that is on screen, under the top bar. */
    const view = () => {
      const a = root.getBoundingClientRect();
      const bar = window.innerWidth < 768 ? 66 : 78;
      return { from: bar - a.top, to: window.innerHeight - a.top };
    };
    const fits = (y: number) => {
      const v = view();
      // The empty rows above the sprout may be under the top bar.
      return y + 6 * scale >= v.from && y + h <= v.to;
    };
    const perches = () =>
      stay ? [] : [...root.querySelectorAll<HTMLElement>("[data-perch]")]
        .filter((p) => p !== pad)
        .map((p): Spot => ({ el: p, shift: 0 }))
        .filter((p) => fits(find(p).y));
    /** Somewhere on the pad. */
    const onPad = (): Spot => ({ el: pad, shift: Math.round((Math.random() * (pad.offsetWidth - w)) / scale) * scale });

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = find(spot);
    pos.x = start.x;
    pos.y = start.y;

    // --- flying ---------------------------------------------------------------
    let mode: Mode = "ground";
    let raf = 0;
    let last = 0;
    let scrolled = 0;
    let landing: Spot | null = null;
    /** Ticks left of being dizzy, and of being awake at night after a throw. */
    let dizzy = 0;
    let awake = 0;
    const calm = () => !!worn.current?.calm;
    const pick = (list: string[]) => list[Math.floor(Math.random() * list.length)];

    const land = () => {
      mode = "ground";
      extra = {};
      lean(0);
      layer!.style.zIndex = "";
      if (dizzy > 0) talk.current(pick(PLAY.dizzy));
      perched.current = spot.el === pad ? "" : spot.el.dataset.perch === "home" ? "home" : "perch";
      if (button.current) button.current.style.pointerEvents = "";
      wait = 20 + Math.floor(Math.random() * 30);
      awake = 16;
      place();
    };
    const fly = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const v = view();
      // Never further away than just outside the screen, so it is back in a moment.
      if (!stay) pos.y = Math.min(v.to + 10, Math.max(v.from - h - 10, pos.y));
      const moving = now - scrolled < 180;
      if (stay) landing ??= onPad();
      else if (moving) landing = null;
      else if (!landing || !fits(find(landing).y)) {
        const home = onPad();
        const middle = (v.from + v.to) / 2;
        const near = perches();
        // At the end of the page Mimo goes to its own home first.
        const own = near.find((p) => p.el.dataset.perch === "home");
        landing = fits(find(home).y) ? home : (own ?? near.sort((a, b) => Math.abs(find(a).y - middle) - Math.abs(find(b).y - middle))[0] ?? null);
      }
      const bob = Math.sin(now / 170) * 5;
      const to = landing ? find(landing) : { x: root.clientWidth - w - 6, y: v.from + (v.to - v.from) * 0.42 + bob };
      const dx = to.x - pos.x;
      const dy = to.y - pos.y;
      const far = Math.hypot(dx, dy);
      if (landing && far < 1.5) {
        spot = landing;
        pos.x = to.x;
        pos.y = to.y;
        return land();
      }
      // Quick when far, slow near the ground; it catches up with a fast scroll.
      const go = Math.min(far, Math.max(40, Math.min(1500, far * 5)) * dt);
      if (far > 0) {
        pos.x += (dx / far) * go;
        pos.y += (dy / far) * go;
      }
      if (Math.abs(dx) > 12) flip = dx < 0;
      place();
      raf = requestAnimationFrame(fly);
    };
    const takeOff = (to: Spot | null) => {
      if (mode !== "ground") return;
      mode = "fly";
      hop.current = 0;
      landing = to;
      last = performance.now();
      // While it flies over the page it must not catch a tap meant for a link.
      if (button.current) button.current.style.pointerEvents = "none";
      raf = requestAnimationFrame(fly);
    };

    // --- in someone's hand, and thrown ------------------------------------------
    const v2 = { x: 0, y: 0 };
    let turn = 0;
    let since = 0;
    let painted = 0;
    /** Mimo stays between the menu and the right edge. */
    const walls = () => ({ low: Math.max(0, (parseFloat(getComputedStyle(root).getPropertyValue("--side")) || 0) - root.getBoundingClientRect().left) - 5 * scale, high: root.clientWidth - w + 5 * scale });
    /** The air has more pictures a second than the ground. */
    const draw = (now: number, act: Pose["act"]) => {
      if (now - painted < 70) return;
      painted = now;
      tick++;
      paint({ act, tick }, act === "glide" || act === "held" ? false : flip);
    };
    /** The places on the screen that are under Mimo. */
    const under = () => {
      const all: Spot[] = [{ el: pad, shift: Math.round((pad.offsetWidth - w) / 2) }, ...perches()];
      return all.map((s) => ({ s, at: find(s) })).filter(({ at }) => at.y > pos.y + 8 && fits(at.y));
    };
    const homeward = () => {
      mode = "ground";
      extra = { dizzy: dizzy > 0 };
      lean(0);
      const home = onPad();
      takeOff(stay || fits(find(home).y) ? home : null);
      if (button.current) button.current.style.pointerEvents = "";
    };
    const glide = () => {
      mode = "glide";
      extra = { chute: true };
      since = performance.now();
      v2.x = v2.y = 0;
      landing = null;
      // The parachute is over its head, so it speaks from below.
      talk.current(pick(PLAY.chute), true);
    };
    const throwIt = (kind: ReturnType<typeof tossOf>) => {
      since = last = performance.now();
      extra = {};
      hop.current = 0;
      if (calm()) return homeward();
      mode = kind === "side" ? "tumble" : kind;
      if (kind === "side") talk.current(pick(PLAY.side));
      raf = requestAnimationFrame(air);
    };
    const air = (now: number) => {
      const dt = Math.min(0.034, (now - last) / 1000);
      last = now;
      const v = view();
      const wall = walls();
      const before = pos.y;
      const age = now - since;

      if (mode === "drop") {
        v2.y += 2300 * dt;
        v2.x *= 0.96;
      } else if (mode === "up") {
        v2.y += 2300 * dt;
        turn = v2.x * 0.012;
      } else if (mode === "down") {
        v2.y = Math.max(v2.y, 500) + 1800 * dt;
        v2.x *= 0.97;
        turn = Math.max(-14, Math.min(14, -v2.x * 0.02));
      } else if (mode === "rocket") {
        // The engines need a moment; then it goes straight up, faster and faster.
        const on = age > 420;
        if (on && extra.rocket !== 2) extra = { rocket: 2 };
        v2.y = on ? Math.max(-1500, v2.y - 2100 * dt) : 0;
        v2.x = Math.sin(now / 90) * (on ? 60 : 30);
        turn = Math.sin(now / 110) * (on ? 4 : 2);
      } else if (mode === "tumble") {
        v2.y += 1500 * dt;
        turn += v2.x * 0.5 * dt;
        if (pos.y + h > v.to) {
          pos.y = v.to - h;
          v2.y *= -0.6;
          v2.x *= 0.82;
        }
      } else if (mode === "glide") {
        if (!landing || !fits(find(landing).y) || find(landing).y < pos.y - 4) {
          const best = under().sort((a, b) => Math.abs(a.at.x - pos.x) * (a.s.el === pad ? 0.5 : 1) - Math.abs(b.at.x - pos.x) * (b.s.el === pad ? 0.5 : 1))[0];
          landing = best?.s ?? null;
          // Nothing to stand on down there: a little of the ride, then on with the propeller.
          if (!landing && age > 1300) return homeward();
        }
        const to = landing ? find(landing) : null;
        const dx = to ? to.x - pos.x : 0;
        const dy = to ? to.y - pos.y : 1e6;
        const open = Math.min(1, age / 350);
        // It arrives over its place just when it reaches the ground.
        const time = Math.max(dy / 130, Math.abs(dx) / 260, 0.05);
        v2.x = (dx / time) * open;
        v2.y = Math.min(130, Math.max(8, dy / time));
        turn = Math.sin(age / 480) * 9 * Math.min(1, dy / 90);
        if (to && dy < 3 && Math.abs(dx) < 4) {
          spot = landing!;
          pos.x = to.x;
          pos.y = to.y;
          hop.current = 2;
          return land();
        }
      }

      pos.x += v2.x * dt;
      pos.y += v2.y * dt;
      if (pos.x < wall.low || pos.x > wall.high) {
        pos.x = Math.min(wall.high, Math.max(wall.low, pos.x));
        if (mode !== "glide" && mode !== "rocket") v2.x *= -0.75;
      }
      if (Math.abs(v2.x) > 40) flip = v2.x < 0;

      if (mode === "drop") {
        const all: Spot[] = [{ el: pad, shift: 0 }, ...perches()];
        for (const s of all) {
          const at = find(s);
          const box = s.el.getBoundingClientRect();
          const left = box.left - root.getBoundingClientRect().left;
          const centre = pos.x + w / 2;
          if (before <= at.y + 2 && pos.y >= at.y && centre > left && centre < left + box.width) {
            pos.y = at.y;
            const shift = Math.max(0, Math.min(box.width - w, at.x - pos.x));
            spot = { el: s.el, shift };
            hop.current = 2;
            return land();
          }
        }
        if (age > 340 || pos.y > v.to - h) return homeward();
      } else if (mode === "up") {
        if (pos.y < v.from - 10 * scale) {
          pos.y = v.from - 10 * scale;
          v2.y = Math.max(0, v2.y);
        }
        if (v2.y >= -40) glide();
      } else if (mode === "down" && pos.y + h > v.to - 10 * scale) {
        pos.y = v.to - 10 * scale - h;
        mode = "rocket";
        extra = { rocket: 1 };
        since = now;
        v2.x = v2.y = 0;
        talk.current(pick(PLAY.rocket));
      } else if (mode === "rocket" && pos.y < v.from - h - 24 * scale) {
        // Out of sight. It comes back with the parachute.
        const home = find(onPad());
        pos.x += Math.max(-160, Math.min(160, home.x - pos.x));
        pos.y = v.from - h;
        glide();
      } else if (mode === "tumble" && age > 1700) {
        dizzy = 26;
        return homeward();
      }

      lean(turn);
      place();
      draw(now, mode === "glide" ? "glide" : mode === "tumble" ? "dizzy" : "held");
      raf = requestAnimationFrame(air);
    };

    const finger = { id: -1, x: 0, y: 0, offX: 0, offY: 0, startX: 0, startY: 0 };
    let trail: Sample[] = [];
    let shakes: number[] = [];
    let way = 0;
    const grab = () => {
      if (mode === "held") return;
      cancelAnimationFrame(raf);
      const talkative = mode === "ground" || mode === "fly";
      mode = "held";
      extra = {};
      hop.current = 0;
      dizzy = 0;
      shakes = [];
      turn = 0;
      dragged.current = true;
      layer!.style.zIndex = "40";
      if (button.current) button.current.style.pointerEvents = "";
      if (talkative) talk.current(pick(PLAY.held));
      last = performance.now();
      raf = requestAnimationFrame(hold);
    };
    const hold = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const a = root.getBoundingClientRect();
      const v = view();
      const wall = walls();
      const x = Math.min(wall.high, Math.max(wall.low, finger.x - a.left - finger.offX));
      const y = Math.min(v.to - h * 0.7, Math.max(v.from - 6 * scale, finger.y - a.top - finger.offY));
      // It follows the hand a little late and swings like something that hangs.
      const near = 1 - Math.pow(0.00001, dt * 3);
      const vx = ((x - pos.x) * near) / Math.max(dt, 0.001);
      pos.x += (x - pos.x) * near;
      pos.y += (y - pos.y) * near;
      turn += (Math.max(-28, Math.min(28, vx * 0.03)) - turn) * Math.min(1, dt * 12);
      if (Math.abs(vx) > 420 && Math.sign(vx) !== way) {
        way = Math.sign(vx);
        shakes = [...shakes.filter((t) => now - t < 1100), now];
        if (shakes.length >= 6 && !calm()) {
          if (!dizzy) talk.current(pick(PLAY.dizzy));
          dizzy = 30;
          extra = { dizzy: true };
          shakes = [];
        }
      }
      lean(turn);
      place();
      draw(now, dizzy > 0 ? "dizzy" : "held");
      raf = requestAnimationFrame(hold);
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || finger.id !== -1) return;
      dragged.current = false;
      const a = root.getBoundingClientRect();
      Object.assign(finger, { id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, offX: e.clientX - a.left - pos.x, offY: e.clientY - a.top - pos.y });
      trail = [{ x: e.clientX, y: e.clientY, t: performance.now() }];
      try {
        button.current?.setPointerCapture(e.pointerId);
      } catch {
        // The pointer is already gone.
      }
      // Caught in the air.
      if (mode !== "ground") grab();
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== finger.id) return;
      finger.x = e.clientX;
      finger.y = e.clientY;
      trail = [...trail.slice(-12), { x: e.clientX, y: e.clientY, t: performance.now() }];
      if (mode !== "held" && Math.hypot(e.clientX - finger.startX, e.clientY - finger.startY) > 6) grab();
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== finger.id) return;
      finger.id = -1;
      if (mode !== "held") return;
      cancelAnimationFrame(raf);
      const v = e.type === "pointerup" ? speedOf(trail, performance.now()) : { x: 0, y: 0 };
      Object.assign(v2, v);
      lean(0);
      turn = 0;
      if (still) {
        // Less motion: straight back to its leaf.
        spot = { el: pad, shift: Math.round((pad.offsetWidth - w) / 2) };
        Object.assign(pos, find(spot));
        land();
        return paint({ act: mood === "sleep" ? "sleep" : "stand", tick: 1 }, false);
      }
      throwIt(tossOf(v.x, v.y));
    };
    toss.current = (kind) => {
      if (still || mode !== "ground") return;
      layer!.style.zIndex = "40";
      v2.x = 0;
      v2.y = kind === "up" ? -1500 : 700;
      throwIt(kind);
    };
    const hand = button.current;
    hand?.addEventListener("pointerdown", onDown);
    hand?.addEventListener("pointermove", onMove);
    hand?.addEventListener("pointerup", onUp);
    hand?.addEventListener("pointercancel", onUp);
    const letGo = () => {
      cancelAnimationFrame(raf);
      hand?.removeEventListener("pointerdown", onDown);
      hand?.removeEventListener("pointermove", onMove);
      hand?.removeEventListener("pointerup", onUp);
      hand?.removeEventListener("pointercancel", onUp);
      if (hand) hand.style.pointerEvents = "";
      if (page) page.style.overflowY = "";
      layer!.style.zIndex = "";
      lean(0);
      toss.current = null;
      redraw.current = null;
    };
    if (still) {
      paint({ act: mood === "sleep" ? "sleep" : "stand", tick: 1 }, false);
      place();
      return letGo;
    }

    // --- on the ground --------------------------------------------------------
    const step = () => {
      if (mode !== "ground" && mode !== "fly") return;
      tick++;
      if (dizzy > 0) dizzy--;
      if (mode === "fly") {
        extra = { dizzy: dizzy > 0 };
        return paint({ act: "fly", tick }, flip);
      }
      const home = find(spot);
      pos.y = home.y;
      if (hop.current > 0) {
        const n = hop.current--;
        paint({ act: "hop", tick }, flip);
        return place([0, 3, 5, 6, 5, 3][n % 6]);
      }
      if (dizzy > 0) {
        extra = { dizzy: true };
        pos.x = home.x;
        paint({ act: "dizzy", tick }, false);
        return place();
      }
      extra = {};
      if (awake > 0) awake--;
      if (mood === "sleep" && !awake) {
        paint({ act: "sleep", tick }, false);
        pos.x = home.x;
        return place();
      }
      const gap = home.x - pos.x;
      if (Math.abs(gap) >= 1) {
        flip = gap < 0;
        pos.x += Math.sign(gap) * Math.min(scale, Math.abs(gap));
        paint({ act: "walk", tick }, flip);
        // Arrived: look around.
        if (Math.abs(home.x - pos.x) < 1) wait = 14 + Math.floor(Math.random() * 26);
        return place();
      }
      if (wait > 0) {
        wait--;
        paint({ act: "stand", tick }, flip);
        if (wait === 0 && (mood === "happy" || Math.random() < 0.25)) hop.current = 6;
        return place();
      }
      paint({ act: "stand", tick }, flip);
      place();
      // What next: a short walk, or now and then a flight to another place on the screen.
      const roll = Math.random();
      if (spot.el !== pad) {
        const other = perches().filter((p) => p.el !== spot.el);
        const back = onPad();
        if (roll < 0.5 && fits(find(back).y)) takeOff(back);
        else if (roll < 0.35 && other.length) takeOff(other[Math.floor(Math.random() * other.length)]);
        else if (spot.el.offsetWidth > w * 1.6) spot = { ...spot, shift: spot.shift ? 0 : 12 * scale };
        else wait = 30;
        return;
      }
      const near = perches();
      if (roll < 0.25 && near.length) return takeOff(near[Math.floor(Math.random() * near.length)]);
      const to = onPad();
      if (to.shift === spot.shift) wait = 10;
      spot = to;
    };

    const onScroll = () => {
      scrolled = performance.now();
      if (!stay && mode === "ground" && !fits(pos.y)) takeOff(null);
    };

    let timer: ReturnType<typeof setInterval> | undefined;
    const run = () => {
      const on = document.visibilityState === "visible";
      if (on && !timer) timer = setInterval(step, FRAME);
      if (!on && timer) {
        clearInterval(timer);
        timer = undefined;
      }
    };
    step();
    run();
    // Opened with the page already scrolled down: come along at once.
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", run);
    return () => {
      clearInterval(timer);
      letGo();
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", run);
    };
  }, [scale, mood, stay, w, h]);

  // New clothes, for example at midnight.
  useEffect(() => {
    worn.current = theme;
    redraw.current?.();
  }, [theme]);

  useEffect(() => {
    if (!line) return;
    const t = setTimeout(() => setLine(null), 2600);
    return () => clearTimeout(t);
  }, [line]);

  const say = () => {
    const sleeping = mood === "sleep";
    if (!sleeping && hop.current === 0) hop.current = 12;
    const own = theme && !sleeping ? theme.say : [];
    const lines = theme?.calm ? theme.say : [...own, ...SAY[(!sleeping && perched.current) || mood]];
    show(lines[said.current++ % lines.length]);
  };
  const show = (text: string, low = false) => {
    // The bubble is 192 px wide and stays on the screen.
    const b = box.current?.getBoundingClientRect();
    const middle = b ? b.left + w / 2 : 0;
    const shift = b ? Math.min(document.documentElement.clientWidth - 104, Math.max(104, middle)) - middle : 0;
    setLine({ text, shift, low });
  };
  talk.current = (text, low) => {
    if (!worn.current?.calm) show(text, low);
  };

  return (
    // The layer keeps a flag or a rocket at the edge from making the page wider.
    <div className="pointer-events-none absolute inset-0 z-10 [overflow-x:clip]">
      <div ref={box} className="absolute left-0 top-0" style={{ width: w, height: h }}>
        <button
          ref={button}
          type="button"
          aria-label="Mimo, your little helper. Press the up or down arrow to throw it."
          onClick={() => {
            if (!dragged.current) say();
            dragged.current = false;
          }}
          onKeyDown={(e) => {
            if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
            e.preventDefault();
            toss.current?.(e.key === "ArrowUp" ? "up" : "down");
          }}
          onDragStart={(e) => e.preventDefault()}
          onContextMenu={(e) => e.preventDefault()}
          className="pal-hand pointer-events-auto block h-full w-full rounded-xl"
        >
          <span ref={spin} className="relative block h-full w-full" style={{ transformOrigin: "50% 62%" }}>
            <canvas ref={canvas} width={PAL_W} height={PAL_H} className="relative z-10 block h-full w-full [image-rendering:pixelated]" aria-hidden="true" />
            <span className="pointer-events-none absolute block overflow-hidden" style={{ left: -GEAR_X * scale, top: -GEAR_Y * scale, width: GEAR_W * scale, height: GEAR_H * scale }}>
              <canvas ref={gear} width={GEAR_W} height={GEAR_H} className="block max-w-none [image-rendering:pixelated]" style={{ width: GEAR_W * scale, height: GEAR_H * scale }} aria-hidden="true" />
            </span>
          </span>
        </button>
        <p role="status">
          {line && (
            <span ref={bubble} className={`mm-pop absolute flex w-[192px] justify-center ${line.low ? "top-full pt-2" : "bottom-full"}`} style={{ left: w / 2 - 96 + line.shift, marginBottom: theme?.hat ? 0 : -4 * scale }}>
              <span className="rounded-lg bg-white px-3 py-1.5 text-center text-[15px] font-medium leading-snug text-[#15171e] shadow-[0_1px_8px_rgb(21_23_30/0.18)]">{line.text}</span>
            </span>
          )}
        </p>
      </div>
    </div>
  );
}
