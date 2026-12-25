"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { bannerArt, itemUrl, type MarketItem } from "@/lib/market";
import { FRAME, FRAME_SCALE, onStep, paintFrame } from "@/lib/marketFrames";
import { whileHovered } from "@/lib/whileHovered";
import { isPainted } from "@/lib/painted";
import { DockPicture } from "./DockPicture";
import { Painted } from "./Painted";

/** One of our own frames. It moves all the time with `live`; in a list it moves while the mouse is on its row. */
function MovingFrame({ id, live, ...rest }: { id: string; live: boolean; className: string; style: CSSProperties }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let t = 0;
    let stop: (() => void) | undefined;
    paintFrame(el, id, 0);
    const run = (on: boolean) => {
      if (on) stop ??= onStep(() => paintFrame(el, id, ++t));
      else {
        stop?.();
        stop = undefined;
      }
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (live) {
      const seen = new IntersectionObserver((e) => run(e[e.length - 1].isIntersecting));
      seen.observe(el);
      return () => {
        seen.disconnect();
        run(false);
      };
    }
    return whileHovered(el, (on) => {
      run(on);
      if (!on) paintFrame(el, id, (t = 0));
    });
  }, [id, live]);
  return <canvas ref={ref} width={FRAME * 2} height={FRAME * 2} aria-hidden="true" {...rest} />;
}

/** A face with a frame around it. The frame takes no room of its own, so nothing next to it moves. */
export function Framed({ item, size, live = false, children }: { item: MarketItem | undefined; size: number; live?: boolean; children: ReactNode }) {
  const [broken, setBroken] = useState<string | null>(null);
  if (!item) return <>{children}</>;
  const wide = Math.round(size * FRAME_SCALE);
  const src = itemUrl(item);
  const place = { className: "pointer-events-none absolute max-w-none select-none object-contain", style: { width: wide, height: wide, left: (size - wide) / 2, top: (size - wide) / 2 } };
  return (
    <span className="relative block shrink-0" style={{ width: size, height: size }}>
      {children}
      {!src && isPainted(item.id) ? (
        <Painted id={item.id} live={live || "hover"} {...place} />
      ) : !src ? (
        <MovingFrame id={item.id} live={live} {...place} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        src !== broken && <img src={src} alt="" aria-hidden="true" onError={() => setBroken(src)} {...place} />
      )}
    </span>
  );
}

/** A banner from the Market: a drawing that moves, or the picture the developer added. */
export function BannerArt({ item, still = false }: { item: MarketItem; still?: boolean | "hover" }) {
  const url = itemUrl(item);
  if (!url && isPainted(item.id)) return <Painted id={item.id} live={still === "hover" ? still : !still} className="absolute inset-0 h-full w-full" />;
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <DockPicture id={bannerArt(item.id)} still={still} />;
}
