"use client";

import { useEffect, useRef } from "react";
import { pixelFrame, pixelSize, pixelStrips, type PixelLook, type PixelName } from "@/lib/pixelFriends";
import { useTheme } from "./useTheme";

/** Mimo or one of its friends, alive: it breathes and blinks. Decoration only. `scale`: how big one pixel is. */
export function PixelFriend({ who, scale = 3, act = "stand", flip = false, className = "" }: { who: PixelName; scale?: number; act?: PixelLook["act"]; flip?: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { w, h } = pixelSize(who);
  const hat = useTheme()?.hat;

  useEffect(() => {
    const el = ref.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    let tick = 1;
    const paint = () => {
      const { rows, colors } = pixelFrame(who, { act, tick, hat });
      ctx.clearRect(0, 0, w, h);
      for (const s of pixelStrips(rows)) {
        ctx.fillStyle = colors[s.c];
        ctx.fillRect(flip ? w - s.x - s.w : s.x, s.y, s.w, 1);
      }
    };
    paint();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // It only moves while it is on the screen.
    let timer: ReturnType<typeof setInterval> | undefined;
    const watch = new IntersectionObserver(([e]) => {
      clearInterval(timer);
      timer = e.isIntersecting
        ? setInterval(() => {
            tick++;
            paint();
          }, 140)
        : undefined;
    });
    watch.observe(el);
    return () => {
      clearInterval(timer);
      watch.disconnect();
    };
  }, [who, act, flip, w, h, hat]);

  return <canvas ref={ref} width={w} height={h} aria-hidden="true" className={`block max-w-none [image-rendering:pixelated] ${className}`} style={{ width: w * scale, height: h * scale }} />;
}

/** A still picture of the face, for avatars and other small places that show many times. */
export function PixelFace({ who, className = "" }: { who: PixelName; className?: string }) {
  const { rows, colors } = pixelFrame(who, { act: "stand", tick: 1 });
  const { w, h } = pixelSize(who);
  // Mimo's grid has empty sides (for flying and sleeping); the face fills the picture.
  const box = who === "mimo" ? "6 6 14 16" : `0 0 ${w} ${h}`;
  return (
    <svg viewBox={box} className={className} shapeRendering="crispEdges" aria-hidden="true">
      {pixelStrips(rows).map((s, i) => (
        <rect key={i} x={s.x} y={s.y} width={s.w} height={1} fill={colors[s.c]} />
      ))}
    </svg>
  );
}

/** Mimo in the middle and its friends beside it, on one line. */
export function Friends({ scale = 3, act = "stand", className = "" }: { scale?: number; act?: PixelLook["act"]; className?: string }) {
  return (
    <span className={`flex items-end justify-center ${className}`} aria-hidden="true">
      <PixelFriend who="frog" scale={scale} act={act} />
      <PixelFriend who="mimo" scale={scale} act={act} />
      <PixelFriend who="duck" scale={scale} act={act} />
    </span>
  );
}
