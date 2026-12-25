"use client";

import { useEffect, useRef, useState } from "react";
import { onStep } from "@/lib/marketFrames";
import { isPainted } from "@/lib/painted";
import { HILL_H } from "@/lib/pixelHill";
import { whileHovered } from "@/lib/whileHovered";
import { Painted } from "./Painted";

type Drawings = Pick<typeof import("@/lib/marketCards"), "CARD_SCENES" | "cardPen" | "paintCardBack">;

/** The moving picture of a card. It fills its box; the ground is at the bottom. `small`: the whole width in a small box of a list, where it moves only under the mouse. */
export function MovingCard({ id, small = false }: { id: string; small?: boolean }) {
  if (isPainted(id)) return <Painted id={id} live={small ? "hover" : true} className="pointer-events-none absolute inset-0 h-full w-full" />;
  return <PixelCard id={id} small={small} />;
}

function PixelCard({ id, small }: { id: string; small: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [lib, setLib] = useState<Drawings | null>(null);
  useEffect(() => {
    let on = true;
    // Without a connection the colours of the card stay.
    const from: Promise<Drawings> = id.startsWith("card-set-") ? import("@/lib/marketSets") : import("@/lib/marketCards");
    from.then((m) => on && setLib(m), () => {});
    return () => {
      on = false;
    };
  }, [id]);
  useEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    const c = el?.getContext("2d");
    const scene = lib?.CARD_SCENES.find((s) => s.id === id);
    if (!el || !box || !c || !lib || !scene) return;
    const back = document.createElement("canvas");
    // What stands still is painted once, only the rest is painted again.
    let g: ReturnType<Drawings["cardPen"]> | null = null;
    let tick = 40;
    const paint = () => {
      if (!g) return;
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(back, 0, 0);
      c.restore();
      scene.live(g, tick);
    };
    const fit = new ResizeObserver(() => {
      const [wide, tall] = [box.clientWidth, box.clientHeight];
      if (!wide || !tall) return;
      // On the card one pixel of the picture is two on the screen. In a small box it is painted big and made smaller.
      const w = small ? 160 : Math.ceil(wide / 2);
      const h = small ? Math.round((160 * tall) / wide) : Math.ceil(tall / 2);
      const k = small ? 3 : 1;
      el.width = back.width = w * k;
      el.height = back.height = h * k;
      if (!small) el.style.width = `${w * 2}px`;
      if (!small) el.style.height = `${h * 2}px`;
      const top = h - HILL_H;
      const b = back.getContext("2d");
      if (!b) return;
      b.setTransform(k, 0, 0, k, 0, top * k);
      lib.paintCardBack(lib.cardPen(b, w, top), scene);
      c.setTransform(k, 0, 0, k, 0, top * k);
      g = lib.cardPen(c, w, top);
      paint();
    });
    fit.observe(box);
    let stop: (() => void) | undefined;
    const run = (on: boolean) => {
      if (on) stop ??= onStep(() => (tick++, paint()));
      else {
        stop?.();
        stop = undefined;
      }
    };
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const free = small && !calm ? whileHovered(el, run) : undefined;
    const seen = calm || small ? null : new IntersectionObserver((e) => run(e[e.length - 1].isIntersecting));
    seen?.observe(el);
    return () => {
      free?.();
      run(false);
      fit.disconnect();
      seen?.disconnect();
    };
  }, [lib, id, small]);
  return (
    <span className="pointer-events-none absolute inset-0 block overflow-hidden" aria-hidden="true">
      <canvas ref={ref} className={small ? "absolute inset-0 h-full w-full" : "absolute bottom-0 left-0 max-w-none [image-rendering:pixelated]"} />
    </span>
  );
}
