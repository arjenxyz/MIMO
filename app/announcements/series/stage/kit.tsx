import type { ReactNode } from "react";

/** The pen of the series: thick ink lines, flat colours, hard shadows and dots. The picture is 1600 × 900. */
export const INK = "#12101f";
export const W = 1600;
export const H = 900;

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** How far `t` is between a and b, from 0 to 1. */
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export const ease = (p: number) => p * p * (3 - 2 * p);
export const out = (p: number) => 1 - (1 - p) ** 3;
export const into = (p: number) => p * p * p;
/** Grows past its size and comes back, for things that pop. */
export const pop = (p: number) => (p <= 0 ? 0 : 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2);
/** The same "chance" every time for the same number. */
export const rnd = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const r1 = (v: number) => Math.round(v * 10) / 10;

/** Colours of a figure in another light: every colour moves towards `c` by `k`. */
export type Tone = { c: string; k: number };
export function paint(tone?: Tone) {
  if (!tone) return (hex: string) => hex;
  const part = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return (hex: string) => "#" + [0, 1, 2].map((i) => Math.round(lerp(part(hex, i), part(tone.c, i), tone.k)).toString(16).padStart(2, "0")).join("");
}

let still = false;
/** For people who ask their device for less motion: the camera does not shake. */
export const keepStill = (on: boolean) => {
  still = on;
};
/** The camera shakes after a hit at `at`. */
export const shake = (t: number, at: number, size = 22, len = 0.6) => {
  if (still || t < at || t > at + len) return "";
  const k = size * (1 - (t - at) / len);
  const n = Math.floor(t * 24);
  return `translate(${r1((rnd(n) - 0.5) * 2 * k)} ${r1((rnd(n + 99) - 0.5) * 2 * k)})`;
};
/** Moves and grows the picture around a point: that point goes to the middle. */
export const cam = (x: number, y: number, z: number) => `translate(${W / 2} ${H / 2}) scale(${z}) translate(${-x} ${-y})`;

export function Limb({ d, w, fill, line = 11 }: { d: string; w: number; fill: string; line?: number }) {
  return (
    <>
      <path d={d} fill="none" stroke={INK} strokeWidth={w + line * 2} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={fill} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

/** An arm or leg with one joint. Angles in degrees: 0 points right, 90 down. */
export function joint(x: number, y: number, a: number, b: number, l1: number, l2: number) {
  const rad = Math.PI / 180;
  const ex = x + Math.cos(a * rad) * l1;
  const ey = y + Math.sin(a * rad) * l1;
  const hx = ex + Math.cos(b * rad) * l2;
  const hy = ey + Math.sin(b * rad) * l2;
  return { d: `M${r1(x)} ${r1(y)} Q${r1(ex)} ${r1(ey)} ${r1(hx)} ${r1(hy)}`, x: hx, y: hy };
}

function starPoints(x: number, y: number, n: number, r: number, R: number, seed: number) {
  const p: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI * i) / n + (rnd(seed + i) - 0.5) * 0.1;
    const q = i % 2 ? r : R * (0.78 + rnd(seed + i * 3) * 0.4);
    p.push(`${r1(x + Math.cos(a) * q)},${r1(y + Math.sin(a) * q)}`);
  }
  return p.join(" ");
}
/** The star of a hit. `p`: 0 to 1, how big it is. */
export function Burst({ x, y, r, p = 1, seed = 1, cold = false }: { x: number; y: number; r: number; p?: number; seed?: number; cold?: boolean }) {
  if (p <= 0) return null;
  const [a, b, c] = cold ? ["#4a3fd1", "#8fd6ff", "#ffffff"] : ["#ff5a4a", "#ffd84f", "#fffef0"];
  return (
    <g transform={`translate(${x} ${y}) scale(${r1(p * 10) / 10})`}>
      <polygon points={starPoints(0, 0, 15, r * 0.62, r, seed)} fill={a} stroke={INK} strokeWidth={11} strokeLinejoin="round" />
      <polygon points={starPoints(0, 0, 14, r * 0.48, r * 0.76, seed + 50)} fill={b} />
      <polygon points={starPoints(0, 0, 12, r * 0.34, r * 0.54, seed + 90)} fill={c} />
    </g>
  );
}

/** Lines that run to one point. They change a few times a second, like in a drawn film. */
export function Rays({ x, y, t = 0, colors, from = 330, n = 46, o = 0.7 }: { x: number; y: number; t?: number; colors: string[]; from?: number; n?: number; o?: number }) {
  const k = Math.floor(t * 9) * 57;
  return (
    <g opacity={o}>
      {Array.from({ length: n }, (_, i) => {
        const a = (2 * Math.PI * i) / n + (rnd(i + k) - 0.5) * 0.12;
        const w = 0.007 + rnd(i * 5 + k) * 0.03;
        const r = from + rnd(i * 9 + k) * 240;
        const at = (q: number, s: number) => `${r1(x + Math.cos(q) * s)},${r1(y + Math.sin(q) * s)}`;
        return <polygon key={i} points={`${at(a, r)} ${at(a - w, 2000)} ${at(a + w, 2000)}`} fill={colors[i % colors.length]} />;
      })}
    </g>
  );
}
/** Lines of speed from one side to the other. */
export function Speed({ t, color = "#fffef0", n = 22, dir = 1, o = 0.8 }: { t: number; color?: string; n?: number; dir?: 1 | -1; o?: number }) {
  return (
    <g stroke={color} strokeLinecap="round" opacity={o}>
      {Array.from({ length: n }, (_, i) => {
        const len = 160 + rnd(i) * 420;
        const x = ((((rnd(i + 7) * 2400 - dir * t * (2600 + rnd(i) * 1500)) % 2400) + 2400) % 2400) - 400;
        const y = 20 + rnd(i + 3) * 860;
        return <path key={i} d={`M${r1(x)} ${r1(y)} h${r1(len)}`} strokeWidth={3 + rnd(i + 1) * 9} />;
      })}
    </g>
  );
}

/** A big sound word: KRAK! It pops up at `at` and stays for `len` seconds. */
export function Boom({ text, x, y, t, at, len = 1.1, size = 210, rot = -8, fill = "#ffe04a", edge = "#e8264f" }: { text: string; x: number; y: number; t: number; at: number; len?: number; size?: number; rot?: number; fill?: string; edge?: string }) {
  if (t < at || t > at + len) return null;
  const s = pop(seg(t, at, at + 0.22)) * (1 + seg(t, at, at + len) * 0.08);
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${Math.max(0.01, s)})`} fontSize={size} textAnchor="middle" strokeLinejoin="round" style={{ fontFamily: "var(--font-comic)", letterSpacing: 4 }}>
      <text x={10} y={12} fill={INK} stroke={INK} strokeWidth={size * 0.19}>{text}</text>
      <text fill={fill} stroke={edge} strokeWidth={size * 0.07} paintOrder="stroke">{text}</text>
    </g>
  );
}

/** Pieces of rock that fly away from a point. `t`: seconds since the hit. */
export function Debris({ x, y, t, n = 16, seed = 1, power = 900, c = ["#a08cb4", "#6b5484"] }: { x: number; y: number; t: number; n?: number; seed?: number; power?: number; c?: [string, string] }) {
  if (t < 0 || t > 3) return null;
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const a = rnd(seed + i) * Math.PI * 2;
        const v = power * (0.35 + rnd(seed + i * 3) * 0.75);
        const r = 14 + rnd(seed + i * 7) * 44;
        return <Rock key={i} x={x + Math.cos(a) * v * t} y={y + Math.sin(a) * v * t + 900 * t * t} r={r} rot={t * 400 * (rnd(i) - 0.5)} seed={seed + i} c={c} />;
      })}
    </>
  );
}
export function Rock({ x, y, r, rot = 0, seed = 1, c = ["#a08cb4", "#6b5484"] }: { x: number; y: number; r: number; rot?: number; seed?: number; c?: [string, string] }) {
  const n = 7;
  const pts = Array.from({ length: n }, (_, i) => {
    const q = r * (0.8 + rnd(seed * 13 + i) * 0.32);
    return [r1(Math.cos((i / n) * 6.283) * q), r1(Math.sin((i / n) * 6.283) * q)];
  });
  const s = pts.map((p) => p.join(",")).join(" ");
  return (
    <g transform={`translate(${r1(x)} ${r1(y)}) rotate(${r1(rot)})`}>
      <polygon points={s} fill={c[0]} />
      <polygon points={`${pts.slice(0, 5).map((p) => p.join(",")).join(" ")} ${r1(-r * 0.12)},${r1(-r * 0.1)}`} fill={c[1]} />
      <polygon points={s} fill="none" stroke={INK} strokeWidth={Math.max(5, Math.min(14, r * 0.12))} strokeLinejoin="round" />
    </g>
  );
}

export type Face = "calm" | "happy" | "angry" | "scared" | "shut" | "sad";
/** Two eyes with their brows. `look`: −1 to 1, where they look. */
export function Eyes({ x1, x2, y, r, face, look = [0.3, 0], line = 8, white = "#ffffff", pupil = INK, brow = true }: { x1: number; x2: number; y: number; r: number; face: Face; look?: [number, number]; line?: number; white?: string; pupil?: string; brow?: boolean }) {
  const pen = { stroke: INK, strokeWidth: line, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <>
      {[x1, x2].map((x, i) => {
        // s: which way is the nose.
        const s = i ? -1 : 1;
        if (face === "shut" || face === "happy") {
          const k = face === "happy" ? -1 : 1;
          return <path key={i} d={`M${x - r} ${y - k * r * 0.15} Q${x} ${y + k * r * 1.1} ${x + r} ${y - k * r * 0.15}`} fill="none" {...pen} strokeWidth={line * 1.3} />;
        }
        const dot = face === "scared" ? 0.26 : 0.46;
        const px = x + look[0] * r * 0.42;
        const py = y + look[1] * r * 0.42;
        return (
          <g key={i}>
            {face === "angry" ? (
              <path d={`M${x - s * r} ${y - r * 0.85} L${x + s * r} ${y - r * 0.12} C${x + s * r * 1.05} ${y + r * 1.25} ${x - s * r * 1.1} ${y + r * 1.25} ${x - s * r} ${y - r * 0.85}Z`} fill={white} {...pen} />
            ) : (
              <ellipse cx={x} cy={y} rx={r * (face === "scared" ? 1.08 : 0.92)} ry={r * (face === "scared" ? 1.25 : 1.1)} fill={white} {...pen} />
            )}
            <ellipse cx={px} cy={py + (face === "angry" ? r * 0.28 : 0)} rx={r * dot * 0.86} ry={r * dot} fill={pupil} />
            {face !== "scared" && <circle cx={px + r * 0.14} cy={py - r * 0.16 + (face === "angry" ? r * 0.28 : 0)} r={r * 0.14} fill="#fff" />}
            {brow &&
              (face === "angry" ? (
                <path d={`M${x - s * r * 1.35} ${y - r * 1.35} L${x + s * r * 1.15} ${y - r * 0.3}`} {...pen} strokeWidth={line * 1.9} />
              ) : (
                <path d={`M${x - s * r} ${y - r * (face === "sad" || face === "scared" ? 1.45 : 1.75)} Q${x} ${y - r * 2} ${x + s * r} ${y - r * (face === "sad" || face === "scared" ? 2.1 : 1.7)}`} fill="none" {...pen} strokeWidth={line * 1.3} />
              ))}
          </g>
        );
      })}
    </>
  );
}
export type Mouth = "smile" | "flat" | "sad" | "open" | "shout" | "grit";
export function Lips({ x, y, w, mouth, line = 8 }: { x: number; y: number; w: number; mouth: Mouth; line?: number }) {
  const pen = { stroke: INK, strokeWidth: line, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  if (mouth === "smile") return <path d={`M${x - w} ${y} Q${x} ${y + w} ${x + w} ${y}`} fill="none" {...pen} />;
  if (mouth === "sad") return <path d={`M${x - w * 0.8} ${y + w * 0.4} Q${x} ${y - w * 0.4} ${x + w * 0.8} ${y + w * 0.4}`} fill="none" {...pen} />;
  if (mouth === "flat") return <path d={`M${x - w * 0.7} ${y + 4} H${x + w * 0.7}`} fill="none" {...pen} />;
  if (mouth === "grit")
    return (
      <g {...pen} strokeWidth={line * 0.9}>
        <rect x={x - w} y={y - w * 0.2} width={w * 2} height={w * 0.85} rx={w * 0.3} fill="#fff" />
        <path d={`M${x - w} ${y + w * 0.22} H${x + w} M${x - w * 0.35} ${y - w * 0.2} v${w * 0.85} M${x + w * 0.35} ${y - w * 0.2} v${w * 0.85}`} fill="none" strokeWidth={line * 0.55} />
      </g>
    );
  const h = mouth === "shout" ? w * 1.5 : w * 0.9;
  return (
    <>
      <path d={`M${x - w} ${y} Q${x} ${y - w * 0.3} ${x + w} ${y} Q${x + w * 0.9} ${y + h} ${x} ${y + h} Q${x - w * 0.9} ${y + h} ${x - w} ${y}Z`} fill="#5a1030" {...pen} />
      <path d={`M${x - w * 0.5} ${y + h * 0.82} Q${x} ${y + h * 0.4} ${x + w * 0.5} ${y + h * 0.82} Q${x} ${y + h * 1.0} ${x - w * 0.5} ${y + h * 0.82}Z`} fill="#ff5a6a" />
    </>
  );
}

/** Gradients and dots that every scene can use. */
export function Defs() {
  const grad = (id: string, stops: [number, string][]) => (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      {stops.map(([o, c]) => (
        <stop key={o} offset={o} stopColor={c} />
      ))}
    </linearGradient>
  );
  const glow = (id: string, c: string) => (
    <radialGradient id={id}>
      <stop offset="0" stopColor={c} stopOpacity=".95" />
      <stop offset=".4" stopColor={c} stopOpacity=".4" />
      <stop offset="1" stopColor={c} stopOpacity="0" />
    </radialGradient>
  );
  const dots = (id: string, c: string) => (
    <pattern id={id} width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
      <circle cx="8" cy="8" r="4.2" fill={c} />
    </pattern>
  );
  return (
    <defs>
      {grad("s-day", [[0, "#3d7bff"], [0.55, "#8fd0ff"], [1, "#fff1c4"]])}
      {grad("s-dusk", [[0, "#3a1a5e"], [0.35, "#a8326b"], [0.65, "#ff7a4a"], [0.85, "#ffd36b"], [1, "#fff0b5"]])}
      {grad("s-night", [[0, "#07061a"], [0.7, "#1b1748"], [1, "#322a75"]])}
      {grad("s-red", [[0, "#3a0716"], [0.6, "#a3122f"], [1, "#e8264f"]])}
      {glow("g-lime", "#e9ff5e")}
      {glow("g-sun", "#fff6c8")}
      {glow("g-blue", "#6fc8ff")}
      {dots("d-ink", INK)}
      {dots("d-white", "#ffffff")}
    </defs>
  );
}
export const Fill = ({ c, o = 1 }: { c: string; o?: number }) => (o <= 0 ? null : <rect x={-200} y={-200} width={W + 400} height={H + 400} fill={c} opacity={o} />);
export const G = ({ x = 0, y = 0, s = 1, r = 0, flip = false, children }: { x?: number; y?: number; s?: number; r?: number; flip?: boolean; children: ReactNode }) => <g transform={`translate(${r1(x)} ${r1(y)}) rotate(${r1(r)}) scale(${flip ? -s : s} ${s})`}>{children}</g>;
