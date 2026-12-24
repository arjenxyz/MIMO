"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { HILL_H, paintHill } from "@/lib/pixelHill";
import { useSky } from "../ui/pond/useSky";
import { useTheme } from "../ui/pond/useTheme";

/** The second picture for the top of the channels: a reader and Mimo on a hill, all in pixels. */
export function DockHill({ children }: { children?: ReactNode }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const sky = useSky() ?? "day";
  const hat = useTheme()?.hat;

  useEffect(() => {
    const el = ref.current;
    const c = el?.getContext("2d");
    if (!el || !c) return;
    let tick = 1;
    const paint = () => paintHill(c, { w: el.width, sky, tick, hat });
    const fit = new ResizeObserver(() => {
      el.width = Math.max(100, Math.ceil(el.parentElement!.clientWidth / 2));
      paint();
    });
    fit.observe(el.parentElement!);
    let timer: ReturnType<typeof setInterval> | undefined;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
  }, [sky, hat]);

  return (
    <div className="relative shrink-0 overflow-hidden rounded-2xl bg-[#1d55dc] text-white" style={{ height: HILL_H * 2 }}>
      <canvas ref={ref} width={116} height={HILL_H} aria-hidden="true" className="absolute left-0 top-0 h-full max-w-none [image-rendering:pixelated]" style={{ width: "100%" }} />
      <div className="relative flex items-start gap-2 pl-3.5 pr-2 pt-3">
        <h2 className="min-w-0 flex-1">
          <span className="block font-show text-[24px] font-extrabold leading-none tracking-[-0.03em]">The Dock</span>
          <span className="mt-1 block text-[14px] font-medium leading-none">Chat and news</span>
        </h2>
        {children}
      </div>
    </div>
  );
}
