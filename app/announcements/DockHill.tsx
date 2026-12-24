"use client";

import { useEffect, useRef } from "react";
import { HILL_H, HILL_SKY, paintHill } from "@/lib/pixelHill";
import { useDockTheme } from "@/lib/dockThemePref";
import type { DockTheme } from "@/lib/dockThemes";
import { useSky } from "../ui/pond/useSky";
import { useTheme } from "../ui/pond/useTheme";

/** A picture for the top of the channels: a reader and Mimo on a hill, all in pixels. It fills its box from below, in the colours of the theme. */
export function DockHill({ theme, still: frozen = false }: { theme?: DockTheme; still?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const sky = useSky() ?? "day";
  const hat = useTheme()?.hat;
  const chosen = useDockTheme();
  const look = (theme ?? chosen).hill;

  useEffect(() => {
    const el = ref.current;
    const c = el?.getContext("2d");
    if (!el || !c) return;
    let tick = 1;
    const paint = () => paintHill(c, { w: el.width, sky, tick, hat, look });
    const fit = new ResizeObserver(() => {
      // Two screen pixels for one of the picture, on every width.
      el.width = Math.max(100, Math.ceil(el.parentElement!.clientWidth / 2));
      el.style.width = `${el.width * 2}px`;
      paint();
    });
    fit.observe(el.parentElement!);
    let timer: ReturnType<typeof setInterval> | undefined;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches || frozen;
    // It only moves while it is on the screen.
    const watch = new IntersectionObserver(([e]) => {
      clearInterval(timer);
      timer = e.isIntersecting && !still ? setInterval(() => (tick++, paint()), 140) : undefined;
    });
    watch.observe(el);
    return () => {
      clearInterval(timer);
      fit.disconnect();
      watch.disconnect();
    };
  }, [sky, hat, look, frozen]);

  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: look?.sky[0] ?? HILL_SKY[sky] }} aria-hidden="true">
      <canvas ref={ref} width={132} height={HILL_H} className="absolute bottom-0 right-0 max-w-none [image-rendering:pixelated]" style={{ height: HILL_H * 2 }} />
    </div>
  );
}
