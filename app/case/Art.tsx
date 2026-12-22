/**
 * Hand-drawn pictures for the detective case pages, in the app's own colours.
 * All of them are decoration (aria-hidden).
 */

const pen = { fill: "none", stroke: "currentColor", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const KRAFT = "#e8d3a7";
const STRING = "#d62828";

function Spark({ x, y, r = 7, className = "fill-co", delay = 0 }: { x: number; y: number; r?: number; className?: string; delay?: number }) {
  const k = r * 0.28;
  return (
    <path
      className={`tb-twinkle ${className}`}
      style={{ animationDelay: `${delay}ms` }}
      d={`M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z`}
    />
  );
}

/** A tiny face for the drawings. */
function Mug({ x, y, hair, skin = "#f2c9a0" }: { x: number; y: number; hair: string; skin?: string }) {
  return (
    <g>
      <path d={`M${x - 15} ${y + 24}c2-12 8-16 15-16s13 4 15 16Z`} fill={hair === "#1f1a17" ? "#e11d48" : "#3b82f6"} stroke="currentColor" strokeWidth="2" />
      <circle cx={x} cy={y} r="11" fill={skin} stroke="currentColor" strokeWidth="2" />
      <path d={`M${x - 11} ${y - 2}c0-10 22-10 22 0c-6-5-16-5-22 0Z`} fill={hair} stroke="currentColor" strokeWidth="1.8" />
      <circle cx={x - 4} cy={y + 1} r="1.4" fill="currentColor" />
      <circle cx={x + 4} cy={y + 1} r="1.4" fill="currentColor" />
      <path {...pen} strokeWidth="1.6" d={`M${x - 3} ${y + 6}q3 2 6 0`} />
    </g>
  );
}

/** A case file on the desk: a photo pinned to it, a red string to a note, and a magnifying glass. */
export function CaseHeroArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 360 250" className={`text-ink ${className}`} aria-hidden="true">
      <path className="fill-soft" d="M52 74c28-46 100-60 152-52 58 9 118 36 130 88 11 50-24 102-82 120-62 19-150 14-196-22C12 176 26 118 52 74Z" />

      {/* the folder */}
      <g transform="rotate(-4 170 130)">
        <path d="M58 64h70l12 12h132a8 8 0 0 1 8 8v120a8 8 0 0 1-8 8H58a8 8 0 0 1-8-8V72a8 8 0 0 1 8-8Z" fill={KRAFT} stroke="currentColor" strokeWidth="2.6" />
        <text x="72" y="104" className="fill-ink font-mono" fontSize="13" fontWeight="700" letterSpacing="2">
          CASE No. 1
        </text>
        <path {...pen} strokeWidth="2" d="M72 118h70M72 130h52" opacity="0.55" />
        <rect x="150" y="176" width="82" height="22" rx="4" fill="none" stroke={STRING} strokeWidth="2.6" transform="rotate(-8 190 187)" />
        <text x="191" y="193" textAnchor="middle" fill={STRING} className="font-mono" fontSize="12" fontWeight="800" transform="rotate(-8 190 187)" letterSpacing="1">
          SOLVED
        </text>
      </g>

      {/* a photo pinned to the folder, with a string to a note */}
      <g transform="rotate(5 112 160)">
        <rect x="80" y="128" width="64" height="74" rx="3" className="fill-paper" stroke="currentColor" strokeWidth="2.4" />
        <rect x="87" y="135" width="50" height="46" fill="#e9eef1" />
        <svg x="87" y="135" width="50" height="46" viewBox="85 132 54 50" overflow="hidden">
          <Mug x={112} y={155} hair="#1f1a17" />
        </svg>
        <path {...pen} strokeWidth="2" d="M98 192h28" opacity="0.6" />
      </g>
      <circle cx="113" cy="128" r="5" fill={STRING} stroke="currentColor" strokeWidth="1.6" />
      <path className="scribble-draw" style={{ animationDelay: "400ms" }} pathLength={1} fill="none" stroke={STRING} strokeWidth="2.6" strokeLinecap="round" d="M113 128c40-30 80-36 118-22" />
      <g transform="rotate(4 248 110)">
        <rect x="222" y="92" width="62" height="44" rx="3" fill="#fff4b8" stroke="currentColor" strokeWidth="2.2" />
        <path {...pen} strokeWidth="2" d="M230 106h40M230 116h30M230 126h36" opacity="0.6" />
      </g>
      <circle cx="231" cy="105" r="5" fill={STRING} stroke="currentColor" strokeWidth="1.6" />

      {/* the magnifying glass */}
      <g className="tb-bob" style={{ animationDelay: "300ms" }}>
        <circle cx="270" cy="176" r="34" className="fill-hl/40" stroke="currentColor" strokeWidth="5" />
        <path {...pen} strokeWidth="9" d="M294 200l30 30" />
        <path {...pen} strokeWidth="3" className="stroke-paper" d="M252 162a22 22 0 0 1 14-10" />
      </g>

      <Spark x={50} y={44} r={8} delay={0} />
      <Spark x={318} y={64} r={6} className="fill-hl" delay={600} />
      <Spark x={30} y={150} r={5} delay={1200} />
      <circle cx="200" cy="232" r="3" className="fill-co/50" />
      <circle cx="96" cy="226" r="2.5" className="fill-co/50" />
    </svg>
  );
}

/** A small open notebook with a question mark, for "How to play". */
export function NotesArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 80" className={`text-ink ${className}`} aria-hidden="true">
      <path d="M12 14c12-4 26-4 38 4v52c-12-8-26-8-38-4Z" className="fill-paper" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M88 14c-12-4-26-4-38 4v52c12-8 26-8 38-4Z" className="fill-paper" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
      <path {...pen} strokeWidth="2" d="M20 28h22M20 38h18M20 48h22" opacity="0.6" />
      <text x="69" y="54" textAnchor="middle" className="fill-co font-serif" fontSize="30" fontWeight="700">
        ?
      </text>
      <Spark x={92} y={8} r={6} className="fill-hl" delay={300} />
    </svg>
  );
}

/** A phone and a big screen, for the tip under the list. */
export function ScreenArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 60" className={`text-ink ${className}`} aria-hidden="true">
      <rect x="4" y="8" width="40" height="28" rx="4" className="fill-paper" stroke="currentColor" strokeWidth="2.2" />
      <path {...pen} strokeWidth="2" d="M18 44h12M24 36v8" />
      <rect x="38" y="26" width="18" height="30" rx="4" fill={KRAFT} stroke="currentColor" strokeWidth="2.2" />
      <circle cx="47" cy="40" r="4" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}
