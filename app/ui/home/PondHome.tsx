"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Sky } from "@/lib/meadow";
import { PAL_H, PAL_W } from "@/lib/pixelPal";
import { CLOUD, FADING_BALLOON, FADING_STAR, HOUSE, POND, SHELL, STARS, TALL_FADING, TALL_SKY, WIDE_FADING, WIDE_SKY, WORD_STAR, drawBalloon, drawReeds, drawRidge } from "@/lib/pond";
import { Icon } from "../Icon";
import { SkyDecor, WaterDecor } from "../pond/DayDecor";
import { useTheme } from "../pond/useTheme";
import { Art, At, Bubbles, Duck, Fish, Pad, Wave, Weed } from "../pond/bits";
import { isDark } from "../pond/useSky";
import { PixelPal, type PalMood } from "./PixelPal";

/** `w`: the whole window; `side`: the part under the menu; `line`: how far down the water starts. */
type Size = { w: number; side: number; line: number };
/** The right and lower end of the greeting, from the corner of the window. */
type Text = { right: number; bottom: number };

/** The wide picture needs its room, and a window without the phone's top bar (768 px and up). */
const isWide = (room: number, w: number) => room >= 680 && w >= 768;

/** The water line leaves the numbers and the button on the first screen, also on a small phone. */
function lineFor(room: number, w: number, screen: number) {
  const fit = (low: number, high: number, v: number) => Math.round(Math.min(high, Math.max(low, v)));
  return isWide(room, w) ? fit(440, 620, screen - 200) : fit(352, 540, screen - 208);
}

const GO =
  "press tap flex min-h-[60px] w-full items-center justify-between gap-3 rounded-2xl bg-hl px-5 font-show text-[clamp(18px,5vw,20px)] font-bold tracking-[-0.01em] text-[#15171e] transition-[filter,transform] hover:brightness-95 disabled:opacity-60";
const LINK =
  "tap inline-flex min-h-[52px] flex-auto items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-white/10 px-3 font-show text-[clamp(14px,4.2vw,17px)] font-bold text-white transition-colors hover:bg-hl hover:text-[#15171e] md:px-5";

/**
 * The home page is one picture behind everything, also behind the menus: a sky where each started
 * word is a hot-air balloon, and a pond with the day's numbers, the week and the words in the water.
 * A fading word is a balloon that loses its air and carries its name. In the evening and at night the
 * words are stars instead, and the fish sleep. Mimo's home stands on the sand.
 */
export function PondHome({
  sky,
  hello,
  name,
  line,
  fading,
  weak,
  reviewsLeft,
  newLeft,
  started,
  action,
  going,
  onKeepGoing,
  children,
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
  started: number;
  action: "start" | "more" | "practice";
  going: boolean;
  onKeepGoing: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size | null>(null);
  const words = useRef<HTMLDivElement>(null);
  const [text, setText] = useState<Text | null>(null);
  const look = POND[sky];

  useLayoutEffect(() => {
    const el = ref.current;
    const box = inner.current;
    if (!el || !box) return;
    // Only a new width draws again: a phone's address bar changes the height all the time.
    const measure = () => {
      const w = Math.round(el.clientWidth);
      const room = Math.round(box.clientWidth);
      if (w) setSize((s) => (s?.w === w && s.side === w - room ? s : { w, side: w - room, line: lineFor(room, w, window.innerHeight) }));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    watch.observe(box);
    return () => watch.disconnect();
  }, []);

  // The balloons leave room for the greeting, however long it is.
  useLayoutEffect(() => {
    if (!size || !words.current || !ref.current) return;
    const page = ref.current.getBoundingClientRect();
    const ends: DOMRect[] = [];
    const walk = document.createTreeWalker(words.current, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(walk.currentNode);
      ends.push(range.getBoundingClientRect());
    }
    setText({ right: Math.max(...ends.map((e) => e.right)) - page.left, bottom: Math.max(...ends.map((e) => e.bottom)) - page.top });
  }, [size, hello, name, line]);

  // The page around the picture has no edges while it is open (globals.css).
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.sky = sky;
    root.style.setProperty("--pond-floor", look.floor);
    return () => {
      delete root.dataset.sky;
      root.style.removeProperty("--pond-floor");
    };
  }, [sky, look.floor]);

  // What is off the screen stands still, so a phone only draws what is seen.
  const drawn = size !== null;
  useEffect(() => {
    if (!ref.current || typeof IntersectionObserver === "undefined") return;
    const watch = new IntersectionObserver((list) => list.forEach((e) => e.target.classList.toggle("pond-still", !e.isIntersecting)));
    ref.current.querySelectorAll("[data-scene]").forEach((el) => watch.observe(el));
    return () => watch.disconnect();
  }, [drawn]);

  const room = size ? size.w - size.side : 0;
  const wide = isWide(room, size?.w ?? 0);
  const hanging = Math.min(3, fading.length);
  const mood: PalMood = hanging > 0 ? "help" : action === "start" ? "walk" : sky === "night" ? "sleep" : "happy";
  const pal = wide ? 4 : 3;

  return (
    <>
      <div ref={ref} className="pond-page relative overflow-hidden text-white" style={{ background: look.floor }}>
        {size && (
          <>
            <SkyScene sky={sky} size={size} wide={wide} text={text} fading={fading} bloom={Math.max(0, started - weak)} />
            <Water sky={sky} size={size} wide={wide} pal={pal} />
          </>
        )}

        <div className="pl-[var(--side)]">
          <div ref={inner} className="relative">
            <div ref={words} className={`absolute inset-x-0 ${wide ? "top-[60px] px-11" : "top-[76px] px-[22px] md:px-8"}`}>
              <h1 className={`font-show font-extrabold leading-[0.97] tracking-[-0.035em] ${wide ? "text-[clamp(56px,6.4vw,76px)]" : "text-[clamp(34px,11.4vw,50px)]"}`}>
                {hello}
                {name && ","}
                {name && <span className="block truncate pb-[0.12em]">{name}</span>}
              </h1>
              <p className={`leading-snug ${name ? "mt-1" : "mt-3"} ${wide ? "text-[20px]" : "max-w-[62%] text-[17px]"}`}>{line}</p>
            </div>

            <div style={{ paddingTop: size?.line ?? 520 }}>
              <div data-tour="session" className={`relative flex ${wide ? "items-center justify-between gap-8 px-11 pt-11" : "flex-col gap-4 px-[22px] pt-12 md:px-8"}`}>
                <dl className="flex gap-7 min-[380px]:gap-9">
                  {[
                    { n: reviewsLeft, label: "to review" },
                    { n: newLeft, label: newLeft === 1 ? "new word" : "new words" },
                    { n: started, label: "started" },
                  ].map((x) => (
                    <div key={x.label} className="flex flex-col-reverse">
                      <dt className="mt-0.5 whitespace-nowrap text-[15px] text-[#e0eaff]">{x.label}</dt>
                      <dd className="font-show text-[42px] font-extrabold leading-none tracking-[-0.03em] tabular-nums">{x.n}</dd>
                    </div>
                  ))}
                </dl>
                <div className={wide ? "w-[320px] max-w-[46%]" : ""}>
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
              <div className="relative">{children}</div>
            </div>
          </div>
        </div>

        {size && <Floor sky={sky} size={size} wide={wide} pal={pal} />}

        <footer className="relative pb-[env(safe-area-inset-bottom)] pl-[var(--side)]" style={{ background: look.floor }}>
          <div className={`flex ${wide ? "flex-wrap items-center justify-between gap-6 px-11 pb-10 pt-6" : "flex-col gap-6 px-[22px] pb-8 pt-5 md:px-8"}`}>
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
          </div>
        </footer>
      </div>
      {size && <PixelPal key={`${size.w}-${size.side}-${mood}`} scale={pal} mood={mood} />}
    </>
  );
}

function SkyScene({ sky, size, wide, text, fading, bloom }: { sky: Sky; size: Size; wide: boolean; text: Text | null; fading: string[]; bloom: number }) {
  const { w, side, line } = size;
  const look = POND[sky];
  // Red and white on a national day.
  const flags = useTheme()?.water === "flag";
  const x = (p: number) => side + ((w - side) * p) / 100;
  const y = (p: number) => (line * p) / 100;
  // A low sky gets smaller balloons.
  const k = Math.min(1.1, Math.max(0.72, line / (wide ? 556 : 494)));
  /** Not over the greeting: `r` is half the width, `up` the height above the middle. */
  const free = (cx: number, cy: number, r: number, up: number) => !text || cx - r > text.right + 6 || cy - up > text.bottom + 6;
  const dark = isDark(sky);
  // Stars stand higher than balloons, where the sky is dark; on a phone just under the greeting.
  const high = (p: number) => (dark ? (wide ? 24 + (p - 29) * 0.62 : 47 + (p - 40) * 0.55) : p);
  const half = (b: { s: number }) => (dark ? 18 : 62 * b.s * k);
  const lostAt = (i: number) => (wide ? y([52, 56, 42][i]) - 24 * k : Math.max(y([57, 61, 50][i]), (text?.bottom ?? 0) + 8));
  const spots = (wide ? WIDE_SKY : TALL_SKY).filter((b) => free(x(b.x), y(high(b.y)), half(b), half(b) * 1.2)).slice(0, bloom);
  const lost = wide ? WIDE_FADING : TALL_FADING;
  const clouds: [number, number, number, 0 | 1][] = wide
    ? [
        [60, 27, 0.7, 0],
        [86, 41, 1, 1],
        [2, 67, 1.1, 1],
        [44, 78, 0.8, 1],
      ]
    : [
        [40, 40, 0.45, 0],
        [84, 51, 0.6, 1],
        [2, 66, 0.7, 1],
        [48, 84, 0.5, 1],
      ];
  const night = sky === "night";
  // On a phone the greeting is as wide as the screen, so the sun stays under its first line.
  const sun = wide ? look.sun : Math.min(look.sun, 0.62);
  const r = (wide ? 62 : 42 * Math.min(1, k + 0.06)) * (night ? 0.8 : 1);
  const sunY = wide ? y(100 - sun * 100) : Math.max(y(100 - sun * 100), 74 + w * 0.114 + r);
  return (
    <div data-scene className="absolute inset-x-0 top-0" style={{ height: line + 30, background: `linear-gradient(${look.sky[0]}, ${look.sky[1]} 46%, ${look.sky[2]} ${line}px)` }} aria-hidden="true">
      {(night || sky === "evening") && (
        <svg className="absolute inset-0 block h-full w-full" fill="#dfe6ff">
          {STARS.slice(0, night ? 54 : 20).filter(([a, b]) => free((w * a) / 100, ((line + 30) * b) / 100, 3, 3)).map(([a, b, s], i) => (
            <circle key={i} cx={`${a}%`} cy={`${b}%`} r={s * 0.8} className={i % 4 ? undefined : "pond-star"} style={{ animationDelay: `-${i % 7}s` }} opacity={night ? 0.85 : 0.5} />
          ))}
        </svg>
      )}
      <div className="pond-sun absolute rounded-full" style={{ left: x(wide ? 85 : 86) - r, top: sunY - r, width: r * 2, height: r * 2 }}>
        <span className="absolute -inset-[88%] rounded-full" style={{ background: `radial-gradient(${night ? "rgba(223,230,255,.3)" : "rgba(233,255,94,.5)"} 28%, transparent 68%)` }} />
        <span className="absolute inset-0 rounded-full" style={{ background: night ? "#eef1ff" : "#e9ff5e" }} />
        {night && (
          <svg viewBox="0 0 100 100" className="absolute inset-0" fill="#cbd5ff">
            <circle cx="34" cy="36" r="11" />
            <circle cx="64" cy="58" r="15" />
            <circle cx="36" cy="72" r="7" />
          </svg>
        )}
      </div>
      {clouds.filter(([a, b, s]) => free(x(a) + 62 * s, y(b) + 20 * s, 66 * s, 24 * s)).map(([a, b, s, near], i) => (
        <At key={i} x={x(a)} y={y(b)} className="pond-drift" style={{ animationDuration: `${22 + i * 5}s`, animationDelay: `-${i * 7}s` }}>
          <Art art={CLOUD} box={[-62, -46, 124, 66]} s={s} style={{ fill: look.clouds[near] }} />
        </At>
      ))}
      <svg className="absolute left-0 block" style={{ top: line - 78 }} width={w} height={90}>
        <path d={drawRidge(w, 90, 34, 12, 0.5, 150)} fill={look.hills[0]} />
        <path d={drawRidge(w, 90, 56, 8, 2.8, 110)} fill={look.hills[1]} />
      </svg>
      {dark &&
        spots.map((b, i) => {
          const s = (0.5 + b.s * 0.6) * k;
          return (
            <At key={i} x={x(b.x) - 20 * s} y={y(high(b.y)) - 20 * s}>
              <Art art={WORD_STAR} box={[-20, -20, 40, 40]} s={s} className="pond-star" style={{ animationDelay: `-${i * 1.3}s` }} />
            </At>
          );
        })}
      {!dark && spots.map((b, i) => (
        <At key={i} x={x(b.x) - 62 * b.s * k} y={y(b.y) - 64 * b.s * k} className="pond-bob" style={{ animationDuration: `${5 + (i % 4)}s`, animationDelay: `-${i * 1.3}s` }}>
          <Art art={drawBalloon(flags ? (i % 2 ? "white" : "red") : b.colour)} box={[-62, -64, 124, 176]} s={b.s * k} />
        </At>
      ))}
      <SkyDecor dark={dark} />
      {fading.slice(0, 3).map((word, i) => {
        const s = (wide ? 0.7 : 0.6) * k * (i === 2 ? 0.8 : 1);
        return (
          <At key={word} x={x(lost[i])} y={dark ? lostAt(i) : y([70, 73, 57][i]) - 64 * s} className="pond-bob pond-low flex w-0 flex-col items-center" style={{ animationDelay: `-${i * 2}s` }}>
            {dark ? <Art art={FADING_STAR} box={[-20, -20, 40, 40]} s={1.15 * k} className="mb-1 shrink-0" /> : <Art art={FADING_BALLOON} box={[-62, -64, 124, 176]} s={s} className="shrink-0" />}
            {(wide || i < 2) && <span className="max-w-[132px] truncate rounded-md bg-white px-2.5 py-[3px] font-show text-[15px] font-bold leading-snug text-[#15171e]">{word}</span>}
          </At>
        );
      })}
    </div>
  );
}

/** The surface with the lilies and the duck, and the water down to the floor. */
function Water({ sky, size, wide, pal }: { sky: Sky; size: Size; wide: boolean; pal: number }) {
  const { w, side, line } = size;
  const look = POND[sky];
  const room = w - side;
  const x = (p: number) => side + (room * p) / 100;
  const pad = wide ? (room < 900 ? 1 : 1.25) : 0.92;
  const mid = x(wide ? 53 : 50);
  // Mimo's place: the flat top of the big pad.
  const strip = Math.max(PAL_W * pal, 116 * pad);
  return (
    <div className="absolute inset-x-0 bottom-0" style={{ top: line }} aria-hidden="true">
      <div className="absolute inset-x-0 bottom-0 top-10" style={{ background: `linear-gradient(${look.waves[1]}, ${look.water[0]} 34px, ${look.water[1]} 240px, ${look.water[2]} 620px, ${look.water[2]})` }} />
      <div className="pond-rays absolute inset-x-0 top-14 h-[560px]" />
      <div data-scene className="absolute inset-x-0 top-0 h-12">
        <div className="absolute left-0 top-0">
          <Wave w={w} h={42} fill={look.waves[0]} back />
        </div>
        <div className="absolute left-0 top-2">
          <Wave w={w} h={34} fill={look.waves[1]} />
        </div>
        {wide && (
          <>
            <At x={side - 8} y={-116}>
              <Art art={drawReeds([110, 150, 96])} box={[-18, -164, 76, 164]} />
            </At>
            <At x={w - 62} y={-112}>
              <Art art={drawReeds([100, 150, 112])} box={[-18, -164, 76, 164]} />
            </At>
          </>
        )}
        {wide ? (
          <>
            <At x={x(6)} y={-44}>
              <Pad s={1} flower="pink" />
            </At>
            <At x={x(20)} y={-14}>
              <Pad s={0.62} light late={1} />
            </At>
            <At x={x(65)} y={-26}>
              <Pad s={0.6} flower="coral" light late={3} />
            </At>
            <At x={x(83)} y={-40}>
              <Pad s={0.95} flower="lime" late={4} />
            </At>
          </>
        ) : (
          <>
            <At x={x(1)} y={-26}>
              <Pad s={0.62} flower="pink" />
            </At>
            <At x={x(83)} y={-22}>
              <Pad s={0.5} flower="lime" light late={3} />
            </At>
          </>
        )}
        <div className="absolute inset-y-0 right-0" style={{ left: side }}>
          <Duck s={wide ? 0.9 : 0.62} y={wide ? -22 : -14} lake />
        </div>
        <WaterDecor x={x(wide ? 36 : 74)} y={wide ? 8 : 4} s={wide ? 1 : 0.62} />
        <At x={mid - 65 * pad} y={wide ? -42 : -30}>
          <Pad s={pad} late={2} />
        </At>
        <span data-perch="pad" className="absolute block h-px" style={{ left: mid - strip / 2, top: wide ? 36 : 27, width: strip }} />
      </div>
    </div>
  );
}

/** The bottom of the pond: fish, weeds and Mimo's home. */
function Floor({ sky, size, wide, pal }: { sky: Sky; size: Size; wide: boolean; pal: number }) {
  const { w, side } = size;
  const look = POND[sky];
  const x = (p: number) => side + ((w - side) * p) / 100;
  const h = wide ? 290 : 250;
  const s = wide ? 0.9 : 0.66;
  const home = wide ? side + 122 : w > 500 ? side + 110 : w * 0.27;
  const sand = h - 32;
  const weeds: [number, number, boolean][] = wide
    ? [
        [31, 96, true],
        [33.5, 130, false],
        [64, 104, false],
        [80, 78, true],
        [94, 140, true],
        [97, 100, false],
      ]
    : [
        [2, 84, true],
        [46, 112, false],
        [57, 88, false],
        [82, 66, true],
        [93, 118, true],
      ];
  const stones: [number, number][] = wide
    ? [
        [46, 18],
        [49, 10],
        [70, 15],
        [92, 19],
      ]
    : [
        [52, 16],
        [90, 13],
      ];
  return (
    <div data-scene className="relative mt-2" style={{ height: h }} aria-hidden="true">
      <svg className="absolute inset-0 block overflow-visible" width={w} height={h}>
        <path d={drawRidge(w, h, 60, 14, 0.8, 150)} fill={look.deep} />
        <g transform={`translate(${home} ${sand + 2}) scale(${s})`} dangerouslySetInnerHTML={{ __html: HOUSE }} />
      </svg>
      <div className="absolute inset-x-0 -top-6">
        <Fish colour="lime" s={0.5} y={2} time={26} late={12} rest={62} />
        <Fish colour="lime" s={0.42} y={24} time={26} late={11} rest={56} />
        <Fish colour="coral" s={0.8} y={38} time={34} late={4} rest={8} />
        <Fish colour="white" s={0.8} y={74} time={38} late={20} left rest={44} />
        <Fish colour="pink" s={0.5} y={112} time={29} late={8} left rest={72} />
      </div>
      <svg className="absolute inset-0 block overflow-visible" width={w} height={h}>
        <path d={drawRidge(w, h, sand, 8, 2.2, 130)} fill={look.sand} />
        {stones.map(([p, r]) => (
          <g key={p}>
            <ellipse cx={x(p)} cy={sand - 1} rx={r} ry={r * 0.68} fill="#8294f5" />
            <ellipse cx={x(p) - r * 0.3} cy={sand - 4} rx={r * 0.42} ry={r * 0.17} fill="#c3cdff" />
          </g>
        ))}
        <g transform={`translate(${x(wide ? 57 : 70)} ${sand + 4})`} dangerouslySetInnerHTML={{ __html: SHELL }} />
      </svg>
      {weeds.map(([p, tall, dark], i) => (
        <At key={p} x={x(p) - 26} y={sand + 8 - tall}>
          <Weed h={tall} dark={dark} late={i * 1.3} />
        </At>
      ))}
      <svg className="absolute inset-0 block" width={w} height={h}>
        <path d={drawRidge(w, h, h - 14, 6, 0.4, 150)} fill={look.floor} />
      </svg>
      <Bubbles x={home + 31 * s} y={sand - 176 * s} n={4} rise={120} />
      <Bubbles x={x(wide ? 57 : 70)} y={sand - 40} rise={110} />
      {/* On the roof, next to the chimney's pot. */}
      <span data-perch="home" className="absolute block h-px" style={{ left: home - (PAL_W * pal) / 2 - 4 * s, top: sand + 2 - 146 * s + (PAL_H * pal) / 40, width: PAL_W * pal }} />
    </div>
  );
}
