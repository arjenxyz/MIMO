/**
 * One drawing for each Oxford level, shown on that level's pack cards:
 * A1 a seed, A2 a sprout, B1 a tree, B2 a forest. Same pen-and-marker style
 * as the page pictures. Decoration only (aria-hidden).
 */

const pen = { fill: "none", stroke: "currentColor", strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const line = { stroke: "currentColor", strokeWidth: 2.4, strokeLinejoin: "round" } as const;
/** Paths are written in short parts. */
const d = (...parts: string[]) => parts.join(" ");

export type LevelId = "a1" | "a2" | "b1" | "b2";

function Spark({ x, y, r = 5, className = "fill-co", delay = 0 }: { x: number; y: number; r?: number; className?: string; delay?: number }) {
  const k = r * 0.28;
  return (
    <path
      className={`tb-twinkle ${className}`}
      style={{ animationDelay: `${delay}ms` }}
      d={`M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z`}
    />
  );
}

/** The soil every level grows from. */
const Soil = () => <path className="fill-warn/30" {...line} d={d("M14 82", "Q60 62 106 82", "Z")} />;
const Sun = () => <circle cx="98" cy="20" r="8" className="fill-hl" {...line} />;

const SCENES: Record<LevelId, () => React.ReactElement> = {
  // A1: a seed in the soil, just starting.
  a1: () => (
    <>
      <Sun />
      <Soil />
      <g className="tb-bob">
        <ellipse cx="60" cy="70" rx="11" ry="8" className="fill-warn/60" {...line} transform="rotate(-20 60 70)" />
        <path {...pen} strokeWidth={2.4} className="stroke-ok" d={d("M63 62", "q3 -8 -2 -14")} />
        <path className="fill-ok/40" {...line} strokeWidth={1.8} d={d("M61 48", "c-6 -2 -10 -6 -10 -10", "c6 0 10 4 10 10", "Z")} />
      </g>
      <circle cx="36" cy="36" r="3" className="fill-co/40" />
      <circle cx="44" cy="26" r="2.5" className="fill-co/40" />
      <circle cx="80" cy="44" r="2.5" className="fill-co/40" />
      <Spark x={22} y={22} r={4} delay={600} />
    </>
  ),
  // A2: a small sprout with two leaves.
  a2: () => (
    <>
      <Sun />
      <Soil />
      <path {...pen} className="stroke-ok" strokeWidth={3} d={d("M60 74", "V44")} />
      <g className="tb-sway" style={{ transformOrigin: "60px 74px" }}>
        <path className="fill-ok/40" {...line} d={d("M60 52", "C50 52 40 46 38 36", "C50 36 58 42 60 52", "Z")} />
        <path className="fill-ok/40" {...line} d={d("M60 46", "C68 44 78 36 80 26", "C68 26 60 34 60 46", "Z")} />
      </g>
      <Spark x={24} y={26} r={4} delay={600} />
    </>
  ),
  // B1: a young tree with fruit.
  b1: () => (
    <>
      <Sun />
      <Soil />
      <path className="fill-warn/60" {...line} d={d("M56 76", "L58 50", "h6", "L66 76", "Z")} />
      <g className="tb-sway" style={{ transformOrigin: "61px 76px" }}>
        <path className="fill-ok/40" {...line} d={d("M40 46", "a14 14 0 0 1 8 -24", "a16 16 0 0 1 28 -2", "a14 14 0 0 1 6 26", "a14 14 0 0 1 -20 4", "a14 14 0 0 1 -22 -4", "Z")} />
        <circle cx="50" cy="38" r="3" className="fill-bad/60" />
        <circle cx="70" cy="30" r="3" className="fill-bad/60" />
        <circle cx="72" cy="44" r="3" className="fill-bad/60" />
      </g>
      <Spark x={22} y={24} r={4} delay={600} />
    </>
  ),
  // B2: a whole forest.
  b2: () => (
    <>
      <Sun />
      <Soil />
      <path className="fill-ok/30" {...line} d={d("M18 74", "L32 38", "L46 74", "Z")} />
      <path className="fill-ok/50" {...line} d={d("M42 72", "L60 22", "L78 72", "Z")} />
      <path className="fill-ok/30" {...line} d={d("M74 74", "L88 42", "L102 74", "Z")} />
      <path {...pen} d={d("M32 74", "v6", "M60 72", "v8", "M88 74", "v6")} />
      <Spark x={60} y={12} r={5} className="fill-hl" />
      <Spark x={18} y={24} r={4} delay={700} />
    </>
  ),
};

/** The drawing for a level's packs. */
export function LevelArt({ level, className = "" }: { level: LevelId; className?: string }) {
  const Scene = SCENES[level];
  return (
    <svg viewBox="0 0 120 90" className={`text-ink ${className}`} aria-hidden="true">
      <Scene />
    </svg>
  );
}
