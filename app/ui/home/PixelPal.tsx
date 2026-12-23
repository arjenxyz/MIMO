"use client";

import { useEffect, useRef, useState } from "react";
import type { Tag } from "@/lib/meadow";
import { PAL_COLORS, PAL_H, PAL_W, palFrame, type Pose } from "@/lib/pixelPal";

export type PalMood = "water" | "walk" | "happy" | "sleep";

const FRAME = 140;
const SAY: Record<PalMood, string[]> = {
  water: ["This word is thirsty!", "Help me! Start a session.", "Water it with a review."],
  walk: ["Hi! I’m Mimo.", "New words are here!", "Let’s learn!"],
  happy: ["Well done!", "Your words are happy.", "See you tomorrow!"],
  sleep: ["Zzz… good night.", "Zzz… five more minutes."],
};

/**
 * Mimo, a small pixel helper who lives in the meadow. It walks to the fading words and waters
 * them, hops when the day's work is done and sleeps at night. A tap makes it hop and say a line.
 * It is drawn on a canvas a few times a second, only while it is on screen.
 */
export function PixelPal({ width, floor, scale, mood, flowers }: { width: number; floor: number; scale: number; mood: PalMood; flowers: Tag[] }) {
  const box = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const hop = useRef(0);
  const said = useRef(0);
  const [line, setLine] = useState<{ text: string; x: number } | null>(null);
  const w = PAL_W * scale;
  const h = PAL_H * scale;
  const x = useRef(0);

  useEffect(() => {
    const el = box.current;
    const ctx = canvas.current?.getContext("2d");
    if (!el || !ctx) return;
    const low = 6;
    const high = Math.max(low, width - w - 6);
    const clamp = (v: number) => Math.round(Math.min(high, Math.max(low, v)) / scale) * scale;
    // At the root of each flower, on the side away from its head, unless the picture ends there.
    const stops = flowers.map(({ root, side }) => {
      const before = { x: root - w + 2 * scale, left: false };
      const after = { x: root - 2 * scale, left: true };
      const [best, other] = side === 1 ? [before, after] : [after, before];
      const s = best.x >= low && best.x <= high ? best : other;
      return { x: clamp(s.x), left: s.left };
    });
    let tick = 0;
    let left = false;
    let next = 0;
    let wait = 0;
    let goal = mood === "water" && stops[0] ? stops[0].x : clamp(width * 0.55 - w / 2);
    x.current = mood === "sleep" || mood === "happy" ? goal : clamp(goal + (goal > width / 2 ? -1 : 1) * width * 0.3);

    const paint = (pose: Pose, flip: boolean) => {
      ctx.clearRect(0, 0, PAL_W, PAL_H);
      palFrame(pose).forEach((rowText, j) => {
        for (let i = 0; i < PAL_W; i++) {
          const c = rowText[i];
          if (c === ".") continue;
          ctx.fillStyle = PAL_COLORS[c];
          ctx.fillRect(flip ? PAL_W - 1 - i : i, j, 1, 1);
        }
      });
    };
    const place = (up = 0) => {
      el.style.transform = `translate(${x.current}px, ${-up * scale}px)`;
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      x.current = goal;
      paint({ act: mood === "sleep" ? "sleep" : mood === "water" ? "water" : "stand", tick: 1 }, mood === "water" && Boolean(stops[0]?.left));
      place();
      return;
    }

    const step = () => {
      tick++;
      if (hop.current > 0) {
        const n = hop.current--;
        paint({ act: "hop", tick }, left);
        place([0, 3, 5, 6, 5, 3][n % 6]);
        return;
      }
      if (mood === "sleep") {
        paint({ act: "sleep", tick }, false);
        return place();
      }
      if (x.current !== goal) {
        left = goal < x.current;
        x.current += Math.sign(goal - x.current) * Math.min(scale, Math.abs(goal - x.current));
        paint({ act: "walk", tick }, left);
        // Arrived: water the flower for a while, or look around.
        if (x.current === goal) wait = mood === "water" ? 34 : 14 + Math.floor(Math.random() * 26);
        return place();
      }
      if (wait > 0) {
        wait--;
        const here = mood === "water" ? stops[next] : undefined;
        if (here) left = here.left;
        const pouring = here && wait > 6;
        paint({ act: pouring ? "water" : "stand", tick }, left);
        if (wait === 0 && (mood === "happy" || Math.random() < 0.25)) hop.current = 6;
        return place();
      }
      if (mood === "water" && stops.length) {
        next = (next + 1) % stops.length;
        goal = stops[next].x;
        // With a single flower it stays and waters again after a short look around.
        if (goal === x.current) wait = 48;
      } else goal = clamp(low + Math.random() * (high - low));
      if (mood !== "water" && goal === x.current) wait = 10;
      paint({ act: "stand", tick }, left);
      place();
    };

    let timer: ReturnType<typeof setInterval> | undefined;
    let seen = true;
    const run = () => {
      const on = seen && document.visibilityState === "visible";
      if (on && !timer) timer = setInterval(step, FRAME);
      if (!on && timer) {
        clearInterval(timer);
        timer = undefined;
      }
    };
    step();
    run();
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      run();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", run);
    return () => {
      clearInterval(timer);
      io.disconnect();
      document.removeEventListener("visibilitychange", run);
    };
    // The flowers only change together with the width and the mood, which make a new Mimo (see key).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, scale, mood, w]);

  useEffect(() => {
    if (!line) return;
    const t = setTimeout(() => setLine(null), 2600);
    return () => clearTimeout(t);
  }, [line]);

  const half = 96;
  return (
    <>
      <button
        ref={box}
        type="button"
        aria-label="Mimo, your little helper"
        onClick={() => {
          if (mood !== "sleep" && hop.current === 0) hop.current = 12;
          const lines = SAY[mood];
          setLine({ text: lines[said.current++ % lines.length], x: Math.min(width - half - 8, Math.max(half + 8, x.current + w / 2)) });
        }}
        className="tap absolute left-0 z-10 block cursor-pointer rounded-xl"
        style={{ top: floor - h, width: w, height: h }}
      >
        <canvas ref={canvas} width={PAL_W} height={PAL_H} className="block h-full w-full [image-rendering:pixelated]" aria-hidden="true" />
      </button>
      <p role="status" className="pointer-events-none absolute left-0 top-0 z-20">
        {line && (
          <span
            className="mm-pop absolute flex w-[192px] justify-center"
            style={{ left: line.x - half, top: floor - h - 26 }}
          >
            <span className="rounded-lg bg-white px-3 py-1.5 text-center text-[15px] font-medium leading-snug text-[#15171e]">{line.text}</span>
          </span>
        )}
      </p>
    </>
  );
}
