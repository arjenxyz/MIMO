"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { PAINTED, layersOf, onPaint, paintPiece, poseOf, stillOf } from "@/lib/painted";
import { whileHovered } from "@/lib/whileHovered";

/**
 * One of our paintings (lib/painted.ts). `live`: it moves all the time while it is on the screen; "hover": in a list,
 * where one small picture stands for it until the mouse is on its row; false: it never moves.
 */
export function Painted({ id, live, className, style }: { id: string; live: boolean | "hover"; className: string; style?: CSSProperties }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    const c = el?.getContext("2d");
    if (!el || !c) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pose = poseOf(id);
    const quick = live !== true && !id.startsWith("card-");
    let on = true;
    let art: HTMLImageElement[] | null = null;
    let still: HTMLImageElement | null = null;
    let t = pose;
    let wanted = false;
    let began = 0;
    let stop: (() => void) | undefined;
    const paint = () => {
      if (!el.width) return;
      if (art) return paintPiece(c, id, art, t);
      if (!still) return;
      const k = Math.max(el.width / still.width, el.height / still.height);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, el.width, el.height);
      c.imageSmoothingQuality = "high";
      c.drawImage(still, (el.width - still.width * k) / 2, (el.height - still.height * k) / 2, still.width * k, still.height * k);
    };
    // Without a connection its colours stay.
    const load = () => layersOf(id).then((a) => {
      if (!on) return;
      art = a;
      paint();
      if (wanted) go();
    }, () => {});
    const go = () => {
      stop ??= onPaint((now) => {
        began ||= now;
        t = live === true ? now : pose + now - began;
        paint();
      });
    };
    const run = (yes: boolean) => {
      wanted = yes;
      if (yes) {
        if (art) go();
        else void load();
        return;
      }
      stop?.();
      stop = undefined;
      began = 0;
    };
    const fit = new ResizeObserver(() => {
      const k = Math.min(2, window.devicePixelRatio || 1);
      const [w, h] = [Math.round(el.clientWidth * k), Math.round(el.clientHeight * k)];
      if (!w || !h || (w === el.width && h === el.height)) return;
      el.width = w;
      el.height = h;
      paint();
    });
    fit.observe(el);
    let first = true;
    const seen = new IntersectionObserver((e) => {
      const here = e[e.length - 1].isIntersecting;
      if (live === true && !calm) return run(here);
      if (!here || !first) return;
      first = false;
      if (quick) void stillOf(id).then((s) => on && ((still = s), art || paint()), () => {});
      else void load();
    }, { rootMargin: "120px" });
    seen.observe(el);
    const free = live === "hover" && !calm ? whileHovered(el, (yes) => {
      run(yes);
      if (!yes) {
        t = pose;
        paint();
      }
    }) : undefined;
    return () => {
      on = false;
      free?.();
      run(false);
      fit.disconnect();
      seen.disconnect();
    };
  }, [id, live]);
  const sky = PAINTED[id].sky;
  return <canvas ref={ref} width={0} height={0} aria-hidden="true" className={className} style={{ ...(sky && !id.startsWith("card-") && { background: `linear-gradient(180deg,${sky.join()})` }), ...style }} />;
}
