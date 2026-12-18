/**
 * A small drawing for each Oxford pack, of one word that is in the pack
 * (lib/content/packScenes.ts). Same pen-and-marker style as the page pictures.
 * Decoration only (aria-hidden).
 */

const pen = { fill: "none", stroke: "currentColor", strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const line = { stroke: "currentColor", strokeWidth: 2.4, strokeLinejoin: "round" } as const;
/** Paths are written in short parts. */
const d = (...parts: string[]) => parts.join(" ");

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

const Ground = () => <path {...pen} d="M8 82h104" />;

const SCENES: Record<string, () => React.ReactElement> = {
  bicycle: () => (
    <>
      <Ground />
      <g className="tb-bob">
        <circle cx="34" cy="64" r="14" className="fill-paper" {...line} />
        <circle cx="86" cy="64" r="14" className="fill-paper" {...line} />
        <circle cx="34" cy="64" r="2.5" className="fill-ink" />
        <circle cx="86" cy="64" r="2.5" className="fill-ink" />
        <path {...pen} className="stroke-co" strokeWidth={3} d={d("M34 64", "L50 42", "H76", "L86 64", "M50 42", "L60 64", "L76 42")} />
        <path {...pen} d={d("M44 34", "h12", "M50 34", "v8", "M76 42", "l-3 -12", "h9")} />
      </g>
      <Spark x={100} y={24} className="fill-hl" />
    </>
  ),
  camera: () => (
    <>
      <rect x="44" y="22" width="20" height="10" rx="3" className="fill-paper" {...line} />
      <rect x="24" y="30" width="72" height="46" rx="9" className="fill-co/30" {...line} />
      <circle cx="60" cy="53" r="15" className="fill-paper" {...line} />
      <circle cx="60" cy="53" r="7" className="fill-co" {...line} />
      <circle cx="57" cy="50" r="2" className="fill-paper" />
      <circle cx="85" cy="40" r="3.5" className="fill-hl" {...line} />
      <Spark x={104} y={20} r={7} className="fill-hl" />
      <Spark x={14} y={24} delay={900} />
    </>
  ),
  football: () => {
    // Centre patch and the five patches round it, cut at the edge of the ball.
    const patch = (x: number, y: number, r: number) =>
      Array.from({ length: 5 }, (_, k) => {
        const a = ((-90 + k * 72) * Math.PI) / 180;
        return `${k ? "L" : "M"}${(x + r * Math.cos(a)).toFixed(1)} ${(y + r * Math.sin(a)).toFixed(1)}`;
      }).join("") + "Z";
    const ring = [0, 1, 2, 3, 4].map((k) => {
      const a = ((90 + k * 72) * Math.PI) / 180;
      return [64 + 23 * Math.cos(a), 54 + 23 * Math.sin(a)] as const;
    });
    return (
      <>
        <Ground />
        <path {...pen} className="stroke-line" d={d("M14 42", "h14", "M10 52", "h16", "M16 62", "h12")} />
        <defs>
          <clipPath id="pk-ball">
            <circle cx="64" cy="54" r="24" />
          </clipPath>
        </defs>
        <g className="tb-bob">
          <circle cx="64" cy="54" r="24" className="fill-paper" />
          <g clipPath="url(#pk-ball)">
            <path className="fill-ink" d={patch(64, 54, 8)} />
            {ring.map(([x, y], k) => (
              <path key={k} className="fill-ink" d={patch(x, y, 9)} />
            ))}
            <path {...pen} strokeWidth={1.6} d={ring.map(([x, y]) => `M64 54L${x.toFixed(1)} ${y.toFixed(1)}`).join("")} />
          </g>
          <circle cx="64" cy="54" r="24" fill="none" {...line} />
        </g>
      </>
    );
  },
  guitar: () => (
    <>
      <g transform="rotate(-28 60 50)">
        <rect x="56" y="4" width="8" height="40" rx="2" className="fill-warn/40" {...line} />
        <rect x="53" y="0" width="14" height="8" rx="3" className="fill-paper" {...line} />
        <path className="fill-hl" {...line} d={d("M60 38", "c-12 0 -16 8 -12 16", "c-10 4 -10 24 6 26", "h12", "c16 -2 16 -22 6 -26", "c4 -8 0 -16 -12 -16", "Z")} />
        <circle cx="60" cy="58" r="5" className="fill-ink" />
        <path {...pen} strokeWidth={1.2} d="M58 6V74M62 6V74" />
      </g>
      <g className="tb-bob">
        <path {...pen} className="stroke-co" d={d("M96 30", "V16", "l8 -3", "V27")} />
        <circle cx="94" cy="31" r="3" className="fill-co" />
        <circle cx="102" cy="28" r="3" className="fill-co" />
      </g>
    </>
  ),
  mountain: () => (
    <>
      <circle cx="92" cy="22" r="9" className="fill-hl" {...line} />
      <path className="fill-co/30" {...line} d={d("M6 82", "L42 28", "L64 58", "L80 42", "L114 82", "Z")} />
      <path className="fill-paper" {...line} d={d("M42 28", "L33 42", "l6 -3", "l4 4", "l5 -4", "l3 2", "Z")} />
      <path {...pen} className="stroke-ok" d={d("M20 82", "l4 -8", "l4 8", "M96 82", "l4 -8", "l4 8")} />
    </>
  ),
  plane: () => (
    <>
      <path {...pen} className="stroke-line" d={d("M8 30", "h18", "M4 40", "h14")} />
      <g className="tb-bob">
        <path className="fill-co" {...line} d={d("M30 46", "l-8 -16", "h9", "l13 15", "Z")} />
        <path className="fill-paper" {...line} d={d("M26 46", "h64", "c10 0 18 4 18 7", "s-8 7 -18 7", "H32", "Z")} />
        <path className="fill-co" {...line} d={d("M58 52", "l-14 22", "h10", "l20 -22", "Z")} />
        <circle cx="66" cy="50" r="2" className="fill-co" />
        <circle cx="74" cy="50" r="2" className="fill-co" />
        <circle cx="82" cy="50" r="2" className="fill-co" />
        <path className="fill-hl" d={d("M96 48", "h4", "c2 1 4 2 4 3", "h-8", "Z")} />
      </g>
      <Spark x={100} y={22} className="fill-hl" delay={500} />
    </>
  ),
  rain: () => (
    <>
      <g className="tb-bob">
        <path className="fill-paper" {...line} d={d("M30 50", "a12 12 0 0 1 8 -22", "a16 16 0 0 1 30 -6", "a13 13 0 0 1 16 26", "Z")} />
      </g>
      <path {...pen} className="stroke-co" d={d("M40 60", "l-3 8", "M56 60", "l-3 8", "M72 60", "l-3 8", "M48 72", "l-3 8", "M64 72", "l-3 8")} />
      <Spark x={100} y={70} delay={300} />
    </>
  ),
  tea: () => (
    <>
      <g className="tb-bob">
        <path {...pen} className="stroke-mute" d={d("M50 30", "c-4 -5 4 -8 0 -14", "M62 30", "c-4 -5 4 -8 0 -14")} />
      </g>
      <ellipse cx="58" cy="80" rx="34" ry="4" className="fill-soft" {...line} />
      <path className="fill-paper" {...line} d={d("M34 40", "h48", "v14", "a20 20 0 0 1 -20 20", "h-8", "a20 20 0 0 1 -20 -20", "Z")} />
      <path {...pen} d={d("M82 46", "a8 8 0 0 1 0 16")} />
      <path className="fill-warn/40" d={d("M37 44", "h42", "v6", "h-42", "Z")} />
      <path {...pen} strokeWidth={1.4} d={d("M42 40", "v16")} />
      <rect x="38" y="56" width="8" height="9" rx="1.5" className="fill-hl" {...line} strokeWidth={1.6} />
    </>
  ),
  train: () => (
    <>
      <path {...pen} d="M6 82h108" />
      <g className="tb-bob">
        <circle cx="34" cy="20" r="5" className="fill-paper" {...line} />
        <circle cx="26" cy="12" r="4" className="fill-paper" {...line} />
      </g>
      <rect x="30" y="26" width="9" height="14" className="fill-ink" />
      <rect x="20" y="38" width="52" height="30" rx="5" className="fill-co/30" {...line} />
      <rect x="66" y="24" width="28" height="44" rx="4" className="fill-co" {...line} />
      <rect x="72" y="30" width="16" height="12" rx="2" className="fill-paper" {...line} />
      <circle cx="34" cy="72" r="7" className="fill-paper" {...line} />
      <circle cx="54" cy="72" r="7" className="fill-paper" {...line} />
      <circle cx="80" cy="72" r="7" className="fill-paper" {...line} />
      <circle cx="16" cy="56" r="3.5" className="fill-hl" {...line} />
    </>
  ),
  bridge: () => (
    <>
      <path {...pen} className="stroke-co" d={d("M6 76", "q8 -4 16 0", "t16 0", "t16 0", "t16 0", "t16 0", "t16 0", "t16 0")} />
      <path className="fill-paper" {...line} d={d("M6 54", "h108", "v8", "H6", "Z")} />
      <rect x="26" y="24" width="8" height="52" className="fill-bad/60" {...line} />
      <rect x="86" y="24" width="8" height="52" className="fill-bad/60" {...line} />
      <path {...pen} d={d("M6 50", "Q30 30 30 26", "Q60 56 90 26", "Q90 30 114 50")} />
      <path {...pen} strokeWidth={1.4} d={d("M46 40", "v14", "M60 46", "v8", "M74 40", "v14")} />
    </>
  ),
  castle: () => (
    <>
      <Ground />
      <g className="tb-sway" style={{ transformOrigin: "60px 26px" }}>
        <path {...pen} d="M60 26V10" />
        <path className="fill-bad/70" {...line} d={d("M60 10", "l14 4", "l-14 4", "Z")} />
      </g>
      <path className="fill-paper" {...line} d={d("M34 82", "V34", "h6", "v-6", "h8", "v6", "h8", "v-6", "h8", "v6", "h8", "v-6", "h8", "v6", "h6", "V82", "Z")} />
      <path className="fill-co/30" {...line} d={d("M16 82", "V30", "h20", "V82", "Z", "M84 82", "V30", "h20", "V82", "Z")} />
      <path className="fill-co" {...line} d={d("M14 30", "l12 -14", "l12 14", "Z", "M82 30", "l12 -14", "l12 14", "Z")} />
      <path className="fill-warn/40" {...line} d={d("M52 82", "V64", "a8 8 0 0 1 16 0", "V82")} />
      <rect x="22" y="44" width="8" height="10" rx="4" className="fill-hl" {...line} strokeWidth={1.6} />
      <rect x="90" y="44" width="8" height="10" rx="4" className="fill-hl" {...line} strokeWidth={1.6} />
    </>
  ),
  forest: () => (
    <>
      <Ground />
      <path className="fill-ok/30" {...line} d={d("M14 70", "L30 30", "L46 70", "Z")} />
      <path className="fill-ok/50" {...line} d={d("M40 72", "L60 18", "L80 72", "Z")} />
      <path className="fill-ok/30" {...line} d={d("M74 70", "L90 34", "L106 70", "Z")} />
      <path {...pen} d={d("M30 70", "v12", "M60 72", "v10", "M90 70", "v12")} />
      <Spark x={60} y={10} className="fill-hl" />
      <circle cx="104" cy="20" r="6" className="fill-hl" {...line} />
    </>
  ),
  gift: () => (
    <>
      <g className="tb-bob">
        <path className="fill-bad/60" {...line} d={d("M60 30", "c-6 -12 -22 -12 -18 -2", "c2 4 12 4 18 2", "Z")} />
        <path className="fill-bad/60" {...line} d={d("M60 30", "c6 -12 22 -12 18 -2", "c-2 4 -12 4 -18 2", "Z")} />
        <rect x="30" y="30" width="60" height="12" rx="2" className="fill-hl" {...line} />
      </g>
      <rect x="34" y="42" width="52" height="38" rx="2" className="fill-hl" {...line} />
      <rect x="55" y="42" width="10" height="38" className="fill-bad/60" {...line} />
      <Spark x={18} y={34} r={6} delay={200} />
      <Spark x={104} y={56} r={5} className="fill-co" delay={1000} />
    </>
  ),
  moon: () => {
    const moon = d("M64 18", "a26 26 0 1 0 22 40", "a20 20 0 0 1 -22 -40", "Z");
    return (
      <>
        <g className="tb-bob">
          <path className="fill-hl" {...line} d={moon} />
          <circle cx="54" cy="56" r="3" className="fill-warn/40" />
          <circle cx="62" cy="68" r="2" className="fill-warn/40" />
        </g>
        <Spark x={92} y={22} r={6} delay={300} />
        <Spark x={100} y={52} r={4} className="fill-hl" delay={900} />
        <Spark x={20} y={30} r={4} delay={1400} />
      </>
    );
  },
  planet: () => (
    <>
      <circle cx="60" cy="46" r="22" className="fill-co/30" {...line} />
      <path {...pen} className="stroke-co" strokeWidth={1.6} d={d("M44 36", "c8 2 18 2 30 -2", "M42 50", "c10 2 24 2 36 -2")} />
      <ellipse cx="60" cy="48" rx="40" ry="9" fill="none" {...line} transform="rotate(-14 60 48)" />
      <Spark x={104} y={16} r={5} className="fill-hl" />
      <Spark x={14} y={70} r={5} delay={800} />
      <circle cx="18" cy="20" r="2" className="fill-ink" />
    </>
  ),
  ship: () => (
    <>
      <g className="tb-bob">
        <rect x="64" y="20" width="10" height="16" className="fill-bad/60" {...line} />
        <rect x="38" y="34" width="44" height="14" rx="2" className="fill-paper" {...line} />
        <circle cx="48" cy="41" r="2.5" className="fill-co" />
        <circle cx="58" cy="41" r="2.5" className="fill-co" />
        <circle cx="68" cy="41" r="2.5" className="fill-co" />
        <path className="fill-co" {...line} d={d("M18 48", "h86", "l-12 20", "H30", "Z")} />
      </g>
      <path {...pen} className="stroke-co" d={d("M6 76", "q8 -5 16 0", "t16 0", "t16 0", "t16 0", "t16 0", "t16 0", "t16 0")} />
    </>
  ),
  tower: () => (
    <>
      <Ground />
      <path className="fill-co" {...line} d={d("M44 30", "L60 8", "L76 30", "Z")} />
      <rect x="46" y="30" width="28" height="52" className="fill-paper" {...line} />
      <circle cx="60" cy="44" r="8" className="fill-hl" {...line} />
      <path {...pen} strokeWidth={1.8} d={d("M60 44", "v-5", "M60 44", "h4")} />
      <rect x="54" y="60" width="12" height="22" rx="6" className="fill-co/30" {...line} />
      <Spark x={22} y={30} r={5} className="fill-hl" />
      <Spark x={98} y={52} r={4} delay={700} />
    </>
  ),
  bee: () => (
    <>
      <path {...pen} className="stroke-line" strokeDasharray="3 5" d={d("M10 70", "c14 -20 26 6 34 -10")} />
      <g className="tb-bob">
        <ellipse cx="54" cy="30" rx="9" ry="12" className="fill-paper" {...line} transform="rotate(-20 54 30)" />
        <ellipse cx="68" cy="30" rx="9" ry="12" className="fill-paper" {...line} transform="rotate(20 68 30)" />
        <ellipse cx="62" cy="52" rx="20" ry="14" className="fill-hl" {...line} />
        <path {...pen} strokeWidth={3} d="M56 39v26M66 39v26" />
        <circle cx="76" cy="49" r="2" className="fill-ink" />
        <path {...pen} d="M42 52l-6 2" />
      </g>
      <circle cx="98" cy="72" r="6" className="fill-bad/60" {...line} />
      <path {...pen} className="stroke-ok" d="M98 78v4" />
    </>
  ),
  drum: () => (
    <>
      <path {...pen} d={d("M30 16", "L58 36", "M90 16", "L62 36")} />
      <circle cx="30" cy="16" r="3.5" className="fill-hl" {...line} />
      <circle cx="90" cy="16" r="3.5" className="fill-hl" {...line} />
      <path className="fill-bad/60" {...line} d={d("M28 42", "V70", "c0 6 64 6 64 0", "V42")} />
      <path {...pen} strokeWidth={1.6} d={d("M28 46", "L40 72", "L52 48", "L64 74", "L76 48", "L88 72")} />
      <ellipse cx="60" cy="42" rx="32" ry="8" className="fill-paper" {...line} />
      <Spark x={104} y={44} r={5} delay={400} />
    </>
  ),
  helicopter: () => (
    <>
      <g className="tb-bob">
        <path {...pen} d="M18 20h76M56 20v10" />
        <path className="fill-co/30" {...line} d={d("M34 46", "a22 16 0 0 1 44 0", "a22 16 0 0 1 -44 0", "Z")} />
        <path className="fill-paper" {...line} d={d("M58 34", "a14 10 0 0 1 16 10", "H58", "Z")} />
        <path {...pen} d={d("M78 44", "H104", "M104 36", "v16")} />
        <path {...pen} d={d("M40 64", "l-4 8", "M70 64", "l4 8", "M28 72", "h56")} />
      </g>
      <Spark x={14} y={50} r={5} className="fill-hl" delay={600} />
    </>
  ),
  leaf: () => (
    <>
      <g className="tb-sway" style={{ transformOrigin: "30px 72px" }}>
        <path className="fill-ok/40" {...line} d={d("M30 72", "C28 42 58 22 96 20", "C96 54 70 76 30 72", "Z")} />
        <path {...pen} d={d("M22 80", "L30 72", "Q62 46 90 26", "M48 58", "l-2 -12", "M60 48", "l12 4", "M64 44", "l-2 -12")} />
      </g>
      <Spark x={100} y={64} r={5} className="fill-hl" delay={300} />
    </>
  ),
  portrait: () => (
    <>
      <path {...pen} d={d("M60 6", "L40 18", "M60 6", "L80 18")} />
      <circle cx="60" cy="6" r="2.5" className="fill-ink" />
      <rect x="32" y="18" width="56" height="62" rx="3" className="fill-hl" {...line} />
      <rect x="40" y="26" width="40" height="46" className="fill-paper" {...line} />
      <path className="fill-co/30" {...line} d={d("M46 72", "c0 -10 6 -14 14 -14", "s14 4 14 14", "Z")} />
      <circle cx="60" cy="44" r="9" className="fill-warn/30" {...line} />
      <path {...pen} strokeWidth={1.6} d="M57 46q3 2 6 0" />
    </>
  ),
  robot: () => (
    <>
      <path {...pen} d="M60 18v-8" />
      <circle cx="60" cy="8" r="3.5" className="fill-bad/60 tb-twinkle" {...line} />
      <rect x="42" y="18" width="36" height="26" rx="6" className="fill-paper" {...line} />
      <circle cx="52" cy="31" r="4" className="fill-co" />
      <circle cx="68" cy="31" r="4" className="fill-co" />
      <path {...pen} strokeWidth={1.8} d="M54 39h12" />
      <rect x="38" y="48" width="44" height="32" rx="6" className="fill-co/30" {...line} />
      <rect x="52" y="56" width="16" height="10" rx="2" className="fill-hl" {...line} strokeWidth={1.6} />
      <g className="tb-sway" style={{ transformOrigin: "84px 54px" }}>
        <path {...pen} d="M82 54l14 -10" />
      </g>
      <path {...pen} d="M38 54l-12 10" />
    </>
  ),
  tent: () => (
    <>
      <Ground />
      <path className="fill-warn/30" {...line} d={d("M16 82", "L60 26", "L104 82", "Z")} />
      <path className="fill-ink/80" {...line} d={d("M60 46", "L48 82", "H72", "Z")} />
      <path {...pen} d="M60 26l-4 -8M60 26l4 -8" />
      <Spark x={22} y={24} r={5} className="fill-hl" />
      <Spark x={96} y={16} r={4} delay={700} />
      <Spark x={104} y={40} r={3} className="fill-hl" delay={1300} />
    </>
  ),
  bacteria: () => (
    <>
      <g className="tb-bob">
        <rect x="24" y="30" width="44" height="24" rx="12" className="fill-ok/40" {...line} />
        <path {...pen} d={d("M24 42", "c-6 -2 -8 4 -14 2")} />
        <circle cx="40" cy="40" r="2" className="fill-ink" />
        <circle cx="52" cy="40" r="2" className="fill-ink" />
        <path {...pen} strokeWidth={1.6} d="M43 46q3 3 6 0" />
      </g>
      <g className="tb-bob" style={{ animationDelay: "900ms" }}>
        <circle cx="86" cy="58" r="14" className="fill-co/30" {...line} />
        <path {...pen} d={d("M98 66", "c4 4 8 2 10 8")} />
        <circle cx="82" cy="56" r="2" className="fill-ink" />
        <circle cx="91" cy="56" r="2" className="fill-ink" />
      </g>
      <circle cx="40" cy="72" r="5" className="fill-hl" {...line} />
      <Spark x={102} y={22} r={5} delay={400} />
    </>
  ),
  creature: () => (
    <>
      <Ground />
      <g className="tb-bob">
        <path className="fill-co/30" {...line} d={d("M34 76", "V46", "a26 26 0 0 1 52 0", "V76", "l-7 -5", "l-6 5", "l-7 -5", "l-6 5", "l-6 -5", "l-7 5", "l-6 -5", "Z")} />
        <path className="fill-hl" {...line} d={d("M40 30", "l-6 -12", "l12 6", "Z", "M80 30", "l6 -12", "l-12 6", "Z")} />
        <circle cx="60" cy="44" r="11" className="fill-paper" {...line} />
        <circle cx="62" cy="45" r="5" className="fill-ink" />
        <circle cx="64" cy="43" r="1.6" className="fill-paper" />
        <path {...pen} d="M52 62q8 6 16 0" />
      </g>
    </>
  ),
  feather: () => (
    <>
      <g className="tb-bob">
        <g transform="rotate(30 60 46)">
          <path className="fill-paper" {...line} d={d("M60 8", "C78 22 76 54 60 72", "C44 54 42 22 60 8", "Z")} />
          <path {...pen} d="M60 14V84" />
          <path {...pen} strokeWidth={1.4} className="stroke-co" d={d("M60 30", "l-10 -6", "M60 42", "l-12 -6", "M60 54", "l-10 -6", "M60 30", "l10 -6", "M60 42", "l12 -6", "M60 54", "l10 -6")} />
        </g>
      </g>
      <Spark x={18} y={26} r={5} className="fill-hl" />
      <Spark x={100} y={70} r={4} delay={800} />
    </>
  ),
  landscape: () => (
    <>
      <circle cx="88" cy="24" r="9" className="fill-hl" {...line} />
      <path className="fill-ok/30" {...line} d={d("M6 62", "Q36 34 66 58", "Q88 44 114 56", "V82", "H6", "Z")} />
      <path className="fill-okbg" {...line} d={d("M6 74", "Q50 58 114 72", "V82", "H6", "Z")} />
      <path {...pen} className="stroke-warn" d={d("M58 82", "Q62 72 74 66")} />
      <path className="fill-ok/50" {...line} d={d("M24 56", "l6 -14", "l6 14", "Z")} />
      <path {...pen} d="M30 56v6" />
      <path {...pen} className="stroke-mute" strokeWidth={1.6} d={d("M44 22", "q3 -3 6 0", "q3 -3 6 0")} />
    </>
  ),
  satellite: () => (
    <>
      <path {...pen} className="stroke-co" strokeWidth={1.6} d={d("M84 64", "a10 10 0 0 0 10 10", "M84 58", "a16 16 0 0 0 16 16")} />
      <g className="tb-bob">
        <g transform="rotate(-24 58 44)">
          <rect x="16" y="36" width="28" height="16" className="fill-co/30" {...line} />
          <rect x="72" y="36" width="28" height="16" className="fill-co/30" {...line} />
          <path {...pen} strokeWidth={1.2} d="M30 36v16M86 36v16M44 44h28" />
          <rect x="48" y="32" width="20" height="24" rx="3" className="fill-hl" {...line} />
          <path {...pen} d="M58 56v8" />
          <path className="fill-paper" {...line} d={d("M50 64", "h16", "a8 6 0 0 1 -16 0", "Z")} />
        </g>
      </g>
      <Spark x={14} y={16} r={4} delay={500} />
      <Spark x={104} y={18} r={5} className="fill-hl" delay={1100} />
    </>
  ),
  tropical: () => (
    <>
      <circle cx="96" cy="20" r="9" className="fill-hl" {...line} />
      <path {...pen} className="stroke-co" d={d("M6 80", "q8 -4 16 0", "t16 0", "t16 0", "t16 0", "t16 0", "t16 0", "t16 0")} />
      <path className="fill-warn/30" {...line} d={d("M22 76", "Q56 58 92 76", "Z")} />
      <path {...pen} strokeWidth={3} d={d("M54 68", "Q50 46 58 28")} />
      <g className="tb-sway" style={{ transformOrigin: "58px 28px" }}>
        <path className="fill-ok/50" {...line} d={d("M58 28", "Q40 16 26 30", "Q42 24 58 28", "Z", "M58 28", "Q76 14 90 26", "Q74 22 58 28", "Z", "M58 28", "Q52 10 64 4", "Q58 16 58 28", "Z")} />
      </g>
      <circle cx="56" cy="32" r="3" className="fill-warn/60" {...line} strokeWidth={1.4} />
    </>
  ),
};

/** The drawing for a pack (a forest when the word has no drawing). */
export function PackArt({ word, className = "" }: { word?: string; className?: string }) {
  const Scene = (word && SCENES[word]) || SCENES.forest;
  return (
    <svg viewBox="0 0 120 90" className={`text-ink ${className}`} aria-hidden="true">
      <Scene />
    </svg>
  );
}

export const PACK_SCENE_WORDS = Object.keys(SCENES);
