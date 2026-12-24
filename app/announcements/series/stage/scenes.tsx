import type { ReactNode } from "react";
import { Brisk, Duko, Hopo, Justo, Lento, Mimo, Oda, Vela } from "./cast";
import { Boom, Burst, Debris, Fill, G, H, INK, Rays, Rock, Speed, W, cam, clamp, ease, into, lerp, out, pop, rnd, seg, shake, type Tone } from "./kit";
import { PX, PixelBoulder, PixelPad, PixelPond, PixelStone, Sprite } from "./pixel";

/**
 * The pictures of SPROUT, season 1, episode 1. Each scene draws one moment: it gets the seconds
 * since its start and nothing else, so pause and jump always work. Times match lib/series/episode1.ts.
 */
type Scene = (t: number) => ReactNode;
const saying = (t: number, a: number, b: number) => t >= a && t < b && Math.floor(t * 7) % 2 === 0;
const box = { x: -200, width: W + 400 } as const;
const pen = { stroke: INK, strokeWidth: 11, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/* ---------- places ---------- */

function Day() {
  return (
    <>
      <rect {...box} y={-200} height={900} fill="url(#s-day)" />
      <rect {...box} y={-200} height={420} fill="url(#d-white)" opacity=".16" />
      <circle cx={1330} cy={150} r={330} fill="url(#g-sun)" />
      <circle cx={1330} cy={150} r={74} fill="#fff6c8" />
      {[[240, 190, 1], [820, 120, 0.7], [1130, 300, 0.8]].map(([x, y, s]) => (
        <path key={x} transform={`translate(${x} ${y}) scale(${s})`} d="M-140 30 C-170 -20 -100 -50 -70 -26 C-50 -80 40 -80 56 -30 C100 -60 160 -20 136 30Z" fill="#fff" />
      ))}
      <path d="M-200 600 C0 420 160 470 330 560 C520 400 700 420 860 560 C1040 440 1240 400 1420 540 C1560 460 1700 480 1800 560 V900 H-200Z" fill="#5fb585" />
      <path d="M-200 640 C60 540 300 600 520 620 C800 540 1000 600 1200 620 C1400 560 1600 590 1800 630 V900 H-200Z" fill="#3d8f6b" {...pen} />
    </>
  );
}
function Water({ y = 640, c = "#3f7df0", hi = "#8fc0ff", t = 0 }: { y?: number; c?: string; hi?: string; t?: number }) {
  return (
    <>
      <rect {...box} y={y} height={600} fill={c} stroke={INK} strokeWidth={11} />
      <g stroke={hi} strokeWidth={8} strokeLinecap="round">
        {Array.from({ length: 18 }, (_, i) => (
          <path key={i} d={`M${(rnd(i) * 1700 + Math.sin(t * 1.4 + i) * 18).toFixed(0)} ${(y + 34 + rnd(i + 30) * 230).toFixed(0)} h${(50 + rnd(i + 60) * 120).toFixed(0)}`} />
        ))}
      </g>
    </>
  );
}
const Pad = ({ x, y, s = 1, c = "#5dbb6b", d = "#2f8048" }: { x: number; y: number; s?: number; c?: string; d?: string }) => (
  <G x={x} y={y} s={s}>
    <ellipse cx={0} cy={16} rx={190} ry={36} fill={d} {...pen} />
    <path d="M-190 0 C-190 -46 190 -46 190 0 C190 38 60 40 30 34 L0 4 L-40 36 C-110 36 -190 26 -190 0Z" fill={c} {...pen} />
  </G>
);
/** The high stone where Justo and Mimo train and talk. */
const Cliff = ({ y, c, d }: { y: number; c: string; d: string }) => (
  <>
    <path d={`M-220 ${y} C100 ${y - 14} 700 ${y + 10} 1240 ${y - 4} L1300 ${y + 40} L1230 ${y + 110} L1270 ${y + 210} L1180 ${y + 330} L1200 1200 H-220Z`} fill={c} {...pen} strokeWidth={13} />
    <path d={`M1240 ${y - 4} L1300 ${y + 40} L1230 ${y + 110} L1270 ${y + 210} L1180 ${y + 330} L1200 1200 H960 L1010 ${y + 260} L960 ${y + 150} L1040 ${y + 60}Z`} fill={d} />
    <path d={`M80 ${y + 70} l90 26 l40 60 M480 ${y + 110} l120 20 M760 ${y + 60} l40 70 l90 20`} fill="none" stroke={d} strokeWidth={11} strokeLinecap="round" />
  </>
);
const Stars = ({ t = 0 }: { t?: number }) => (
  <g fill="#dfe6ff">
    {Array.from({ length: 46 }, (_, i) => (
      <circle key={i} cx={rnd(i) * 1600} cy={rnd(i + 70) * 520} r={1.5 + rnd(i + 5) * 3.5} opacity={0.5 + 0.4 * Math.sin(t * 1.5 + i)} />
    ))}
  </g>
);
/** Two eyes in the dark. */
const Glow = ({ x, y, r = 13, gap = 62, c = "#ffffff", open = 1 }: { x: number; y: number; r?: number; gap?: number; c?: string; open?: number }) => (
  <g fill={c}>
    <ellipse cx={x} cy={y} rx={r} ry={r * 1.3 * open} />
    <ellipse cx={x + gap} cy={y} rx={r} ry={r * 1.3 * open} />
  </g>
);

const NIGHT: Tone = { c: "#1a1650", k: 0.5 };
const BLUE: Tone = { c: "#2a4fa8", k: 0.38 };
/** The colour of the ink, so no line shows inside a dark shape. */
const BLACK: Tone = { c: INK, k: 1 };
const DUSK: Tone = { c: "#b23a55", k: 0.3 };

/** Inside the old tree: roots like the ribs of a ship, and a blue hole in the ground. */
function Hall({ t, on = 1 }: { t: number; on?: number }) {
  const beat = 0.85 + Math.sin(t * 2.4) * 0.12;
  return (
    <>
      <rect {...box} y={-200} height={1300} fill="#0b0a24" />
      {[0, 1, 2, 3].map((i) => (
        <path key={i} d={`M${-60 + i * 130} 960 C${60 + i * 150} 560 ${220 + i * 130} 200 800 ${-140 + i * 50} C${1380 - i * 130} 200 ${1540 - i * 150} 560 ${1660 - i * 130} 960`} fill="none" stroke={["#1b1740", "#221d4f", "#2a2560", "#332d72"][i]} strokeWidth={84 - i * 14} />
      ))}
      <path d="M-200 740 C300 690 1300 690 1800 740 V1100 H-200Z" fill="#1d1946" {...pen} />
      <g opacity={on}>
        <path d="M650 800 L560 -100 H1040 L950 800Z" fill="#6fc8ff" opacity={0.13 * beat} />
        <ellipse cx={800} cy={790} rx={640} ry={210} fill="url(#g-blue)" opacity={0.8 * beat} />
        <ellipse cx={800} cy={800} rx={170} ry={42} fill="#d9f4ff" {...pen} />
        <ellipse cx={800} cy={806} rx={128} ry={26} fill="#6fc8ff" />
        {Array.from({ length: 14 }, (_, i) => {
          const p = (t * 0.22 + rnd(i)) % 1;
          return <circle key={i} cx={660 + rnd(i + 8) * 280} cy={790 - p * 620} r={3 + rnd(i + 3) * 6} fill="#bfeaff" opacity={1 - p} />;
        })}
      </g>
    </>
  );
}
/** Letters of a title. */
const Big = ({ text, y, size, fill = "#e9ff5e", edge = "#2b43d8" }: { text: string; y: number; size: number; fill?: string; edge?: string }) => (
  <g fontSize={size} textAnchor="middle" strokeLinejoin="round" style={{ fontFamily: "var(--font-comic)", letterSpacing: size * 0.03 }}>
    <text x={W / 2 + 12} y={y + 14} fill={INK} stroke={INK} strokeWidth={size * 0.17}>{text}</text>
    <text x={W / 2} y={y} fill={fill} stroke={edge} strokeWidth={size * 0.06} paintOrder="stroke">{text}</text>
  </g>
);

/* ---------- the scenes ---------- */

const morning: Scene = (t) => {
  const hop = t > 4 && t < 6.6 ? Math.abs(Math.sin((t - 4) * 5)) * 60 : 0;
  return (
    <g transform={cam(lerp(800, 780, ease(seg(t, 0, 4))), lerp(400, 500, ease(seg(t, 0, 4))), lerp(1.02, 1.3, ease(seg(t, 0, 4))))}>
      <PixelPond />
      <PixelStone x={360} y={600} w={280} />
      <Sprite who="mimo" x={500} y={596 - hop} t={t} act={hop ? "hop" : "stand"} />
      <PixelPad x={1060} y={690} />
      <Sprite who="frog" x={1060} y={690} t={t} flip act={t > 7.2 && t < 10.4 ? "hop" : "stand"} />
    </g>
  );
};

const jump: Scene = (t) => {
  const run = seg(t, 1, 2.4);
  const air = seg(t, 2.4, 4.4);
  const x = air > 0 ? lerp(520, 1000, air) : lerp(180, 520, run);
  const y = air > 0 ? 430 - Math.sin(air * Math.PI * 0.86 + 0.02) * 300 + into(air) * 420 : 440;
  const s = t - 4.4;
  return (
    <>
      <PixelPond />
      <PixelStone x={40} y={440} w={560} />
      <PixelPad x={760} y={760} w={240} />
      <Sprite who="frog" x={760} y={760} t={t} act={s > 0 && s < 1 ? "hop" : "stand"} />
      {s < 0 && <Sprite who="mimo" x={x} y={y} t={t} act={air > 0 ? (air < 0.55 ? "fly" : "dizzy") : run > 0 ? "walk" : "hop"} rot={air > 0.55 ? (air - 0.55) * 380 : 0} />}
      {s >= 0 && (
        <g shapeRendering="crispEdges">
          {s < 1.4 &&
            Array.from({ length: 30 }, (_, i) => {
              const v = 200 + rnd(i) * 620;
              const px = 1000 + (rnd(i + 5) - 0.5) * 760 * s;
              const py = 690 - v * s * 1.6 + 1100 * s * s;
              return py < 720 ? <rect key={i} x={Math.round(px / PX) * PX} y={Math.round(py / PX) * PX} width={rnd(i + 2) > 0.6 ? 30 : 20} height={20} fill={i % 3 ? "#8fc0ff" : "#ffffff"} /> : null;
            })}
          {[0, 1].map((i) => (
            <rect key={i} x={1000 - 70 - ((s * 90 + i * 90) % 220)} y={710 + i * 20} width={140 + 2 * ((s * 90 + i * 90) % 220)} height={10} fill="#cfe4ff" opacity={clamp(1 - s / 4 + 0.2)} />
          ))}
          {/* Only the sprout is over the water. */}
          {s > 1 && (
            <g transform={`translate(960 ${640 + Math.round(Math.sin(t * 3) * 1) * PX})`}>
              <path d="M0 0h30v10h20v-10h30v20h-10v10h-20v40h-20v-40h-20v-10h-10Z" fill="#e9ff5e" />
              <rect x={30} y={30} width={20} height={40} fill="#a5bc2a" />
            </g>
          )}
        </g>
      )}
      {t > 4.9 && <Sprite who="duck" x={lerp(1800, 1330, out(seg(t, 4.9, 5.6)))} y={820} k={18} t={t} act={saying(t, 5.4, 9.2) ? "hop" : "stand"} />}
    </>
  );
};

const advice: Scene = (t) => (
  <g transform={cam(800, 450, lerp(1, 1.1, ease(t / 13)))}>
    <PixelPond />
    <PixelStone x={-120} y={760} w={1840} />
    <Sprite who="badger" x={lerp(1750, 1080, out(seg(t, 0, 1)))} y={756} k={28} t={t} act={saying(t, 1.2, 5.4) || saying(t, 8.7, 12.4) ? "hop" : "stand"} />
    <Sprite who="mimo" x={520} y={756} k={16} t={t} act={saying(t, 5.9, 8.2) ? "hop" : "stand"} />
    {/* Mimo is still wet. */}
    {Array.from({ length: 5 }, (_, i) => {
      const p = (t * 0.8 + rnd(i)) % 1;
      return <rect key={i} x={430 + Math.round(rnd(i + 4) * 18) * 10} y={560 + Math.round(p * 18) * 10} width={10} height={20} fill="#8fc0ff" opacity={1 - t / 14} />;
    })}
  </g>
);

const rock: Scene = (t) => {
  if (t > 4.4)
    return (
      <g transform={shake(t, 4.4, 14, 3)}>
        <PixelPond grey />
        <Rays x={800} y={450} t={t} colors={["#ffffff", "#c8d4ff"]} o={0.5} from={420} />
        <Sprite who="mimo" x={800} y={930 + Math.abs(Math.sin(t * 9)) * 20} k={38} t={t} act={saying(t, 4.6, 7.4) ? "hop" : "dizzy"} />
      </g>
    );
  const fall = into(seg(t, 3.4, 6.4));
  return (
    <g transform={t > 0.3 && t < 1.9 ? shake(t, 0.3, 16, 1.6) : shake(t, 3.4, 20, 1)}>
      <PixelPond grey={t > 0.3} />
      <PixelStone x={1060} y={330} w={620} />
      <PixelStone x={980} y={400} w={200} />
      <PixelBoulder x={1000 - seg(t, 0.3, 3.4) * 80} y={160 + fall * 500 + (t > 0.3 && t < 3.4 ? Math.round(Math.sin(t * 30)) * 5 : 0)} />
      {t > 0.3 && Array.from({ length: 9 }, (_, i) => <rect key={i} x={860 + Math.round(rnd(i) * 26) * 10} y={Math.round((330 + ((t * 420 + rnd(i + 2) * 400) % 420)) / 10) * 10} width={20} height={20} fill="#7d86a3" shapeRendering="crispEdges" />)}
      <PixelPad x={860} y={740} />
      <ellipse cx={860} cy={748} rx={seg(t, 1.5, 4.4) * 150} ry={18} fill="#0d1440" opacity=".45" />
      <Sprite who="frog" x={860} y={740} t={t} act={t > 2 ? "hop" : "stand"} />
      <Sprite who="mimo" x={280} y={760} t={t} />
      <PixelPad x={280} y={760} />
    </g>
  );
};

const wake: Scene = (t) => {
  const open = into(seg(t, 3.7, 4.8)) * 2000;
  const z = lerp(1, 1.12, t / 3.5);
  const beat = [0.4, 1.4, 2.4].reduce((n, at) => n + (t > at && t < at + 0.35 ? Math.sin(((t - at) / 0.35) * Math.PI) : 0), 0);
  const glow = seg(t, 3.3, 3.8);
  return (
    <>
      <clipPath id="wake-out">
        <circle cx={800} cy={210} r={Math.max(1, open)} />
      </clipPath>
      {open < 1900 && (
        <g transform={cam(800, 450, z + beat * 0.03)}>
          <Fill c="#0d1440" />
          <Rays x={800} y={500} t={t} colors={["#1c2a78", "#26389a"]} o={0.9} from={420} />
          <Sprite who="mimo" x={800} y={1010} k={44} t={3} act="dizzy" />
          {glow > 0 && <circle cx={800} cy={210} r={500 * glow} fill="url(#g-lime)" />}
        </g>
      )}
      {open > 0 && (
        <g clipPath="url(#wake-out)">
          <Fill c="#2b43d8" />
          <Rays x={800} y={430} t={t} colors={["#e9ff5e", "#5f7cff", "#9aabff", "#1c2fa8"]} from={380} o={0.9} />
          <rect {...box} y={-200} height={1300} fill="url(#d-ink)" opacity=".12" />
          <Mimo x={800} y={1130 - ease(seg(t, 4.6, 7)) * 40} s={2.35 + ease(seg(t, 4.6, 7)) * 0.12} face="angry" mouth="grit" glow={0.75 + Math.sin(t * 16) * 0.12} fists arms={[[130, 60], [50, 120]]} />
        </g>
      )}
      {open > 0 && open < 1900 && <circle cx={800} cy={210} r={open} fill="none" stroke="#f6ffc0" strokeWidth={34} />}
    </>
  );
};

const punch: Scene = (t) => {
  const go = into(seg(t, 0.1, 1.8));
  const s = t - 1.8;
  if (s < 0)
    return (
      <>
        <Fill c="#2b43d8" />
        <Rays x={1050} y={330} t={t} colors={["#5f7cff", "#1c2fa8", "#9aabff"]} o={0.8} />
        <Speed t={t} />
        <Rock x={1130 - go * 40} y={180 + go * 130} r={270} rot={t * 14} seed={3} />
        <Hopo x={1080} y={960} s={1.05} face="scared" mouth="open" look={[0, -1]} arms={[[230, 290], [310, 250]]} />
        <Mimo x={lerp(-200, 720, go)} y={lerp(1000, 720, go)} s={1.15} r={28} face="angry" mouth="shout" legs={60} glow={0.5} fists arms={[[150, 200], [-30, -28]]} />
      </>
    );
  const slow = s < 0.5 ? s * 0.25 : 0.125 + (s - 0.5);
  return (
    <g transform={shake(t, 1.8, 46, 1)}>
      {s < 0.12 ? <Fill c="#fffef0" /> : <Day />}
      {s >= 0.12 && s < 1.6 && <Rays x={900} y={360} t={t} colors={["#ffd84f", "#fffef0", "#ff7a4a"]} o={1 - s / 1.6} />}
      {s >= 0.12 && <Water t={t} y={700} />}
      <Burst x={950} y={350} r={560} p={s < 1.1 ? out(seg(s, 0, 0.12)) * (1 - into(seg(s, 0.7, 1.1))) : 0} />
      <Debris x={980} y={330} t={slow} n={24} power={1100} />
      <Pad x={1080} y={830} />
      <Hopo x={1080} y={840} s={0.95} face="scared" mouth="open" look={[-0.6, -1]} />
      <Mimo x={740} y={700 + Math.sin(t * 3) * 10} s={1.05} r={s < 1 ? 24 : 6} face={s < 1.3 ? "angry" : "scared"} mouth={s < 1.3 ? "shout" : "open"} legs={s < 1 ? 55 : 16} glow={0.5 - seg(s, 1.4, 3) * 0.3} fists={s < 1.3} arms={s < 1.3 ? [[150, 210], [-34, -32]] : [[110, 60], [40, 60]]} />
      <Boom text="KRAK!" x={560} y={250} t={t} at={1.86} len={1.7} size={260} />
    </g>
  );
};

const title: Scene = (t) => (
  <g transform={shake(t, 0.2, 26, 0.5)}>
    <Fill c="#2b43d8" />
    <Rays x={800} y={430} t={0} colors={["#5f7cff", "#1c2fa8"]} from={120} o={0.8} />
    <rect {...box} y={-200} height={1300} fill="url(#d-ink)" opacity=".12" />
    <g transform={`translate(800 430) scale(${Math.max(0.01, lerp(2.6, 1, out(seg(t, 0, 0.24)))) + t * 0.012}) translate(-800 -430)`}>
      <Big text="SPROUT" y={520} size={390} edge="#e8264f" />
      <path d="M1012 196 C986 116 930 90 864 108 C884 166 944 206 1012 196Z M1012 196 C1010 124 1056 82 1126 84 C1132 156 1084 202 1012 196Z M1012 190 V240" fill="#86d275" {...pen} />
    </g>
    {t > 1 && (
      <text x={800} y={690} textAnchor="middle" fontSize={64} fill="#fffef0" stroke={INK} strokeWidth={16} paintOrder="stroke" style={{ fontFamily: "var(--font-comic)", letterSpacing: 4 }} opacity={seg(t, 1, 1.4)}>
        EPISODE 1: THE GOOD GUARD
      </text>
    )}
  </g>
);

const proud: Scene = (t) => {
  if (t < 6.4) {
    const hop = Math.abs(Math.sin(t * 7)) * (t < 5.6 ? 70 : 10);
    return (
      <g transform={cam(800, 450, 1 + t * 0.012)}>
        <Day />
        <Water t={t} y={690} />
        <Pad x={800} y={820} s={1.5} />
        <Mimo x={820} y={830} s={1.2} face={t < 2.8 ? "scared" : "happy"} mouth={t < 2.8 ? "open" : "smile"} glow={0.18} look={[-0.6, 0]} arms={t > 2.8 ? [[215, 260], [-35, -80]] : [[120, 60], [60, 100]]} />
        <Hopo x={430} y={830 - hop} s={1.15} face="happy" mouth={saying(t, 0.4, 2.8) ? "shout" : "open"} arms={[[225, 270], [-45, -90]]} />
        <Pad x={1290} y={840} />
        <Duko x={1290} y={846} s={1.15} flip face={saying(t, 3.2, 5.6) ? "scared" : "calm"} mouth={saying(t, 3.2, 5.6) ? "shout" : "smile"} wing={t > 3.2 ? -40 + Math.sin(t * 18) * 26 : 0} />
      </g>
    );
  }
  const p = ease(seg(t, 6.4, 12));
  return (
    <g transform={cam(800, lerp(450, 400, p), lerp(1, 1.4, p))}>
      <Day />
      <path d="M-200 800 C400 730 1200 730 1800 800 V1200 H-200Z" fill="#2f7a55" {...pen} />
      <Justo x={800} y={1010} s={1.25} wind={t} look={[-0.5, 0.35]} face="sad" mouth={saying(t, 7.4, 9) ? "open" : "flat"} arms={[[100, 85], [80, 95]]} />
      <Fill c="#141a4a" o={p * 0.32} />
    </g>
  );
};

const train: Scene = (t) => {
  const place = (
    <>
      <Day />
      <Cliff y={700} c="#b9a8c9" d="#7f6a9a" />
    </>
  );
  // Each try: [start, hit, crash].
  const tries = [[5.4, 6.3, 7.1], [10, 10.8, 11.6], [14.1, 14.8, 99]];
  const now = tries.find(([a, , c]) => t >= a && t < c + 1.1);
  const justo = { x: 980, y: 716, s: 0.98, flip: true, wind: t };
  if (now && !(now[2] === 99 && t > 15.3)) {
    const [a, hit, crash] = now;
    const go = into(seg(t, a, hit));
    const third = crash === 99;
    if (t < hit)
      return (
        <>
          {place}
          <Speed t={t} o={0.6} />
          <Justo {...justo} arms={[[100, 85], [20, -10]]} />
          <Mimo x={lerp(120, 620, go)} y={690} s={0.9} r={26} face="angry" mouth="shout" legs={65} fists glow={third ? 0.6 : 0.2} arms={[[150, 200], [-20, -20]]} />
        </>
      );
    if (t < crash) {
      const s = t - hit;
      const off = third ? 0 : out(seg(s, 0.3, 0.8)) * 1500;
      return (
        <g transform={shake(t, hit, third ? 50 : 26, 0.5)}>
          {place}
          {third && <Rays x={740} y={440} t={t} colors={["#e9ff5e", "#fffef0", "#ffd84f"]} />}
          <Justo {...justo} x={980 + (third ? out(seg(s, 0, 0.45)) * 130 : 0)} face={third ? "scared" : "calm"} arms={[[100, 85], [10, 0]]} />
          <Burst x={735} y={440} r={third ? 330 : 170} p={s < 0.45 ? out(seg(s, 0, 0.08)) : 0} seed={Math.round(hit)} />
          <Mimo x={620 - off} y={690 - off * 0.25} s={0.9} r={off ? -t * 900 : 22} face={off ? "scared" : "angry"} mouth="shout" legs={60} fists glow={third ? 0.7 : 0.15} arms={off ? [[200, 160], [-40, -80]] : [[150, 200], [-14, -14]]} />
          <Boom text={third ? "THOOM!" : hit < 8 ? "PAF!" : "PAF!!"} x={600} y={240} t={t} at={hit + 0.04} len={third ? 0.46 : 0.7} size={third ? 260 : 200} fill={third ? "#e9ff5e" : "#ffe04a"} />
        </g>
      );
    }
    // Where Mimo lands: once in a rock, once upside down in the ground.
    const s = t - crash;
    return (
      <g transform={shake(t, crash, 34, 0.6)}>
        <Day />
        <path d="M-200 760 H1800 V1200 H-200Z" fill="#b9a8c9" {...pen} strokeWidth={13} />
        {hit < 8 ? (
          <>
            <Rock x={840} y={520} r={330} seed={9} />
            <path d="M840 500 l-190 -110 M840 500 l210 -140 M840 500 l-230 80 M840 500 l220 110 M840 500 l-30 -230" fill="none" {...pen} strokeWidth={14} />
            <Mimo x={840} y={690} s={0.95} r={-14} face="scared" mouth="grit" arms={[[190, 170], [-10, 10]]} legs={-20} />
          </>
        ) : (
          <>
            <G x={800} y={620} r={180}>
              <Mimo x={0} y={120} s={1.1} face="shut" legs={Math.sin(t * 9) * 26} arms={[[190, 170], [-10, 10]]} />
            </G>
            <path d="M560 800 C560 720 640 700 700 726 C760 690 860 690 910 726 C980 700 1050 730 1050 800Z" fill="#9b87b0" {...pen} />
            <path d="M-200 798 H1800 V1200 H-200Z" fill="#b9a8c9" />
          </>
        )}
        <Debris x={820} y={620} t={s} n={14} power={700} seed={Math.round(crash)} />
        <Boom text="KRUNCH!" x={440} y={230} t={t} at={crash + 0.03} len={0.95} size={180} />
      </g>
    );
  }
  if (t < 5.4)
    return (
      <g transform={cam(800, 450, 1 + t * 0.01)}>
        {place}
        <Justo {...justo} mouth={saying(t, 0.5, 1.4) ? "open" : "flat"} arms={[[100, 85], t > 0.4 ? [10, -30] : [75, 95]]} />
        <Mimo x={420} y={712} s={0.9} face={t > 3 ? "sad" : "calm"} mouth={saying(t, 3.2, 5) ? "open" : "flat"} look={[0.8, -0.6]} />
      </g>
    );
  const last = t > 15.3;
  const talk = saying(t, 8.2, 8.8) || saying(t, 12.6, 13.2) || saying(t, 15.6, 16.4);
  return (
    <g transform={cam(800, 450, 1.02)}>
      <Day />
      {last && <Speed t={0} n={0} />}
      <path d="M-200 840 H1800 V1200 H-200Z" fill="#b9a8c9" {...pen} />
      <Justo x={last ? 1000 : 800} y={1080} s={1.35} flip wind={t} face={last ? "calm" : "calm"} mouth={talk ? "open" : last ? "smile" : "flat"} arms={last ? [[100, 85], [75, 95]] : [[100, 85], [t % 1 < 0.5 ? 20 : 14, -80]]} />
      {last && <Mimo x={440} y={1010} s={1.25} face="happy" mouth="open" arms={[[215, 260], [-35, -80]]} glow={0.2} look={[1, -1]} />}
    </g>
  );
};

const evening: Scene = (t) => {
  const given = t > 14.6;
  if (t > 9.4 && t < 14)
    return (
      <g transform={cam(800, 440, lerp(1, 1.12, seg(t, 9.4, 14)))}>
        <rect {...box} y={-200} height={1300} fill="url(#s-dusk)" />
        <Justo x={760} y={1500} s={2.3} wind={t} tone={DUSK} face="sad" look={[0.7, 0.2]} mouth={saying(t, 9.8, 12.6) ? "open" : "flat"} />
      </g>
    );
  if (t > 21.2)
    return (
      <g transform={cam(800, 450, lerp(1.05, 1.16, seg(t, 21.2, 24)))}>
        <rect {...box} y={-200} height={1300} fill="url(#s-dusk)" />
        <Justo x={1080} y={1330} s={1.9} flip scarf={false} tone={{ c: "#4a1a4e", k: 0.5 }} face="shut" mouth={saying(t, 21.6, 23) ? "open" : "sad"} />
        <Mimo x={330} y={1010} s={0.9} scarf={t} tone={DUSK} face="calm" look={[1, -1]} />
      </g>
    );
  return (
    <g transform={cam(lerp(860, 760, ease(seg(t, 0, 9))), 450, lerp(1.02, 1.12, ease(seg(t, 0, 9))) + (given ? 0.12 : 0))}>
      <rect {...box} y={-200} height={1300} fill="url(#s-dusk)" />
      <circle cx={1240} cy={560} r={420} fill="url(#g-sun)" />
      <circle cx={1240} cy={560} r={120} fill="#fff0b5" />
      <rect {...box} y={620} height={500} fill="#7a2a66" />
      <g stroke="#ffd36b" strokeWidth={9} strokeLinecap="round" opacity=".8">
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={`M${1240 - 110 + i * 9 + Math.sin(t * 2 + i) * 14} ${645 + i * 26} h${220 - i * 18}`} />
        ))}
      </g>
      <Cliff y={690} c="#5c2a5e" d="#3a1846" />
      {/* They sit side by side: their legs are behind the edge. */}
      <Justo x={560} y={760} s={0.84} scarf={!given} wind={t} tone={DUSK} face={t > 14.6 ? "calm" : "sad"} look={given || (t > 5 && t < 7) ? [0.9, 0.7] : [0.8, 0]} mouth={saying(t, 5, 5.9) || saying(t, 14.8, 16.6) ? "open" : t > 18 ? "sad" : "flat"} arms={given && t < 17 ? [[100, 70], [20, 10]] : [[110, 60], [80, 70]]} />
      <Mimo x={890} y={724} s={0.74} flip={t > 1 && t < 4.4} tone={DUSK} scarf={given ? t : undefined} face={given ? (t < 17.6 ? "scared" : "happy") : "calm"} mouth={saying(t, 1.2, 4) || saying(t, 7.3, 8.4) || saying(t, 18, 20.3) ? "open" : "smile"} look={given ? [-0.6, -0.4] : [0.6, -0.3]} />
      <path d="M-220 716 C100 700 700 726 1236 712 L1290 750 L1200 1200 H-220Z" fill="#4a2052" />
    </g>
  );
};

const council: Scene = (t) => {
  if (t > 14.1)
    return (
      <>
        <Fill c="#04040c" />
        <Glow x={300} y={430} open={t % 2.1 < 0.12 ? 0.1 : 1} />
        <Glow x={770} y={330} gap={46} r={11} />
        <Glow x={1230} y={440} gap={56} open={t > 14.8 ? 1.25 : 1} />
      </>
    );
  const cut = t > 7.7 && t < 11;
  const z = cut ? 1.75 : t > 11 ? 2 : lerp(1, 1.16, ease(seg(t, 0, 7)));
  const [cx, cy] = cut ? [1190, 520] : t > 11 ? [880, 320] : [800, 470];
  return (
    <g transform={cam(cx, cy, z)}>
      <Hall t={t} />
      <Vela x={790} y={760} s={0.98} tone={BLUE} face="sad" look={[0, 0.8]} mouth={saying(t, 11.4, 12.4) ? "open" : "flat"} />
      <ellipse cx={800} cy={800} rx={170} ry={42} fill="#d9f4ff" {...pen} />
      <ellipse cx={800} cy={806} rx={128} ry={26} fill="#6fc8ff" />
      <Oda x={360} y={830} s={1.1} tone={BLUE} face="calm" look={[0.5, 0.5]} mouth={saying(t, 3.7, 7.2) ? "open" : "flat"} />
      <Brisk x={1230} y={840} s={1.1} flip tone={BLUE} face={t > 7.7 ? "sad" : "calm"} mouth={saying(t, 7.9, 10.4) ? "open" : "flat"} arms={t > 7.7 ? [[110, 70], [30, -20]] : undefined} />
    </g>
  );
};

/** The fight in the dark: only red and black. */
const attack: Scene = (t) => {
  const red = (x: number, y: number) => (
    <>
      <rect {...box} y={-200} height={1300} fill="url(#s-red)" />
      <Rays x={x} y={y} t={t} colors={["#ff6a5a", "#5a0a1c", "#c71f3c"]} o={0.75} />
      <path d="M-200 800 C400 770 1200 770 1800 800 V1200 H-200Z" fill="#12050c" />
    </>
  );
  // The shape that attacks. Nobody can see who it is.
  const shape = (x: number, y: number, s: number, flip: boolean, arm: [number, number], r = 0) => <Justo x={x} y={y} s={s} r={r} flip={flip} scarf={false} hood tone={BLACK} eyes="#ffffff" face="angry" arms={[[150, 110], arm]} />;
  if (t < 2.4)
    return (
      <>
        <Fill c="#04040c" />
        <Glow x={300} y={430} />
        <Glow x={770} y={330} gap={46} r={11} />
        <Glow x={1230} y={440} gap={56} open={1.25} />
        {/* A fourth pair of eyes, high behind BRISK. */}
        {t > 1.3 && <Glow x={1330} y={210} gap={96} r={19} c="#ff3b4e" open={pop(seg(t, 1.3, 1.5))} />}
      </>
    );
  if (t < 4.4) {
    const s = t - 2.9;
    return (
      <g transform={shake(t, 2.9, 44, 0.8)}>
        {s > 0 && s < 0.1 ? <Fill c="#ffd9cf" /> : red(760, 480)}
        <Brisk x={s < 0 ? 720 : 720 - out(clamp(s / 0.8)) * 900} y={s < 0 ? 820 : 820 - Math.sin(clamp(s / 0.8) * 3) * 160} s={1.15} r={s < 0 ? 0 : -s * 500} tone={BLACK} face="scared" mouth="shout" arms={[[200, 230], [-30, -60]]} />
        {shape(lerp(1500, 1120, out(seg(t, 2.4, 2.9))), 850, 1.2, true, s < 0 ? [150, 60] : [0, 0], s < 0 ? 10 : -14)}
        <Burst x={810} y={480} r={330} p={s < 0.4 ? out(seg(s, 0, 0.08)) : 0} seed={5} />
        <Boom text="WHAM!" x={520} y={250} t={t} at={2.94} len={1.2} size={250} fill="#fffef0" />
      </g>
    );
  }
  if (t < 5.7)
    return (
      <g transform={cam(860, 340, 1.5 + (t - 4.4) * 0.08)}>
        {red(860, 330)}
        <Vela x={790} y={840} s={1.15} wings={30 + Math.sin(t * 16) * 26} tone={{ c: "#5a0a1c", k: 0.45 }} face="scared" mouth="shout" />
      </g>
    );
  if (t < 8.6) {
    const s = t - 6.7;
    const up = out(seg(t, 5.7, 6.6));
    return (
      <g transform={shake(t, 6.7, 44, 0.8)}>
        {s > 0 && s < 0.1 ? <Fill c="#ffd9cf" /> : red(800, 360)}
        {s < 0.1 && <Speed t={t} color="#ffb3a6" o={0.4} />}
        <Vela x={s < 0 ? lerp(500, 700, up) : 700 - s * 260} y={s < 0 ? lerp(900, 640, up) : 640 + into(clamp(s)) * 700} s={1.05} r={s < 0 ? -12 : s * 200} wings={s < 0 ? 20 + Math.sin(t * 20) * 40 : -30} tone={BLACK} face="scared" mouth="shout" />
        {shape(lerp(1500, 1080, into(seg(t, 5.9, 6.7))), lerp(60, 640, into(seg(t, 5.9, 6.7))) + (s > 0 ? s * 120 : 0), 1.15, true, s < 0 ? [250, 300] : [30, 40], -16)}
        <Burst x={800} y={330} r={350} p={s < 0.4 ? out(seg(s, 0, 0.08)) : 0} seed={8} />
        {s > 0 &&
          Array.from({ length: 16 }, (_, i) => (
            <path key={i} transform={`translate(${780 + (rnd(i) - 0.5) * 1100 * out(clamp(s / 1.4))} ${330 + (rnd(i + 9) - 0.6) * 500 * out(clamp(s / 1.4)) + s * 110}) rotate(${rnd(i) * 360 + s * 90})`} d="M-34 0 C-12 -17 20 -13 36 0 C20 13 -12 13 -34 0Z" fill="#ffd9cf" stroke={INK} strokeWidth={6} />
          ))}
        <Boom text="KRAK!" x={1120} y={230} t={t} at={6.74} len={1.3} size={240} rot={8} fill="#fffef0" />
      </g>
    );
  }
  // ODA, alone in the dark.
  const near = seg(t, 10.6, 13);
  return (
    <g transform={cam(800, 450, 1 + (t - 8.6) * 0.03)}>
      <rect {...box} y={-200} height={1300} fill="#0a0818" />
      <circle cx={640} cy={560} r={620} fill="url(#g-blue)" opacity=".22" />
      <path d="M-200 810 H1800 V1200 H-200Z" fill="#141031" />
      {near > 0 && (
        <g opacity={near}>
          <Justo x={1060} y={840} s={1.2} flip scarf={false} hood tone={BLACK} eyes="#ff3b4e" face="angry" />
        </g>
      )}
      <Oda x={560} y={840} s={1.2} tone={NIGHT} face={t > 9.4 ? "angry" : "scared"} look={[Math.sin(t * 2.4), 0]} mouth={saying(t, 9.4, 11.8) ? "shout" : "grit"} />
    </g>
  );
};

const reveal: Scene = (t) => {
  const bolt = (at: number) => (t > at ? Math.exp(-(t - at) * 2.2) : 0);
  const light = Math.max(bolt(0.6), bolt(9.6));
  if (t > 13.9) {
    const go = into(seg(t, 14.2, 14.6));
    if (t > 14.6)
      return (
        <>
          <Fill c={t < 14.7 ? "#fffef0" : "#04040c"} />
          {t > 14.7 && t < 15.6 && <path d="M800 450 L560 210 M800 450 L1130 260 M800 450 L640 760 M800 450 L1010 730 M800 450 L420 500 M800 450 L1220 520" stroke="#ff3b4e" strokeWidth={16} strokeLinecap="round" opacity={1 - seg(t, 14.8, 15.6)} />}
        </>
      );
    return (
      <>
        <rect {...box} y={-200} height={1300} fill="url(#s-red)" />
        <Rays x={800} y={450} t={t} colors={["#ff6a5a", "#5a0a1c"]} />
        <Justo x={800} y={1050} s={1.25} scarf={false} tone={{ c: "#2a0614", k: 0.6 }} face="angry" mouth="grit" arms={[[150, 220], [-60, -70]]} />
        <circle cx={lerp(1010, 800, go)} cy={lerp(420, 470, go)} r={60 + go * 900} fill="#1a1c30" stroke={INK} strokeWidth={20} />
        <path d={`M${lerp(980, 380, go)} 430 q${20 + go * 120} -60 ${40 + go * 240} 0 q${20 + go * 120} -60 ${40 + go * 240} 0`} fill="none" stroke="#4d547a" strokeWidth={10 + go * 30} strokeLinecap="round" />
      </>
    );
  }
  const close = t > 6.2;
  const tone: Tone = { c: "#141040", k: 0.62 - light * 0.55 };
  if (close)
    return (
      <g transform={cam(800, 430, lerp(1, 1.14, seg(t, 6.2, 13.9)))}>
        <rect {...box} y={-200} height={1300} fill="url(#s-night)" />
        <Fill c="#cfe0ff" o={light * 0.55} />
        <Justo x={780} y={1500} s={2.3} scarf={false} tone={tone} face={t > 9.6 ? "angry" : "sad"} look={[-0.4, 0.7]} mouth={saying(t, 6.6, 9) || saying(t, 10, 12.6) ? "open" : "grit"} />
        {/* The only wet thing on its face is not rain: there is a roof. */}
        <circle cx={650} cy={470 + ((t * 70) % 260)} r={16} fill="#bfeaff" stroke={INK} strokeWidth={6} opacity={t > 7.4 ? 1 : 0} />
      </g>
    );
  return (
    <g transform={`${shake(t, 0.6, 14, 0.8)} ${cam(800, 450, 1.02 + t * 0.012)}`}>
      <Hall t={t} on={0.12} />
      <Fill c="#cfe0ff" o={light * 0.7} />
      <path d="M-200 790 H1800 V1200 H-200Z" fill="#141031" />
      <Justo x={1020} y={870} s={1.2} flip scarf={false} hood={t < 0.6} tone={t < 0.6 ? BLACK : tone} eyes={t < 0.6 ? "#ff3b4e" : undefined} face={t < 0.6 ? "angry" : "sad"} mouth="flat" look={[0.4, 0.8]} />
      <Oda x={430} y={880} s={1.05} r={-8} tone={tone} face="scared" look={[1, -1]} mouth={saying(t, 3.4, 5) ? "open" : "grit"} crack={1} />
    </g>
  );
};

const witness: Scene = (t) => {
  const z = lerp(1, 2.7, ease(seg(t, 1.6, 5.6)));
  return (
    <g transform={cam(lerp(800, 893, seg(z, 1, 2)), lerp(450, 338, seg(z, 1, 2)), z)}>
      <rect {...box} y={-200} height={1300} fill="url(#s-night)" />
      <Stars t={t} />
      <Lento x={680} y={800} s={1.65} tone={NIGHT} face="scared" look={[0, 0]} mouth="flat" />
      {/* What it sees is in its eye. */}
      <g transform="translate(866 412)">
        <circle r={28} fill="#0b0a24" />
        <circle r={28} fill="url(#g-blue)" opacity=".7" />
        <Justo x={0} y={27} s={0.077} scarf={false} tone={{ c: "#020208", k: 1 }} eyes="#ff3b4e" face="angry" />
      </g>
      <path d="M-200 790 C300 760 1300 770 1800 790 V1200 H-200Z" fill="#0d0b2a" />
      {Array.from({ length: 20 }, (_, i) => {
        const x = i * 88 - 60 + rnd(i) * 40;
        const h = 260 + rnd(i + 5) * 330;
        const b = Math.sin(t * 1.3 + i) * 14;
        return i > 7 && i < 13 ? null : <path key={i} d={`M${x} 920 Q${x + b} ${920 - h / 2} ${x + b * 2} ${920 - h}`} stroke="#0d0b2a" strokeWidth={24} fill="none" strokeLinecap="round" />;
      })}
    </g>
  );
};

const home: Scene = (t) => {
  const dark = t > 8;
  const guest = seg(t, 5.6, 6.8);
  return (
    <g transform={cam(800, 450, lerp(1, 1.1, ease(t / 10)))}>
      <rect {...box} y={-200} height={1300} fill={dark ? "#070616" : "#3b2a63"} />
      {!dark && <circle cx={240} cy={420} r={520} fill="url(#g-sun)" opacity=".35" />}
      {/* window */}
      <rect x={960} y={110} width={420} height={400} rx={30} fill="url(#s-night)" {...pen} strokeWidth={24} />
      <clipPath id="home-window">
        <rect x={972} y={122} width={396} height={376} rx={20} />
      </clipPath>
      <g clipPath="url(#home-window)">
        <circle cx={1060} cy={210} r={46} fill="#eef1ff" />
        <g transform={`translate(${lerp(300, 0, out(guest))} 0)`}>
          <Justo x={1210} y={690} s={0.78} flip scarf={false} tone={{ c: "#04040c", k: 1 }} eyes="#dfe6ff" face="sad" look={[0, 0]} />
        </g>
      </g>
      <path d="M1170 110 V510 M960 310 H1380" stroke={INK} strokeWidth={16} />
      {/* a drawing of JUSTO on the wall */}
      {!dark && (
        <G x={620} y={270} r={-6}>
          <rect x={-90} y={-110} width={180} height={220} fill="#fffef0" {...pen} strokeWidth={8} />
          <path d="M-46 -30 a46 46 0 0 1 92 0 v26 a46 40 0 0 1 -92 0Z M-50 -34 h100 M-20 -8 v10 M20 -8 v10 M-18 18 q18 14 36 0" fill="none" stroke="#2f56d8" strokeWidth={8} strokeLinecap="round" />
          <path d="M-52 48 h104 M-52 58 h104" stroke="#e8503f" strokeWidth={9} strokeLinecap="round" />
          <path d="M-46 86 h92" stroke={INK} strokeWidth={7} strokeLinecap="round" />
        </G>
      )}
      {/* bed: a big leaf */}
      <path d="M150 640 C170 560 560 540 620 620 C650 720 640 800 600 860 H170 C130 800 130 700 150 640Z" fill={dark ? "#16132e" : "#fffef0"} {...pen} strokeWidth={13} />
      <Mimo x={400} y={945 + Math.sin(t * 1.6) * 5} s={1.12} r={-12} face={t < 2.6 ? "happy" : "shut"} mouth={saying(t, 3, 5.6) ? "open" : "smile"} tone={dark ? { c: "#070616", k: 0.8 } : undefined} glow={0.12} />
      <path d={`M120 850 C190 ${786 + Math.sin(t * 1.6) * 6} 420 ${770 + Math.sin(t * 1.6) * 8} 600 780 C760 740 880 760 960 830 L980 920 H110Z`} fill={dark ? "#1c0d14" : "#e8503f"} {...pen} strokeWidth={13} />
      <path d="M170 850 C360 800 640 810 940 850" fill="none" stroke={dark ? "#12050c" : "#b93a2e"} strokeWidth={14} strokeLinecap="round" />
      <path d="M-200 850 H1800 V1200 H-200Z" transform="translate(0 30)" fill={dark ? "#04040c" : "#241943"} {...pen} />
      {t > 9 && <Fill c="#04040c" o={seg(t, 9, 9.8)} />}
    </g>
  );
};

const end: Scene = (t) => (
  <g transform={shake(t, 0.4, 20, 0.5)}>
    <Fill c="#04040c" />
    {t > 0.4 && <Big text="TO BE CONTINUED" y={480} size={170} edge="#e8264f" />}
    {t > 1.8 && (
      <text x={800} y={620} textAnchor="middle" fontSize={54} fill="#fffef0" opacity={seg(t, 1.8, 2.4)} style={{ fontFamily: "var(--font-comic)", letterSpacing: 3 }}>
        LENTO SAW EVERYTHING.
      </text>
    )}
  </g>
);

const SCENES: Record<string, Scene> = { morning, jump, advice, rock, wake, punch, title, proud, train, evening, council, attack, reveal, witness, home, end };
export const hasScene = (id: string) => id in SCENES;
export const drawScene = (id: string, t: number) => SCENES[id]?.(t) ?? null;
export { H, W };
