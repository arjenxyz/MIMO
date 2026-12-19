/**
 * Hand-drawn pictures for the live game pages, in the app's own colours.
 * All of them are decoration (aria-hidden).
 */

const pen = { fill: "none", stroke: "currentColor", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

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

const TILES = ["fill-co", "fill-hl", "fill-ok", "fill-bad"];

/** The class board with a word and four answers, and two phones answering. */
export function LiveHeroArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 360 250" className={`text-ink ${className}`} aria-hidden="true">
      <path className="fill-soft" d="M52 74c28-46 100-60 152-52 58 9 118 36 130 88 11 50-24 102-82 120-62 19-150 14-196-22C12 176 26 118 52 74Z" />

      {/* the board */}
      <g transform="rotate(-2 170 100)">
        <rect x="70" y="26" width="200" height="140" rx="14" className="fill-paper" stroke="currentColor" strokeWidth="2.6" />
        <text x="170" y="66" textAnchor="middle" className="fill-ink font-serif" fontSize="26" fontWeight="700">
          brave
        </text>
        {[0, 1, 2, 3].map((i) => (
          <rect
            key={i}
            x={86 + (i % 2) * 88}
            y={82 + Math.floor(i / 2) * 36}
            width="80"
            height="28"
            rx="8"
            className={TILES[i]}
            stroke="currentColor"
            strokeWidth="2"
          />
        ))}
        <path className="scribble-draw stroke-ink" style={{ animationDelay: "600ms" }} pathLength={1} {...pen} d="M240 92l6 7 12-14" />
        {/* timer ring */}
        <circle cx="246" cy="48" r="11" className="fill-paper" stroke="currentColor" strokeWidth="2" />
        <path {...pen} className="stroke-co" d="M246 37a11 11 0 0 1 11 11" />
      </g>
      <path {...pen} d="M150 170l-10 34M196 170l10 34M128 204h90" />

      {/* left phone */}
      <g className="tb-bob" style={{ animationDelay: "0ms" }}>
        <rect x="22" y="118" width="54" height="96" rx="11" className="fill-paper" stroke="currentColor" strokeWidth="2.5" />
        <rect x="30" y="140" width="38" height="14" rx="4" className="fill-co" />
        <rect x="30" y="158" width="38" height="14" rx="4" className="fill-hl" stroke="currentColor" strokeWidth="1.5" />
        <rect x="30" y="176" width="38" height="14" rx="4" className="fill-ok" />
        <path {...pen} d="M42 126h14" />
      </g>
      {/* right phone */}
      <g className="tb-bob" style={{ animationDelay: "800ms" }}>
        <rect x="286" y="110" width="54" height="96" rx="11" className="fill-paper" stroke="currentColor" strokeWidth="2.5" />
        <text x="313" y="152" textAnchor="middle" className="fill-ok font-serif" fontSize="22" fontWeight="700">
          +860
        </text>
        <path {...pen} className="stroke-co" d="M298 170c6-4 10 3 16 0s10-3 16 0" />
        <path {...pen} d="M306 118h14" />
      </g>

      {/* a quick hand line from a phone to the board */}
      <path
        className="scribble-draw stroke-co"
        style={{ animationDelay: "300ms" }}
        pathLength={1}
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        d="M78 130c10-6 16-8 26-6"
      />

      <Spark x={56} y={40} r={8} delay={0} />
      <Spark x={300} y={70} r={6} className="fill-hl" delay={600} />
      <Spark x={24} y={96} r={5} delay={1200} />
      <Spark x={344} y={222} r={7} delay={300} />
      <circle cx="96" cy="226" r="3" className="fill-co/50" />
      <circle cx="252" cy="232" r="2.5" className="fill-co/50" />
    </svg>
  );
}

/** A small board with four tiles, for "New game". */
export function BoardArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 80" className={`text-ink ${className}`} aria-hidden="true">
      <rect x="8" y="6" width="84" height="60" rx="8" className="fill-paper" stroke="currentColor" strokeWidth="2.4" />
      <path {...pen} d="M30 18h40" />
      {[0, 1, 2, 3].map((i) => (
        <rect
          key={i}
          x={16 + (i % 2) * 36}
          y={26 + Math.floor(i / 2) * 18}
          width="32"
          height="13"
          rx="4"
          className={TILES[i]}
          stroke="currentColor"
          strokeWidth="1.6"
        />
      ))}
      <path {...pen} d="M42 66l-4 10M58 66l4 10" />
    </svg>
  );
}

/** A phone with a code on it, for joining. */
export function JoinArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 80" className={`text-ink ${className}`} aria-hidden="true">
      <rect x="32" y="4" width="36" height="72" rx="8" className="fill-paper" stroke="currentColor" strokeWidth="2.4" />
      <rect x="38" y="22" width="24" height="12" rx="3" className="fill-hl" stroke="currentColor" strokeWidth="1.6" />
      <path {...pen} d="M40 46h20M40 54h14" />
      <path {...pen} d="M46 10h8" />
      <Spark x={80} y={20} r={6} />
      <Spark x={18} y={56} r={5} className="fill-hl" delay={500} />
    </svg>
  );
}
