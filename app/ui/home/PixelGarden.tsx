"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Sky } from "@/lib/meadow";
import { LOOKS } from "@/lib/meadow";
import { drawGarden, drawGardenLife, GARDEN_H, GROUND, type Dot } from "@/lib/pixelGarden";

const LINKS = [
  { href: "/rehber", text: "How MIMO works" },
  { href: "/about", text: "About MIMO" },
];

/** A board with stepped corners, like the rest of the picture. */
const BOARD =
  "tap relative inline-flex min-h-[48px] flex-1 items-center justify-center whitespace-nowrap bg-[#ffb09c] px-1 font-pixel text-[clamp(15px,4.6vw,18px)] font-medium text-[#141d6b] transition-colors hover:bg-hl md:flex-none md:px-6 md:text-[20px] [clip-path:polygon(0_4px,4px_4px,4px_0,calc(100%-4px)_0,calc(100%-4px)_4px,100%_4px,100%_calc(100%-4px),calc(100%-4px)_calc(100%-4px),calc(100%-4px)_100%,4px_100%,4px_calc(100%-4px),0_calc(100%-4px))] shadow-[inset_0_-4px_0_#e0634e] focus-visible:!outline-none focus-visible:bg-hl";

/**
 * The end of the home page: Mimo's own home in pixel art. The links are boards in the soil,
 * and Mimo lands on the grass when the page is scrolled all the way down.
 */
export function PixelGarden({ sky }: { sky: Sky }) {
  const ref = useRef<HTMLElement>(null);
  const still = useRef<HTMLCanvasElement>(null);
  const live = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState<{ cells: number; px: number } | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const px = el.clientWidth >= 900 ? 4 : 3;
      const cells = Math.ceil(el.clientWidth / px);
      setSize((s) => (s && s.cells === cells && s.px === px ? s : { cells, px }));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    const el = ref.current;
    const a = still.current?.getContext("2d");
    const b = live.current?.getContext("2d");
    if (!size || !el || !a || !b) return;
    const on =
      (c: CanvasRenderingContext2D): Dot =>
      (x, y, w, h, color) => {
        c.fillStyle = color;
        c.fillRect(x, y, w, h);
      };
    a.clearRect(0, 0, size.cells, GARDEN_H);
    drawGarden(on(a), size.cells, sky);
    let tick = 50;
    const life = () => {
      b.clearRect(0, 0, size.cells, GARDEN_H);
      drawGardenLife(on(b), size.cells, sky, tick++);
    };
    life();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // It moves only while someone can see it.
    let timer: ReturnType<typeof setInterval> | undefined;
    let seen = false;
    const run = () => {
      const go = seen && document.visibilityState === "visible";
      if (go && !timer) timer = setInterval(life, 180);
      if (!go && timer) {
        clearInterval(timer);
        timer = undefined;
      }
    };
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
  }, [size, sky]);

  const px = size?.px ?? 3;
  const wide = px === 4;
  const layer = "pointer-events-none absolute left-0 top-0 block max-w-none [image-rendering:pixelated]";
  const box = { width: (size?.cells ?? 0) * px, height: GARDEN_H * px };
  return (
    <footer
      ref={ref}
      className="relative -mx-4 -mb-[calc(2.5rem+env(safe-area-inset-bottom))] overflow-hidden pb-[env(safe-area-inset-bottom)] md:mx-0 md:mb-0 md:rounded-[26px] md:pb-0"
      style={{ background: LOOKS[sky].stems[2] }}
    >
      <canvas ref={still} width={size?.cells ?? 1} height={GARDEN_H} className={layer} style={box} aria-hidden="true" />
      <canvas ref={live} width={size?.cells ?? 1} height={GARDEN_H} className={layer} style={box} aria-hidden="true" />
      {/* Where Mimo stands: on the grass, left of the tree. */}
      <span data-perch="home" className="absolute left-0 block h-px" style={{ top: GROUND * px, right: (wide ? 40 : 18) * px }} aria-hidden="true" />
      <div className="relative" style={{ height: (wide ? 80 : GARDEN_H) * px }}>
        <div className={`absolute flex ${wide ? "inset-x-12 items-center gap-4" : "inset-x-4 flex-col gap-3"}`} style={{ top: (GROUND + 9) * px }}>
          <nav aria-label="About this app" className="flex justify-center gap-3 md:gap-4">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} className={BOARD}>
                {l.text}
              </Link>
            ))}
          </nav>
          <p lang="la" className={`text-center font-pixel text-[#c9d2ff] ${wide ? "ml-auto text-[20px]" : "text-[17px]"}`}>
            per aspera ad astra
          </p>
        </div>
      </div>
    </footer>
  );
}
