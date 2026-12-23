"use client";

import Link from "next/link";
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { drawBurrow } from "@/lib/burrow";
import { LOOKS, type Sky } from "@/lib/meadow";
import { PAL_W } from "@/lib/pixelPal";
import { Icon } from "../Icon";

const LINK =
  "tap inline-flex flex-auto min-h-[52px] items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-white/10 px-3 font-show text-[clamp(14px,4.2vw,17px)] font-bold text-white transition-colors hover:bg-hl hover:text-[#15171e] md:flex-none md:px-6";

/**
 * Everything below the meadow: the soil with the week, the words and the smaller ways in,
 * then Mimo's room, and the end of the page. It hangs on to the meadow without a gap.
 */
export function Underground({ sky, children }: { sky: Sky; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setW(Math.round(el.clientWidth));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const wide = w >= 900;
  const h = wide ? 282 : 236;
  const art = useMemo(() => (w ? drawBurrow({ width: w, height: h, sky }) : null), [w, h, sky]);
  const look = LOOKS[sky];
  // By day Mimo stands under the lamp; at night it goes to bed.
  const spot = art && (sky === "night" ? art.bed : art.stand);
  return (
    <div
      ref={ref}
      className="relative -mx-4 -mb-[calc(2.5rem+env(safe-area-inset-bottom))] overflow-hidden pb-[env(safe-area-inset-bottom)] text-white md:mx-0 md:mb-0 md:rounded-b-[26px] md:pb-0"
      style={{ background: look.stems[2] }}
    >
      <div className="relative">{children}</div>
      <div className="relative" style={{ height: h }} aria-hidden="true">
        {art && spot && (
          <>
            <svg className="block" width={w} height={h} viewBox={`0 0 ${w} ${h}`} dangerouslySetInnerHTML={{ __html: art.svg }} />
            <span data-perch="home" className="absolute block h-px" style={{ left: spot.x - PAL_W * (wide ? 2 : 1.5), top: spot.y, width: PAL_W * (wide ? 4 : 3) }} />
          </>
        )}
      </div>
      <footer className={`flex px-[22px] pt-8 md:px-8 md:pb-10 md:pt-9 xl:px-12 ${wide ? "items-center justify-between" : "flex-col gap-6 pb-8"}`}>
        <p>
          <span lang="la" className="block font-show text-[clamp(27px,8vw,34px)] font-extrabold leading-tight tracking-[-0.03em]">
            per aspera ad <span className="text-hl">astra</span>
            <svg viewBox="0 0 20 20" className="ml-1.5 inline-block h-[0.55em] w-[0.55em] -translate-y-[0.55em] text-hl" aria-hidden="true">
              <path d="M10 0c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10Z" fill="currentColor" />
            </svg>
          </span>
          <span className="mt-1 block text-[16px] text-[#b9c6ff]">Through hard work to the stars.</span>
        </p>
        <nav aria-label="About this app" className="flex gap-3">
          <Link href="/rehber" className={LINK}>
            <Icon name="help" size={20} className="hidden shrink-0 min-[430px]:block" /> How MIMO works
          </Link>
          <Link href="/about" className={LINK}>
            <Icon name="info" size={20} className="hidden shrink-0 min-[430px]:block" /> About MIMO
          </Link>
        </nav>
      </footer>
    </div>
  );
}
