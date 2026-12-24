"use client";

import type { CSSProperties } from "react";
import { Flag } from "../special/Emblem";
import { Art, At, Pad } from "./bits";
import { useTheme } from "./useTheme";

/** Snowflakes: across in %, size, how long they fall, how late. */
const FLAKES = Array.from({ length: 34 }, (_, i) => ({ x: (i * 37.7 + 4) % 100, r: 1.5 + ((i * 7) % 5) * 0.45, time: 9 + ((i * 5) % 8), late: (i * 3.1) % 17 }));
/** Fireworks: across in %, down in %, colour, how late. */
const BURSTS: [number, number, string, number][] = [
  [68, 26, "#ff8a70", 0],
  [40, 34, "#e9ff5e", 1.7],
  [90, 40, "#ffffff", 2.9],
];

/** What the sky of a special day has: snow in winter, fireworks on a festive evening. */
export function SkyDecor({ dark = false }: { dark?: boolean }) {
  const theme = useTheme();
  if (!theme?.snow && !(theme?.fireworks && dark)) return null;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" style={{ containerType: "size" }} aria-hidden="true">
      {theme.fireworks &&
        dark &&
        BURSTS.map(([x, y, c, late], i) => (
          <svg key={i} viewBox="-50 -50 100 100" className="pond-burst absolute h-28 w-28 -translate-x-1/2 -translate-y-1/2" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${late}s` }} stroke={c} strokeWidth="3.4" strokeLinecap="round">
            {Array.from({ length: 12 }, (_, k) => {
              const a = (k * Math.PI) / 6;
              const far = k % 2 ? 34 : 44;
              return <line key={k} x1={Math.cos(a) * 16} y1={Math.sin(a) * 16} x2={Math.cos(a) * far} y2={Math.sin(a) * far} />;
            })}
          </svg>
        ))}
      {theme.snow &&
        FLAKES.map((f, i) => (
          <i
            key={i}
            className="pond-snow absolute top-0 block rounded-full bg-white"
            style={{ left: `${f.x}%`, width: f.r * 2, height: f.r * 2, animationDuration: `${f.time}s`, animationDelay: `-${f.late}s`, "--rest": `${(i * 29) % 90}cqh`, "--way": `${i % 2 ? 26 : -22}px` } as CSSProperties}
          />
        ))}
    </div>
  );
}

const TREE = `<path d="M-5-6h10v16H-5z" fill="#8a4b36"/><path d="M0-44L30-4H-30Z" fill="#2f8a5f"/><path d="M0-68L25-30H-25Z" fill="#37a06e"/><path d="M0-92L19-56H-19Z" fill="#45b67f"/><path d="M0-92L19-56C12-61 8-54 2-59-4-54-12-60-19-56ZM-25-30C-16-36-10-28-2-33 8-28 16-35 25-30L17-42H-17Z" fill="#fff"/><path d="M0-106l3.6 8 8.6 1-6.4 5.8 1.8 8.6L0-87l-7.6 4.3 1.8-8.6-6.4-5.8 8.6-1Z" fill="#e9ff5e"/><circle cx="-11" cy="-46" r="3.6" fill="#ff8a70"/><circle cx="9" cy="-42" r="3.6" fill="#e9ff5e"/><circle cx="-17" cy="-13" r="4" fill="#e9ff5e"/><circle cx="1" cy="-17" r="4" fill="#a9b7ff"/><circle cx="17" cy="-11" r="4" fill="#ff8a70"/>`;

/** A thing of the day on its own leaf: a tree with lights in winter, the flag on a national day. `x`, `y`: the middle of the leaf. */
export function WaterDecor({ x, y, s }: { x: number; y: number; s: number }) {
  const theme = useTheme();
  if (!theme?.water) return null;
  return (
    <At x={x} y={y} className="pointer-events-none">
      <div className="absolute" style={{ left: -65 * 0.62 * s, top: -46 * 0.62 * s }}>
        <Pad s={0.62 * s} light late={1.5} />
      </div>
      {theme.water === "tree" ? (
        <div className="pond-float absolute" style={{ left: -36 * s, top: -98 * s, animationDelay: "-1.5s" }}>
          <Art art={TREE} box={[-36, -110, 72, 122]} s={s} />
        </div>
      ) : (
        <div className="pond-float absolute" style={{ left: -2 * s, top: -108 * s, animationDelay: "-1.5s" }}>
          <span className="absolute left-0 top-0 block rounded-full bg-white" style={{ width: 5 * s, height: 116 * s }} />
          <span className="absolute" style={{ left: 5 * s, top: 4 * s }}>
            <Flag height={40 * s} wave className="block max-w-none" />
          </span>
        </div>
      )}
    </At>
  );
}
