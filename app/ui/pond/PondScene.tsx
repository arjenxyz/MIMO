"use client";

import type { CSSProperties, ReactNode } from "react";
import { CLOUD, POND, STARS, drawReeds, drawRidge } from "@/lib/pond";
import type { PixelLook } from "@/lib/pixelFriends";
import { Art, At, Fish, Pad, Wave } from "./bits";
import { SkyDecor } from "./DayDecor";
import { PixelFriend } from "./PixelFriend";
import { isDark, useSky } from "./useSky";

/** Drawn wider than any screen, so it needs no measuring. */
const W = 2600;

type Place = [x: number, y: number];
const SKY: { sun: Place; clouds: [Place, Place] } = { sun: [80, 0.34], clouds: [[12, 0.42], [62, 0.7]] };

type SceneProps = {
  /** How tall the picture is, in px. */
  h: number;
  /** Where the water starts, in px from the top; by itself a little under the middle. */
  line?: number;
  /** Where the sun and the two clouds are: across in %, down as a share of the sky. */
  sky?: { sun: Place; clouds: [Place, Place] };
  act?: PixelLook["act"];
  /** The frog and the duck come too. */
  friends?: boolean;
  /** How big one pixel of Mimo is. */
  scale?: number;
  /** The lower edge is a wave in the colour of the page. */
  shore?: boolean;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
};

/** A small pond: Mimo on its lily pad in the middle, with the sky of this hour. For windows and end screens. Decoration only. */
export function PondScene({ h, line: at, sky: places = SKY, act = "stand", friends = false, scale = 3, shore = true, className = "", style, children }: SceneProps) {
  const sky = useSky() ?? "day";
  const look = POND[sky];
  const dark = isDark(sky);
  const pose = sky === "night" && act === "stand" ? "sleep" : act;
  const k = scale / 3;
  // A low picture has its water higher, so the leaves fit in it.
  const line = at ?? Math.round(Math.min(h * 0.6, h - 64 * k));
  const top = line + 12;
  const beside = (who: "frog" | "duck", x: string) => (
    <At x={x} y={top + 10 * k}>
      <div className="relative -translate-x-1/2">
        <Pad s={0.5 * k} late={who === "frog" ? 3 : 1} light />
        <div className="absolute left-1/2 -translate-x-1/2" style={{ bottom: 26 * 0.5 * k + 6 * k }}>
          <PixelFriend who={who} scale={scale * 0.8} act={pose} flip={who === "frog"} />
        </div>
      </div>
    </At>
  );
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ height: h, background: look.water[1], ...style }} aria-hidden="true">
      <div className="absolute inset-x-0 top-0" style={{ height: line + 30, background: `linear-gradient(${look.sky[0]}, ${look.sky[1]} 55%, ${look.sky[2]})` }}>
        {dark && (
          <svg className="absolute inset-0 h-full w-full" fill="#dfe6ff">
            {STARS.slice(0, sky === "night" ? 40 : 18).map(([a, b, q], i) => (
              <circle key={i} cx={`${a}%`} cy={`${b}%`} r={q * 0.8} opacity=".8" />
            ))}
          </svg>
        )}
        <At x={`${places.sun[0]}%`} y={line * places.sun[1]}>
          <div
            className="rounded-full"
            style={{ width: Math.min(h * 0.17, 120), height: Math.min(h * 0.17, 120), background: sky === "night" ? "#eef1ff" : "#e9ff5e", boxShadow: `0 0 50px 16px ${sky === "night" ? "rgba(223,230,255,.22)" : "rgba(233,255,94,.4)"}` }}
          />
        </At>
        <At x={`${places.clouds[0][0]}%`} y={line * places.clouds[0][1]} className="pond-drift">
          <Art art={CLOUD} box={[-62, -46, 124, 66]} s={Math.min(1.1, h / 420)} style={{ fill: look.clouds[1] }} />
        </At>
        <At x={`${places.clouds[1][0]}%`} y={line * places.clouds[1][1]} className="pond-drift">
          <Art art={CLOUD} box={[-62, -46, 124, 66]} s={Math.min(0.9, h / 520)} style={{ fill: look.clouds[0] }} />
        </At>
        <SkyDecor dark={dark} />
        <svg className="absolute left-0" style={{ top: line - 44 }} width={W} height={76}>
          <path d={drawRidge(W, 76, 28, 8, 0.5, 150)} fill={look.hills[0]} />
          <path d={drawRidge(W, 76, 40, 5, 2.8, 110)} fill={look.hills[1]} />
        </svg>
      </div>
      <div className="absolute inset-x-0 bottom-0" style={{ top: line }}>
        <div className="absolute inset-x-0 bottom-0 top-8" style={{ background: `linear-gradient(${look.waves[1]}, ${look.water[0]} 40px, ${look.water[1]} 200px)` }} />
        <div className="absolute left-0 top-0">
          <Wave w={W} h={38} fill={look.waves[0]} back />
        </div>
        <div className="absolute left-0 top-2">
          <Wave w={W} h={30} fill={look.waves[1]} />
        </div>
      </div>
      <At x="100%" y={line + 16} className="hidden sm:block">
        <div className="-translate-x-[58px] -translate-y-full">
          <Art art={drawReeds([90, 132, 100])} box={[-18, -150, 76, 150]} s={Math.min(1, h / 260)} />
        </div>
      </At>
      {h > 170 && <Fish colour="coral" s={0.42} y={h - 40} time={24} late={8} rest={18} />}
      {friends && beside("frog", `max(16%, calc(50% - ${Math.round(210 * k)}px))`)}
      {friends && beside("duck", `min(84%, calc(50% + ${Math.round(210 * k)}px))`)}
      <At x="50%" y={top}>
        <div className="relative -translate-x-1/2 -translate-y-1/3">
          <Pad s={0.95 * k} late={2} />
          {/* The feet stand a little above the middle of the leaf. */}
          <div className="absolute left-1/2 -translate-x-1/2" style={{ bottom: 33 * k }}>
            <PixelFriend who="mimo" scale={scale} act={pose} />
          </div>
        </div>
      </At>
      {children}
      {shore && (
        <svg className="absolute bottom-0 left-0 block" width={W} height={22}>
          <path d={drawRidge(W, 23, 11, 5, 1.2, 120)} className="fill-paper" />
        </svg>
      )}
    </div>
  );
}

/** A screen of its own at the end of a run, or where there is nothing to do: the pond on top, the words and buttons under it. */
export function PondEnd({ title, note, label, act = "hop", friends = true, max = 520, lang = "en", children }: { title: ReactNode; note?: ReactNode; label?: ReactNode; act?: PixelLook["act"]; friends?: boolean; max?: number; lang?: string; children?: ReactNode }) {
  return (
    <section lang={lang} className="pond-end flex min-h-[100dvh] flex-col bg-paper">
      <PondScene h={260} act={act} friends={friends} scale={3.5} className="shrink-0" />
      <div className="mx-auto flex w-full flex-1 flex-col px-5 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-4 sm:pt-6" style={{ maxWidth: max }}>
        <header className="text-center">
          {label && <p className="text-[15px] font-semibold text-co">{label}</p>}
          <h1 className="headword mt-1 text-[38px] leading-[1.05] sm:text-[46px]">{title}</h1>
          {note && <p className="mx-auto mt-2.5 max-w-[420px] text-[17px] leading-relaxed text-mute">{note}</p>}
        </header>
        {children && <div className="mt-6 flex flex-col gap-4">{children}</div>}
      </div>
    </section>
  );
}

/** The pond as a picture with round corners, for screens that have their own top bar (games). */
export function PondCard({ h = 190, ...rest }: Omit<SceneProps, "h" | "shore"> & { h?: number }) {
  return <PondScene {...rest} h={h} shore={false} className={`w-full rounded-[28px] ${rest.className ?? ""}`} />;
}

/** The numbers of a finished round, side by side. */
export function EndStats({ items }: { items: { k: string; v: string }[] }) {
  return (
    <dl className="stagger grid grid-cols-3 gap-2.5 text-center">
      {items.map((d, i) => (
        <div key={d.k} className={`rounded-[22px] px-2 py-4 ${["bg-co/10", "bg-hl", "bg-soft"][i % 3]}`}>
          <dd className="font-show text-[32px] font-extrabold leading-none tracking-[-0.03em] tabular-nums">{d.v}</dd>
          <dt className="mt-1.5 text-[14px]">{d.k}</dt>
        </div>
      ))}
    </dl>
  );
}
