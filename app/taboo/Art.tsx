/**
 * Hand-drawn pictures for the Taboo pages. Plain SVG in the app's own colours,
 * so they follow the light and dark theme. All of them are decoration (aria-hidden).
 */

const pen = { fill: "none", stroke: "currentColor", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** A four-point sparkle. */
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

/** Two friends, a Taboo card between them, and a timer. */
export function HeroArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 360 250" className={`text-ink ${className}`} aria-hidden="true">
      {/* soft blob behind everything */}
      <path className="fill-soft" d="M58 70c26-44 98-58 150-50 58 9 116 34 128 86 12 50-22 104-80 122-62 19-150 16-198-20C14 178 32 114 58 70Z" />

      {/* the card stack */}
      <g transform="rotate(7 186 130)">
        <rect x="128" y="48" width="118" height="160" rx="14" className="fill-paper stroke-line" strokeWidth="2.5" />
      </g>
      <g className="tb-sway" style={{ transformOrigin: "180px 128px" }}>
        <g transform="rotate(-5 180 128)">
          <rect x="121" y="44" width="118" height="164" rx="14" className="fill-paper" stroke="currentColor" strokeWidth="2.6" />
          <path className="fill-co" d="M121 58c0-7.7 6.3-14 14-14h90c7.7 0 14 6.3 14 14v4H121Z" />
          <text x="180" y="98" textAnchor="middle" className="fill-ink font-serif" fontSize="27" fontWeight="700">dog</text>
          <path {...pen} className="stroke-line" d="M138 112h84" />
          <g className="fill-bad" fontSize="14" fontWeight="600" textAnchor="middle">
            <text x="180" y="136">walk</text>
            <text x="180" y="158">animal</text>
            <text x="180" y="180">fur</text>
          </g>
          {/* red pen crossing out one word */}
          <path className="scribble-draw stroke-bad" style={{ animationDelay: "700ms" }} pathLength={1} fill="none" strokeWidth="2.4" strokeLinecap="round" d="M153 153c9-3 16 2 25-1s16-2 25 1" />
        </g>
      </g>

      {/* left friend, talking */}
      <g className="tb-bob" style={{ animationDelay: "0ms" }}>
        <path className="fill-paper" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" d="M14 40c0-10 8-18 18-18h56c10 0 18 8 18 18v18c0 10-8 18-18 18H52l-12 13 2-13h-10c-10 0-18-8-18-18Z" />
        <path {...pen} className="stroke-co" d="M30 43c6-4 10 4 16 0s10 4 16 0 10 4 16 0 8 3 12 1" />
        <path {...pen} className="stroke-co" d="M30 57c6-4 10 4 16 0s10 4 16 0 8 3 12 1" />
      </g>
      <path className="fill-co/25" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" d="M14 238c2-30 20-46 46-46s44 16 46 46" />
      <circle cx="60" cy="160" r="25" className="fill-hl" stroke="currentColor" strokeWidth="2.5" />
      <circle cx="52" cy="157" r="2.6" className="fill-ink" />
      <circle cx="68" cy="157" r="2.6" className="fill-ink" />
      <path {...pen} d="M51 168c5 5 13 5 18 0" />
      <path {...pen} d="M43 140c6-8 22-10 32-2" />

      {/* right friend, guessing */}
      <g className="tb-bob" style={{ animationDelay: "900ms" }}>
        <path className="fill-paper" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" d="M270 30c0-9 7-16 16-16h42c9 0 16 7 16 16v20c0 9-7 16-16 16h-6l2 13-14-13h-24c-9 0-16-7-16-16Z" />
        <text x="307" y="55" textAnchor="middle" className="fill-co font-serif" fontSize="30" fontWeight="700">?</text>
      </g>
      <path className="fill-bad/20" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" d="M254 238c2-30 20-46 46-46s44 16 46 46" />
      <circle cx="300" cy="160" r="25" className="fill-paper" stroke="currentColor" strokeWidth="2.5" />
      <circle cx="292" cy="156" r="2.6" className="fill-ink" />
      <circle cx="308" cy="156" r="2.6" className="fill-ink" />
      <ellipse cx="300" cy="170" rx="4" ry="5" {...pen} />
      <path {...pen} d="M282 145c-2-9 6-16 14-14M300 134c4-8 16-7 18 2" />

      {/* timer */}
      <g transform="translate(-2 -12)">
      <g className="tb-tilt" style={{ transformOrigin: "248px 34px" }}>
        <path {...pen} d="M236 16h24M236 52h24" />
        <path className="fill-paper" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" d="M239 16c0 10 9 13 9 18s-9 8-9 18h18c0-10-9-13-9-18s9-8 9-18Z" />
        <path className="fill-hl" d="M242 48c1-5 6-7 6-7s5 2 6 7Z" />
      </g>
      </g>

      {/* dashed pen line from the talker to the card */}
      <path className="scribble-draw stroke-co" style={{ animationDelay: "400ms" }} pathLength={1} fill="none" strokeWidth="2" strokeLinecap="round" d="M78 96c8 10 18 14 34 14" />

      <Spark x={110} y={24} r={8} delay={0} />
      <Spark x={262} y={92} r={6} className="fill-hl" delay={600} />
      <Spark x={30} y={110} r={5} delay={1200} />
      <Spark x={344} y={110} r={7} delay={300} />
      <circle cx="96" cy="210" r="3" className="fill-co/50" />
      <circle cx="250" cy="222" r="2.5" className="fill-co/50" />
    </svg>
  );
}

/** Three cards in a fan, for "New game". */
export function FanArt({ className = "" }: { className?: string }) {
  const card = (rot: number, bar: string, delay: number) => (
    <g className="tb-fan" style={{ animationDelay: `${delay}ms`, transformOrigin: "60px 84px" }}>
      <g transform={`rotate(${rot} 60 84)`}>
        <rect x="40" y="14" width="40" height="58" rx="7" className="fill-paper" stroke="currentColor" strokeWidth="2.2" />
        <path className={bar} d="M40 21c0-3.9 3.1-7 7-7h26c3.9 0 7 3.1 7 7v2H40Z" />
        <path {...pen} strokeWidth="2" className="stroke-line" d="M48 36h24M51 46h18M51 54h18M51 62h14" />
      </g>
    </g>
  );
  return (
    <svg viewBox="0 0 120 92" className={`text-ink ${className}`} aria-hidden="true">
      <ellipse cx="60" cy="84" rx="46" ry="6" className="fill-ink/10" />
      {card(-18, "fill-ok", 0)}
      {card(18, "fill-bad", 120)}
      {card(0, "fill-co", 60)}
      <Spark x={104} y={20} r={7} className="fill-hl" delay={200} />
      <Spark x={14} y={36} r={5} delay={900} />
    </svg>
  );
}

/** An open book with a pencil, for "How to play". */
export function BookArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 92" className={`text-ink ${className}`} aria-hidden="true">
      <ellipse cx="60" cy="84" rx="46" ry="6" className="fill-ink/10" />
      <path className="fill-paper" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" d="M60 26c-12-8-28-9-42-5v54c14-4 30-3 42 5 12-8 28-9 42-5V21c-14-4-30-3-42 5Z" />
      <path {...pen} strokeWidth="2.2" d="M60 26v54" />
      <path {...pen} strokeWidth="2" className="stroke-co" d="M27 36c8-2 16-1 24 2M27 46c8-2 16-1 24 2M27 56c6-1 12-1 18 1" />
      <g className="fill-bad">
        <circle cx="72" cy="38" r="4" />
      </g>
      <path {...pen} strokeWidth="2" className="stroke-line" d="M80 37h12M69 49c8-2 16-1 24 1M69 59c6-1 12-1 18 0" />
      <g className="tb-write" style={{ transformOrigin: "96px 30px" }}>
        <path className="fill-hl" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" d="M88 42l20-26 7 5-20 26-9 3Z" />
        <path {...pen} strokeWidth="2" d="M88 42l7 5" />
      </g>
      <Spark x={16} y={12} r={6} delay={400} />
    </svg>
  );
}

/** Step 1: one player looks at the card. */
export function StepLook({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={`text-ink ${className}`} aria-hidden="true">
      <g transform="rotate(8 37 32)">
        <rect x="22" y="10" width="30" height="44" rx="6" className="fill-paper" stroke="currentColor" strokeWidth="2.2" />
        <path className="fill-co" d="M22 16c0-3.3 2.7-6 6-6h18c3.3 0 6 2.7 6 6v2H22Z" />
        <path fill="none" strokeWidth="2" strokeLinecap="round" className="stroke-line" d="M30 28h14M32 36h10M32 43h10" />
      </g>
      <path className="fill-paper" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" d="M4 36c5-8 12-12 19-12s14 4 19 12c-5 8-12 12-19 12S9 44 4 36Z" />
      <circle cx="23" cy="36" r="6" className="fill-co" />
      <circle cx="25" cy="34" r="1.8" className="fill-paper" />
    </svg>
  );
}

/** Step 2: they talk, but the red words are out. */
export function StepTalk({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={`text-ink ${className}`} aria-hidden="true">
      <path className="fill-paper" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" d="M6 16c0-5 4-9 9-9h34c5 0 9 4 9 9v18c0 5-4 9-9 9H28l-10 10 1-10h-4c-5 0-9-4-9-9Z" />
      <path {...pen} strokeWidth="2.2" className="stroke-co" d="M14 20c5-3 8 3 13 0s8 3 13 0" />
      <path {...pen} strokeWidth="2.2" className="stroke-bad" d="M14 31h18" />
      <path {...pen} strokeWidth="2.6" className="stroke-bad" d="M40 26l8 9M48 26l-8 9" />
    </svg>
  );
}

/** Step 3: the team says the word. */
export function StepGuess({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={`text-ink ${className}`} aria-hidden="true">
      <path className="fill-co/25" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" d="M4 60c1-11 7-17 15-17s14 6 15 17" />
      <circle cx="19" cy="34" r="8" className="fill-hl" stroke="currentColor" strokeWidth="2.2" />
      <path className="fill-bad/20" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" d="M30 60c1-11 7-17 15-17s14 6 15 17" />
      <circle cx="45" cy="34" r="8" className="fill-paper" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="46" cy="10" r="9" className="fill-ok" />
      <path fill="none" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="stroke-paper" d="M42 10l3 3 5-6" />
      <path {...pen} strokeWidth="2" d="M30 18l6-4" />
    </svg>
  );
}

/** A small phone with two speech marks, for the line under the tiles. */
export function PhoneArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={`text-ink ${className}`} aria-hidden="true">
      <rect x="14" y="6" width="20" height="36" rx="5" className="fill-paper" stroke="currentColor" strokeWidth="2.2" />
      <path {...pen} strokeWidth="2.2" d="M21 36h6" />
      <rect x="18" y="12" width="12" height="16" rx="2" className="fill-co/30" />
      <path {...pen} strokeWidth="2.2" className="stroke-co" d="M6 14c-3 4-3 10 0 14M42 14c3 4 3 10 0 14" />
    </svg>
  );
}
