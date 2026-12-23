/**
 * Hand-drawn pictures for the main pages, in the same pen-and-marker style as
 * the Taboo pictures. Plain SVG in the app's own colours, so they follow the
 * light and dark theme. All of them are decoration (aria-hidden).
 */

export const pen = { fill: "none", stroke: "currentColor", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const line = { stroke: "currentColor", strokeWidth: 2.5, strokeLinejoin: "round" } as const;

/** A four-point sparkle. */
export function Spark({ x, y, r = 7, className = "fill-co", delay = 0 }: { x: number; y: number; r?: number; className?: string; delay?: number }) {
  const k = r * 0.28;
  return (
    <path
      className={`tb-twinkle ${className}`}
      style={{ animationDelay: `${delay}ms` }}
      d={`M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z`}
    />
  );
}

/** The soft shape behind each big picture. */
function Blob({ d = 0 }: { d?: number }) {
  const shapes = [
    "M58 70c26-44 98-58 150-50 58 9 116 34 128 86 12 50-22 104-80 122-62 19-150 16-198-20C14 178 32 114 58 70Z",
    "M40 96c10-52 80-78 146-74 70 4 138 30 146 92 8 58-48 104-118 112-76 9-156-6-172-58-6-22-6-48-2-72Z",
    "M70 52c40-34 132-36 186-8 50 26 82 74 66 124-16 52-84 74-150 70-70-4-132-30-146-82-10-40 10-80 44-104Z",
  ];
  return <path className="fill-soft" d={shapes[d % shapes.length]} />;
}

function Svg({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 360 250" className={`text-ink ${className}`} aria-hidden="true">
      {children}
    </svg>
  );
}

/* ---------- small pictures for tiles (64 × 64) ---------- */

function Small({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={`text-ink ${className}`} aria-hidden="true">
      {children}
    </svg>
  );
}
const sm = { stroke: "currentColor", strokeWidth: 2.2, strokeLinejoin: "round" } as const;
const smPen = { fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Headphones. */
export function ListenSpot({ className = "" }: { className?: string }) {
  return (
    <Small className={className}>
      <path {...smPen} strokeWidth={3} d="M12 36c0-14 9-24 20-24s20 10 20 24" />
      <rect x="8" y="32" width="12" height="20" rx="5" className="fill-co" {...sm} />
      <rect x="44" y="32" width="12" height="20" rx="5" className="fill-co" {...sm} />
    </Small>
  );
}

/** A page with a gap to fill. */
export function ReadSpot({ className = "" }: { className?: string }) {
  return (
    <Small className={className}>
      <rect x="12" y="8" width="40" height="50" rx="6" className="fill-paper" {...sm} />
      <path {...smPen} className="stroke-mute" d="M19 20h26M19 28h10M19 36h26M19 44h18" />
      <rect x="31" y="24" width="14" height="8" rx="2" className="fill-hl" />
    </Small>
  );
}

/** An open book. */
export function BookSpot({ className = "" }: { className?: string }) {
  return (
    <Small className={className}>
      <path className="fill-paper" {...sm} d="M6 16c9-3 18-2 26 2v34c-8-4-17-5-26-2Z" />
      <path className="fill-paper" {...sm} d="M58 16c-9-3-18-2-26 2v34c8-4 17-5 26-2Z" />
      <path {...smPen} className="stroke-mute" d="M12 26c5-1 10-1 14 1M12 34c5-1 10-1 14 1M38 27c4-2 9-2 14-1M38 35c4-2 9-2 14-1" />
    </Small>
  );
}

/* ---------- closed and locked screens ---------- */

export type ClosedKind = "soon" | "updating" | "maintenance" | "error" | "other";

/** For developers: a key and a code window. */
export function DevArt({ className = "" }: { className?: string }) {
  return (
    <Svg className={className}>
      <Blob />
      <rect x="70" y="50" width="200" height="140" rx="14" className="fill-paper" {...line} />
      <path className="fill-co" d="M70 64c0-7.7 6.3-14 14-14h172c7.7 0 14 6.3 14 14v8H70Z" />
      <circle cx="88" cy="61" r="3.5" className="fill-paper" />
      <circle cx="100" cy="61" r="3.5" className="fill-paper" />
      <circle cx="112" cy="61" r="3.5" className="fill-paper" />
      <text x="96" y="114" className="fill-co font-mono" fontSize="26" fontWeight="700">
        &lt;/&gt;
      </text>
      <path {...pen} className="stroke-line" d="M96 138h120M96 156h80M96 174h100" />
      <rect x="200" y="96" width="8" height="22" className="fill-ink tb-twinkle" />
      {/* key */}
      <g className="tb-sway" style={{ transformOrigin: "290px 170px" }}>
        <g transform="rotate(-30 290 170)">
          <circle cx="262" cy="170" r="20" className="fill-hl" {...line} />
          <circle cx="262" cy="170" r="7" className="fill-paper" {...line} />
          <path className="fill-hl" {...line} d="M280 164h62v12h-8v10h-10v-10h-8v8h-10v-8h-26Z" />
        </g>
      </g>
      <Spark x={46} y={80} r={7} delay={300} />
      <Spark x={316} y={56} r={6} className="fill-co" delay={1100} />
    </Svg>
  );
}

