"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Sky } from "@/lib/meadow";
import { CLOUD, POND, STARS, drawReeds, drawRidge } from "@/lib/pond";
import { SPOT_BOX } from "@/lib/pondSpots";
import { Icon } from "../Icon";
import { SkyDecor, WaterDecor } from "./DayDecor";
import { PixelPal } from "../home/PixelPal";
import { Art, At, Fish, Pad, Wave } from "./bits";
import { isDark, useSky } from "./useSky";

/** The headings under the water. */
export const POND_H2 = "font-show text-[24px] font-bold leading-tight tracking-[-0.02em]";

const BACK = "tap -ml-2 mb-1 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 text-[16px] font-semibold hover:bg-white/15";

/** The place a scene is drawn in: `w` is the whole picture, `side` the part behind the menu, `x` a share of the rest. */
export type Room = { w: number; side: number; room: number; wide: boolean; sky: Sky; x: (percent: number) => number };

type Props = {
  title: ReactNode;
  /** For a title of more than about 24 letters: two smaller lines, away from the sun and the top bar. */
  longTitle?: boolean;
  note?: ReactNode;
  /** A page to go back to, over the title. */
  back?: { href?: string; onClick?: () => void; label: string };
  children: ReactNode;
  /** How wide the page under the water gets on a big screen, in px. */
  max?: number;
  /** Hides the picture for now, for a part of the page that needs the whole window. */
  bare?: boolean;
} & (
  | { /** What floats beside the title (lib/pondSpots.ts). */ spot: string; scene?: undefined; line?: undefined; height?: undefined }
  | { /** The page's own picture. It marks Mimo's place with data-perch="pad". */ scene: (room: Room) => ReactNode; line: (wide: boolean) => number; height: (wide: boolean) => number; spot?: undefined }
);

/**
 * The frame of MIMO's main pages: sky and water with the title on top, and the page itself on
 * plain paper under the waves. It is one picture with the menus, so it goes up to every edge.
 */
export function PondPage({ title, longTitle = false, note, back, children, max = 1040, bare = false, spot, scene, line, height }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const band = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; room: number; text: number; end: number } | null>(null);
  const sky = useSky() ?? "day";
  const look = POND[sky];
  const dark = isDark(sky);

  useLayoutEffect(() => {
    const [el, box, words] = [ref.current, inner.current, head.current];
    if (!el || !box || !words) return;
    const measure = () => {
      const left = box.getBoundingClientRect().left;
      const end = Math.max(0, ...[...words.children].map((c) => c.getBoundingClientRect().right - left));
      const next = { w: Math.round(el.clientWidth), room: Math.round(box.clientWidth), text: Math.round(words.offsetHeight), end: Math.round(end) };
      if (next.w && next.room) setSize((s) => (s?.w === next.w && s.room === next.room && s.text === next.text && s.end === next.end ? s : next));
    };
    measure();
    const watch = new ResizeObserver(measure);
    [el, box, words].forEach((x) => watch.observe(x));
    return () => watch.disconnect();
  }, []);

  // What is off the screen stands still, so a phone only draws what is seen.
  useEffect(() => {
    if (!band.current || typeof IntersectionObserver === "undefined") return;
    const watch = new IntersectionObserver((list) => list.forEach((e) => e.target.classList.toggle("pond-still", !e.isIntersecting)));
    watch.observe(band.current);
    return () => watch.disconnect();
  }, []);

  const w = size?.w ?? 0;
  const room = size?.room ?? 0;
  const text = size?.text ?? 0;
  const side = w - room;
  // Under 768 px the phone's top bar is on the page, which the wide picture has no room for.
  const wide = room >= 680 && w >= 768;
  const x = (p: number) => side + (room * p) / 100;
  // A page with its own picture knows its heights; the others leave room for their words.
  const L = line ? line(wide) : wide ? Math.max(192, text - 20) : text + 70;
  const H = height ? height(wide) : wide ? L + 112 : L + 92;
  const r = wide ? 40 : 30;
  // The sun stands clear of the title: white words on it are hard to read.
  const sun = wide ? side + Math.max(room * 0.6, Math.min(room * 0.72, (size?.end ?? 0) + 24 + r)) : x(88);
  // Stars stay clear of the words.
  const free = (a: number, b: number) => a > (wide ? 58 : 72) || ((L + 30) * b) / 100 > text + 8;

  return (
    <div className="relative">
      <div ref={ref} className="pond-page relative bg-paper">
        <div ref={band} className={`relative overflow-hidden text-white ${bare ? "hidden" : ""}`} style={{ height: size ? H : undefined, minHeight: 270, background: look.water[1] }}>
          {size && (
            <>
              <div className="absolute inset-x-0 top-0" style={{ height: L + 30, background: `linear-gradient(${look.sky[0]}, ${look.sky[1]} 55%, ${look.sky[2]} ${L + 40}px)` }} aria-hidden="true">
                {dark && (
                  <svg className="absolute inset-0 h-full w-full" fill="#dfe6ff">
                    {STARS.slice(0, sky === "night" ? 54 : 24)
                      .filter(([a, b]) => free(a, b))
                      .map(([a, b, q], i) => (
                        <circle key={i} cx={`${a}%`} cy={`${b}%`} r={q * 0.8} opacity=".8" />
                      ))}
                  </svg>
                )}
                <At x={sun - r} y={L * (wide ? 0.62 : 0.5) - r}>
                  <div
                    className="pond-sun relative rounded-full"
                    style={{ width: r * 2, height: r * 2, background: sky === "night" ? "#eef1ff" : "#e9ff5e", boxShadow: `0 0 70px 26px ${sky === "night" ? "rgba(223,230,255,.22)" : "rgba(233,255,94,.4)"}` }}
                  />
                </At>
                {CLOUDS.filter((_, i) => wide || i > 0).map(([p, q, k, near], i) => (
                  <At key={i} x={x(p)} y={L * q} className="pond-drift">
                    <Art art={CLOUD} box={[-62, -46, 124, 66]} s={k * (wide ? 1 : 0.7)} style={{ fill: look.clouds[near] }} />
                  </At>
                ))}
                <SkyDecor dark={dark} />
                <svg className="absolute left-0" style={{ top: L - 50 }} width={w} height={80}>
                  <path d={drawRidge(w, 80, 26, 9, 0.5, 150)} fill={look.hills[0]} />
                  <path d={drawRidge(w, 80, 40, 6, 2.8, 110)} fill={look.hills[1]} />
                </svg>
              </div>
              <div className="absolute inset-x-0 bottom-0" style={{ top: L }} aria-hidden="true">
                <div className="absolute inset-x-0 bottom-0 top-10" style={{ background: `linear-gradient(${look.waves[1]}, ${look.water[0]} 40px, ${look.water[1]} 220px, ${look.water[2]} 460px)` }} />
                <div className="absolute left-0 top-0">
                  <Wave w={w} h={42} fill={look.waves[0]} back />
                </div>
                <div className="absolute left-0 top-2">
                  <Wave w={w} h={34} fill={look.waves[1]} />
                </div>
                {wide && (
                  <At x={w - 62} y={-104}>
                    <Art art={drawReeds([90, 132, 100])} box={[-18, -150, 76, 150]} />
                  </At>
                )}
              </div>
            </>
          )}
          <div className="absolute inset-0 pl-[var(--side)]">
            <div ref={inner} className="relative h-full">
              <div ref={head} className={wide ? "px-11 pt-[38px]" : "px-[22px] pt-[var(--head,78px)]"}>
                {back &&
                  (back.href ? (
                    <Link href={back.href} className={BACK}>
                      <Icon name="back" size={18} /> {back.label}
                    </Link>
                  ) : (
                    <button type="button" onClick={back.onClick} className={BACK}>
                      <Icon name="back" size={18} /> {back.label}
                    </button>
                  ))}
                <h1 className={`w-fit font-show font-extrabold leading-none tracking-[-0.035em] ${wide ? (longTitle ? "max-w-[430px] text-[42px]" : "text-[60px]") : `max-w-[82%] ${longTitle ? "text-[34px]" : "text-[42px]"}`}`}>{title}</h1>
                {note && <p className={`mt-2 w-fit leading-snug ${wide ? "max-w-[430px] text-[18px]" : "max-w-[78%] text-[16px]"}`}>{note}</p>}
              </div>
            </div>
          </div>
          {size && scene?.({ w, side, room, wide, sky, x })}
          {size && spot && <Spot art={spot} x={x} side={side} line={L} height={H} wide={wide} end={side + (size?.end ?? 0)} />}
          <div className="absolute bottom-0 left-0" aria-hidden="true">
            {size && (
              <svg className="block" width={w} height={26}>
                <path d={drawRidge(w, 27, 13, 5, 1.2, 120)} className="fill-paper" />
              </svg>
            )}
          </div>
        </div>
        <div className="pond-body pl-[var(--side)] text-ink">
          <div className={wide ? "px-11 pb-16 pt-7" : "px-[22px] pb-[calc(2.5rem+env(safe-area-inset-bottom))] pt-5"}>
            <div style={{ maxWidth: max }} className={bare ? "mx-auto" : undefined}>{children}</div>
          </div>
        </div>
      </div>
      {size && !bare && <PixelPal key={`${w}-${room}-${sky === "night"}`} scale={wide ? 3 : 2.5} mood={sky === "night" ? "sleep" : "walk"} stay={!!spot} />}
    </div>
  );
}

/** Across, down (share of the sky), size, far or near. */
const CLOUDS: [number, number, number, 0 | 1][] = [
  [45, 0.4, 0.6, 0],
  [84, 0.72, 0.75, 1],
  [70, 0.86, 0.5, 1],
];

/** One thing on the water beside the title, and Mimo on its pad next to it. */
function Spot({ art, x, side, line, height, wide, end }: { art: string; x: (p: number) => number; side: number; line: number; height: number; wide: boolean; /** Where the title’s words end. */ end: number }) {
  const s = wide ? 1.05 : 0.68;
  const cx = x(wide ? 80 : 72);
  const pad = wide ? 0.85 : 0.7;
  const px = x(wide ? 60 : 24);
  const top = line + (wide ? 26 : 22);
  // The day's own thing on the water stands between the words and Mimo; with little room it is small, with none it stays away.
  const [from, to] = [end + 18, px - 65 * pad - 4];
  const ds = wide ? Math.min(0.82, (to - from) / 82) : 0.5;
  const dx = wide ? Math.max(x(44), from + 41 * ds) : x(48);
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      <div className="absolute inset-y-0 right-0" style={{ left: side }}>
        <Fish colour="lime" s={0.42} y={height - 44} time={27} late={9} rest={44} />
      </div>
      <At x={cx - 75 * s} y={top + 24 * s}>
        <span className="block h-2 rounded-full bg-white/30" style={{ width: 150 * s }} />
      </At>
      <At x={cx - 84 * s} y={top - 134 * s} className="pond-bob" style={{ ["--bob" as string]: "4px" }}>
        <Art art={art} box={SPOT_BOX} s={s} />
      </At>
      {ds >= 0.45 && <WaterDecor x={Math.min(dx, wide ? to - 41 * ds : dx)} y={top - (wide ? 6 : 10)} s={ds} />}
      <At x={px - 65 * pad} y={top - 38 * pad}>
        <Pad s={pad} late={2} />
      </At>
      <span data-perch="pad" className="absolute block h-px" style={{ left: px - (wide ? 52 : 42), width: wide ? 104 : 84, top: top + 28 * pad }} />
    </div>
  );
}
