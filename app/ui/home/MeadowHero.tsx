"use client";

import Link from "next/link";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { drawMeadow, LOOKS, type Sky } from "@/lib/meadow";
import { Icon } from "../Icon";
import { PixelPal, type PalMood } from "./PixelPal";

type Size = { w: number; h: number; horizon: number; big: number };

/** The picture always leaves the button on the first screen, also on a small phone. */
function sizeFor(w: number, screen: number): Size {
  const fit = (low: number, high: number, bars: number) => Math.round(Math.min(high, Math.max(low, screen - bars)));
  if (w >= 900) {
    const h = fit(520, 600, 104);
    return { w, h, horizon: h * 0.535, big: h * 0.36 };
  }
  if (w >= 560) {
    const h = fit(540, 620, 104);
    return w >= 680 ? { w, h, horizon: h * 0.44, big: h * 0.34 } : { w, h, horizon: h * 0.38, big: h * 0.3 };
  }
  const h = fit(510, 640, 64);
  return h < 570 ? { w, h, horizon: h * 0.37, big: h * 0.285 } : { w, h, horizon: h * 0.4, big: h * 0.315 };
}

const GO =
  "press tap flex min-h-[60px] w-full items-center justify-between gap-3 rounded-2xl bg-hl px-5 font-show text-[clamp(18px,5vw,20px)] font-bold tracking-[-0.01em] text-[#15171e] transition-[filter,transform] hover:brightness-95 disabled:opacity-60";

/**
 * The top of the home page: today's session inside a meadow made of the learner's own words.
 * Each started word is a flower; the words that are fading hang their heads and carry their name.
 */
export function MeadowHero({
  sky,
  hello,
  name,
  line,
  fading,
  weak,
  reviewsLeft,
  newLeft,
  learned,
  action,
  going,
  onKeepGoing,
}: {
  sky: Sky;
  hello: string;
  name?: string;
  line: string;
  /** The words closest to being forgotten, weakest first. */
  fading: string[];
  /** All fading words, also the ones that aren't drawn. */
  weak: number;
  reviewsLeft: number;
  newLeft: number;
  learned: number;
  action: "start" | "more" | "practice";
  going: boolean;
  onKeepGoing: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const [size, setSize] = useState<Size | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Only a new width draws again: a phone's address bar changes the height all the time.
    const measure = () => {
      const w = Math.round(el.clientWidth);
      if (w) setSize((s) => (s?.w === w ? s : sizeFor(w, window.innerHeight)));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  // On phones the top bar takes the colour of the sky while this page is open.
  useLayoutEffect(() => {
    const root = document.documentElement;
    const bar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const before = bar?.content;
    root.dataset.sky = sky;
    root.style.setProperty("--sky", LOOKS[sky].top);
    if (bar && window.matchMedia("(max-width: 767px)").matches) bar.content = LOOKS[sky].top;
    return () => {
      delete root.dataset.sky;
      root.style.removeProperty("--sky");
      if (bar && before) bar.content = before;
    };
  }, [sky]);

  const bloom = Math.max(0, learned - weak);
  const hanging = Math.min(3, fading.length);
  const sprouts = action === "start" ? newLeft : 0;
  const art = useMemo(
    () => (size ? drawMeadow({ width: size.w, height: size.h, horizon: size.horizon, big: size.big, sky, bloom, fading: hanging, sprouts }) : null),
    [size, sky, bloom, hanging, sprouts],
  );
  const wide = (size?.w ?? 0) >= 900;
  // From here on the numbers and the button stand side by side.
  const row = (size?.w ?? 0) >= 680;
  // A narrow phone has room for two names; the third flower stays without one.
  const named = (size?.w ?? 0) >= 560 ? 3 : 2;
  // Mimo walks along the top of the numbers and the button. It is drawn outside the meadow, so it can fly down the page.
  const foot = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState<{ left: number; top: number; floor: number } | null>(null);
  useLayoutEffect(() => {
    if (foot.current && ref.current && size) setSpot({ left: ref.current.offsetLeft, top: ref.current.offsetTop, floor: foot.current.offsetTop });
  }, [size, row]);
  const mood: PalMood = hanging > 0 ? "water" : action === "start" ? "walk" : sky === "night" ? "sleep" : "happy";
  const layer = "pointer-events-none absolute left-0 top-0 block";

  return (
    <>
      <section ref={ref} className="relative -mx-4 -mt-5 overflow-hidden text-white md:mx-0 md:mt-0 md:rounded-t-[26px]" style={{ height: size?.h ?? 600, background: LOOKS[sky].top }}>
        {art && size && (
          <div aria-hidden="true">
            <svg className={layer} width={size.w} height={size.h} viewBox={`0 0 ${size.w} ${size.h}`} dangerouslySetInnerHTML={{ __html: art.back }} />
            <svg className={layer} width={size.w} height={size.h} viewBox={`0 0 ${size.w} ${size.h}`} dangerouslySetInnerHTML={{ __html: art.front }} />
            {art.tags.slice(0, named).map((t, i) => (
              <span
                key={fading[i]}
                className="absolute max-w-[132px] -translate-x-1/2 -translate-y-1/2 truncate rounded-md bg-white px-2.5 py-[3px] font-show text-[15px] font-bold leading-snug text-[#15171e]"
                style={{ left: t.x, top: t.y }}
              >
                {fading[i]}
              </span>
            ))}
          </div>
        )}

        <div className={`relative ${wide ? "px-12 pt-10" : "px-[22px] pt-3.5 md:px-8 md:pt-8"}`}>
          <h1 className={`font-show font-extrabold leading-[0.97] tracking-[-0.035em] ${wide ? "text-[76px]" : "text-[clamp(34px,11.4vw,50px)] md:text-[60px]"}`}>
            {hello}
            {name && ","}
            {name && <span className="block truncate pb-[0.12em]">{name}</span>}
          </h1>
          <p className={`leading-snug ${name ? "mt-1.5" : "mt-3"} ${wide ? "text-[20px]" : "max-w-[58%] text-[17px] md:max-w-[560px]"}`}>{line}</p>
        </div>

        <div
          ref={foot}
          data-tour="session"
          className={`absolute inset-x-0 bottom-0 flex ${row ? `items-end justify-between gap-8 pb-8 ${wide ? "px-12" : "px-8"}` : "flex-col gap-4 px-[22px] pb-[22px] md:px-8 md:pb-8"}`}
        >
          <dl className="flex gap-7 min-[380px]:gap-9">
            {[
              { n: reviewsLeft, label: "to review" },
              { n: newLeft, label: newLeft === 1 ? "new word" : "new words" },
              { n: learned, label: "learned" },
            ].map((x) => (
              <div key={x.label} className="flex flex-col-reverse">
                <dt className="mt-0.5 whitespace-nowrap text-[15px] text-[#c9d2ff]">{x.label}</dt>
                <dd className="font-show text-[42px] font-extrabold leading-none tracking-[-0.03em] tabular-nums">{x.n}</dd>
              </div>
            ))}
          </dl>
          <div className={wide ? "w-[330px]" : row ? "w-[300px]" : ""}>
            {action === "more" ? (
              <button type="button" disabled={going} onClick={onKeepGoing} className={GO}>
                Learn a few more <Icon name="arrow" size={22} />
              </button>
            ) : (
              <Link href={action === "start" ? "/study" : "/practice"} className={GO}>
                {action === "start" ? "Start today’s session" : "Practice"} <Icon name="arrow" size={22} />
              </Link>
            )}
          </div>
        </div>
      </section>
      {art && size && spot && <PixelPal key={`${size.w}-${mood}`} left={spot.left} top={spot.top} width={size.w} floor={spot.floor} scale={wide ? 4 : 3} mood={mood} flowers={art.tags} />}
    </>
  );
}
