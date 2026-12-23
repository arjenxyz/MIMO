"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { WORD_STAR, drawBalloon, type Balloon } from "@/lib/pond";
import { Icon } from "../Icon";
import { Mark } from "../Mark";
import { Art, At } from "../pond/bits";
import { PondScene } from "../pond/PondScene";
import { isDark, useSky } from "../pond/useSky";

const useEarly = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Words in the sky: `x` and `y` in % of the sky, `s` the size. Balloons by day, stars at night. */
type Word = { en: string; colour: Balloon["colour"]; x: number; y: number; s: number };
const WIDE: Word[] = [
  { en: "friend", colour: "coral", x: 10, y: 38, s: 0.95 },
  { en: "journey", colour: "lime", x: 22, y: 74, s: 0.55 },
  { en: "decide", colour: "pink", x: 90, y: 66, s: 0.8 },
  { en: "improve", colour: "white", x: 77, y: 80, s: 0.45 },
];
const TALL: Word[] = [
  { en: "friend", colour: "coral", x: 15, y: 79, s: 0.42 },
  { en: "decide", colour: "lime", x: 85, y: 77, s: 0.48 },
];

/** The first screen of all: the whole window is the pond, with the words in the sky and Mimo and friends on their leaves. */
export function WelcomePond({ showSignIn, onSignIn, title, note, children }: { showSignIn: boolean; onSignIn: () => void; title: ReactNode; note: ReactNode; children: ReactNode }) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const sky = useSky() ?? "day";
  const dark = isDark(sky);
  useEarly(() => {
    // Only a new width counts on a phone: its bars come and go while scrolling.
    const measure = () => setSize((s) => (s && s.w === window.innerWidth && window.innerWidth < 768 ? s : { w: document.documentElement.clientWidth, h: window.innerHeight }));
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  if (!size) return <div className="pond-page min-h-[100dvh] bg-[#1b46d6]" />;

  const wide = size.w >= 760;
  const h = Math.max(size.h, wide ? 660 : 690);
  const line = Math.round(h * (wide ? 0.6 : 0.565));
  const scale = wide ? Math.min(6.5, h / 140) : 4.4;
  return (
    <section lang="en" className="pond-page relative overflow-hidden text-white" style={{ height: h }}>
      <PondScene h={h} line={line} act="hop" friends scale={scale} sky={wide ? { sun: [86, 0.2], clouds: [[4, 0.72], [66, 0.86]] } : { sun: size.w < 360 ? [58, 0.78] : [35, 0.53], clouds: [[2, 0.9], [66, 0.92]] }} shore={false} style={{ position: "absolute", inset: 0 }}>
        {(wide ? WIDE : size.w < 360 ? [] : TALL).map((b, i) => (
          <At key={b.en} x={`${b.x}%`} y={(line * b.y) / 100} className="pond-bob" style={{ animationDuration: `${5 + i}s`, animationDelay: `-${i * 1.3}s` }}>
            <div className="flex w-0 -translate-y-1/2 flex-col items-center">
              {dark ? (
                <Art art={WORD_STAR} box={[-20, -20, 40, 40]} s={0.7 + b.s} className="shrink-0" />
              ) : (
                <Art art={drawBalloon(b.colour)} box={[-62, -64, 124, 176]} s={b.s} className="shrink-0" />
              )}
              <span className={`mt-1 rounded-md bg-white px-2 py-0.5 font-show font-bold leading-snug text-[#15171e] ${wide ? "text-[17px]" : "text-[14px]"}`}>{b.en}</span>
            </div>
          </At>
        ))}
      </PondScene>

      <div className="absolute inset-x-0 top-0 z-10 flex h-16 items-center justify-between px-4 sm:h-[78px] sm:px-8">
        <Link href="/" className="tap flex items-center gap-2.5 font-show text-[25px] font-bold tracking-[-0.03em] sm:text-[28px]" aria-label="MIMO home">
          <Mark size={30} className="rounded-[9px]" />
          mimo
        </Link>
        {showSignIn && (
          <button type="button" onClick={onSignIn} className="tap flex min-h-[44px] items-center gap-2 rounded-2xl bg-white/15 px-4 text-[16px] font-semibold hover:bg-white/25">
            <Icon name="user" size={19} /> Sign in
          </button>
        )}
      </div>

      <div className="stagger absolute inset-x-0 z-10 px-5 text-center" style={{ top: wide ? Math.max(96, line * 0.2) : 84 }}>
        <h1 className="font-show text-[39px] font-extrabold leading-[1.02] [text-wrap:balance] tracking-[-0.035em] md:text-[clamp(52px,5.2vw,82px)]">{title}</h1>
        <p className="mx-auto mt-3.5 max-w-[330px] text-[17px] leading-snug text-white/90 md:max-w-[440px] md:text-[20px]">{note}</p>
      </div>

      <div className="absolute inset-x-0 z-10 flex flex-col items-center gap-6 px-5" style={{ top: line + (wide ? Math.min(172, (h - line) * 0.52) : 140) }}>
        {children}
      </div>
    </section>
  );
}
