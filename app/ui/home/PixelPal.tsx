"use client";

import { useEffect, useRef, useState } from "react";
import type { Tag } from "@/lib/meadow";
import { PAL_COLORS, PAL_H, PAL_W, palFrame, type Pose } from "@/lib/pixelPal";

export type PalMood = "water" | "walk" | "happy" | "sleep";

const FRAME = 140;
const SAY: Record<PalMood | "perch" | "home", string[]> = {
  water: ["This word is thirsty!", "Help me! Start a session.", "Water it with a review."],
  walk: ["Hi! I’m Mimo.", "New words are here!", "Let’s learn!"],
  happy: ["Well done!", "Your words are happy.", "See you tomorrow!"],
  sleep: ["Zzz… good night.", "Zzz… five more minutes."],
  perch: ["I can fly!", "I come with you.", "It is nice here."],
  home: ["This is my home!", "I live under your words.", "Do you see the book worm?"],
};

/** Where Mimo can stand: on the meadow, or on the top edge of an element marked data-perch. */
type Spot = { at: "meadow"; x: number } | { at: "perch"; el: HTMLElement; shift: number };

/**
 * Mimo, a small pixel helper. It lives in the meadow: it waters the fading words, hops when the
 * day's work is done and sleeps at night. When the page is scrolled and its place leaves the screen,
 * its sprout turns like a propeller and it flies along, then lands on the part being read.
 * Places are kept in the coordinates of the page's own box, so Mimo scrolls with what it stands on.
 */
export function PixelPal({
  left,
  top,
  width,
  floor,
  scale,
  mood,
  flowers,
}: {
  /** Where the meadow starts inside the page's box. */
  left: number;
  top: number;
  width: number;
  floor: number;
  scale: number;
  mood: PalMood;
  flowers: Tag[];
}) {
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const hop = useRef(0);
  const perched = useRef<"" | "perch" | "home">("");
  const said = useRef(0);
  const [line, setLine] = useState<{ text: string; shift: number } | null>(null);
  const w = PAL_W * scale;
  const h = PAL_H * scale;

  useEffect(() => {
    const el = box.current;
    const root = el?.offsetParent as HTMLElement | null;
    const ctx = canvas.current?.getContext("2d");
    if (!el || !root || !ctx) return;

    const low = 6;
    const high = Math.max(low, width - w - 6);
    const clamp = (v: number) => Math.round(Math.min(high, Math.max(low, v)) / scale) * scale;
    // At the root of each flower, on the side away from its head, unless the picture ends there.
    const stops = flowers.map(({ root: r, side }) => {
      const before = { x: r - w + 2 * scale, left: false };
      const after = { x: r - 2 * scale, left: true };
      const [best, other] = side === 1 ? [before, after] : [after, before];
      const s = best.x >= low && best.x <= high ? best : other;
      return { x: clamp(s.x), left: s.left };
    });

    const pos = { x: 0, y: 0 };
    let tick = 0;
    let flip = false;
    let next = 0;
    let wait = 0;
    let spot: Spot = { at: "meadow", x: mood === "water" && stops[0] ? stops[0].x : clamp(width * 0.55 - w / 2) };

    const paint = (pose: Pose, mirror: boolean) => {
      ctx.clearRect(0, 0, PAL_W, PAL_H);
      palFrame(pose).forEach((row, j) => {
        for (let i = 0; i < PAL_W; i++) {
          const c = row[i];
          if (c === ".") continue;
          ctx.fillStyle = PAL_COLORS[c];
          ctx.fillRect(mirror ? PAL_W - 1 - i : i, j, 1, 1);
        }
      });
    };
    const place = (up = 0) => {
      el.style.transform = `translate(${Math.round(pos.x)}px, ${Math.round(pos.y - up * scale)}px)`;
    };
    /** The place of a spot in the page's box. */
    const find = (s: Spot) => {
      if (s.at === "meadow") return { x: left + s.x, y: top + floor - h };
      const a = root.getBoundingClientRect();
      const b = s.el.getBoundingClientRect();
      return { x: b.right - a.left - w - s.shift, y: b.top - a.top - h };
    };
    /** The part of the page's box that is on screen, under the top bar. */
    const view = () => {
      const a = root.getBoundingClientRect();
      const bar = window.innerWidth < 768 ? 56 : 78;
      return { from: bar - a.top, to: window.innerHeight - a.top };
    };
    const fits = (y: number) => {
      const v = view();
      // The empty rows above the sprout may be under the top bar.
      return y + 6 * scale >= v.from && y + h <= v.to;
    };
    const perches = () => [...root.querySelectorAll<HTMLElement>("[data-perch]")].map((p): Spot => ({ at: "perch", el: p, shift: 0 })).filter((p) => fits(find(p).y));
    const meadow = (): Spot => {
      if (mood === "water" && stops.length) return { at: "meadow", x: stops[next].x };
      return { at: "meadow", x: clamp(low + Math.random() * (high - low)) };
    };

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = find(spot);
    pos.x = start.x;
    pos.y = start.y;
    if (still) {
      paint({ act: mood === "sleep" ? "sleep" : mood === "water" ? "water" : "stand", tick: 1 }, mood === "water" && Boolean(stops[0]?.left));
      place();
      return;
    }
    if (mood === "water" || mood === "walk") pos.x = left + clamp(spot.x + (spot.x > width / 2 ? -1 : 1) * width * 0.3);

    // --- flying ---------------------------------------------------------------
    let flying = false;
    let raf = 0;
    let last = 0;
    let scrolled = 0;
    let landing: Spot | null = null;

    const land = () => {
      flying = false;
      perched.current = spot.at !== "perch" ? "" : spot.el.dataset.perch === "home" ? "home" : "perch";
      if (button.current) button.current.style.pointerEvents = "";
      wait = mood === "water" && spot.at === "meadow" ? 34 : 20 + Math.floor(Math.random() * 30);
      place();
    };
    const fly = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const v = view();
      // Never further away than just outside the screen, so it is back in a moment.
      pos.y = Math.min(v.to + 10, Math.max(v.from - h - 10, pos.y));
      const moving = now - scrolled < 180;
      if (moving) landing = null;
      else if (!landing || !fits(find(landing).y)) {
        const home = meadow();
        const middle = (v.from + v.to) / 2;
        const near = perches();
        // At the end of the page Mimo goes to its own home first.
        const own = near.find((p) => p.at === "perch" && p.el.dataset.perch === "home");
        landing = fits(find(home).y) ? home : (own ?? near.sort((a, b) => Math.abs(find(a).y - middle) - Math.abs(find(b).y - middle))[0] ?? null);
      }
      const bob = Math.sin(now / 170) * 5;
      const to = landing ? find(landing) : { x: root.clientWidth - w + 6, y: v.from + (v.to - v.from) * 0.42 + bob };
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
      if (flying) return;
      flying = true;
      hop.current = 0;
      landing = to;
      last = performance.now();
      // While it flies over the page it must not catch a tap meant for a link.
      if (button.current) button.current.style.pointerEvents = "none";
      raf = requestAnimationFrame(fly);
    };

    // --- on the ground --------------------------------------------------------
    const step = () => {
      tick++;
      if (flying) return paint({ act: "fly", tick }, flip);
      const home = find(spot);
      pos.y = home.y;
      if (hop.current > 0) {
        const n = hop.current--;
        paint({ act: "hop", tick }, flip);
        return place([0, 3, 5, 6, 5, 3][n % 6]);
      }
      if (mood === "sleep") {
        paint({ act: "sleep", tick }, false);
        pos.x = home.x;
        return place();
      }
      const gap = home.x - pos.x;
      if (Math.abs(gap) >= 1) {
        flip = gap < 0;
        pos.x += Math.sign(gap) * Math.min(scale, Math.abs(gap));
        paint({ act: "walk", tick }, flip);
        // Arrived: water the flower for a while, or look around.
        if (Math.abs(home.x - pos.x) < 1) wait = mood === "water" && spot.at === "meadow" ? 34 : 14 + Math.floor(Math.random() * 26);
        return place();
      }
      if (wait > 0) {
        wait--;
        const here = mood === "water" && spot.at === "meadow" ? stops[next] : undefined;
        if (here) flip = here.left;
        paint({ act: here && wait > 6 ? "water" : "stand", tick }, flip);
        if (wait === 0 && (mood === "happy" || Math.random() < 0.25)) hop.current = 6;
        return place();
      }
      paint({ act: "stand", tick }, flip);
      place();
      // What next: a short walk, or now and then a flight to another place on the screen.
      const roll = Math.random();
      if (spot.at === "perch") {
        const other = perches().filter((p) => p.at === "perch" && spot.at === "perch" && p.el !== spot.el);
        const back = meadow();
        if (roll < 0.5 && fits(find(back).y)) takeOff(back);
        else if (roll < 0.35 && other.length) takeOff(other[Math.floor(Math.random() * other.length)]);
        else spot = { ...spot, shift: spot.shift ? 0 : 12 * scale };
        return;
      }
      if (mood === "water" && stops.length) next = (next + 1) % stops.length;
      const near = perches();
      if (roll < 0.25 && near.length) return takeOff(near[Math.floor(Math.random() * near.length)]);
      const to = meadow();
      if (roll < 0.5 && Math.abs(find(to).x - pos.x) > 60) return takeOff(to);
      if (to.at === "meadow" && spot.at === "meadow" && to.x === spot.x) wait = mood === "water" ? 48 : 10;
      spot = to;
    };

    const onScroll = () => {
      scrolled = performance.now();
      if (!flying && !fits(pos.y)) takeOff(null);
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
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", run);
    };
    // The flowers only change together with the width and the mood, which make a new Mimo (see key).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, top, width, floor, scale, mood, w, h]);

  useEffect(() => {
    if (!line) return;
    const t = setTimeout(() => setLine(null), 2600);
    return () => clearTimeout(t);
  }, [line]);

  const say = () => {
    const sleeping = mood === "sleep";
    if (!sleeping && hop.current === 0) hop.current = 12;
    const lines = SAY[(!sleeping && perched.current) || mood];
    // The bubble is 192 px wide and stays on the screen.
    const b = box.current?.getBoundingClientRect();
    const middle = b ? b.left + w / 2 : 0;
    const shift = b ? Math.min(document.documentElement.clientWidth - 104, Math.max(104, middle)) - middle : 0;
    setLine({ text: lines[said.current++ % lines.length], shift });
  };

  return (
    <div ref={box} className="pointer-events-none absolute left-0 top-0 z-10" style={{ width: w, height: h }}>
      <button ref={button} type="button" aria-label="Mimo, your little helper" onClick={say} className="tap pointer-events-auto block h-full w-full cursor-pointer rounded-xl">
        <canvas ref={canvas} width={PAL_W} height={PAL_H} className="block h-full w-full [image-rendering:pixelated]" aria-hidden="true" />
      </button>
      <p role="status">
        {line && (
          <span className="mm-pop absolute bottom-full flex w-[192px] justify-center" style={{ left: w / 2 - 96 + line.shift, marginBottom: -4 * scale }}>
            <span className="rounded-lg bg-white px-3 py-1.5 text-center text-[15px] font-medium leading-snug text-[#15171e] shadow-[0_1px_8px_rgb(21_23_30/0.18)]">{line.text}</span>
          </span>
        )}
      </p>
    </div>
  );
}
