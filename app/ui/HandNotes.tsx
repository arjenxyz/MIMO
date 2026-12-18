import { Spark } from "./art/Art";

/**
 * Small handwritten notes and doodles about MIMO and its maker, shared by the phone
 * menu and the computer sidebar. All decoration (the callers hide them from screen readers).
 */

const heart = "M17 26C6 19 3 13 4 9c1-5 7-6 10-2l3 3 3-3c3-4 9-3 10 2 1 4-2 10-13 17Z";

function Heart({ className, delay = 0 }: { className: string; delay?: number }) {
  return (
    <svg viewBox="0 0 34 30" className={`mm-pop ml-1.5 inline-block rotate-12 text-co ${className}`} style={{ animationDelay: `${delay}ms` }}>
      <path d={heart} className="fill-co/20" stroke="currentColor" strokeWidth={2.4} strokeLinejoin="round" />
    </svg>
  );
}

/**
 * "made with care by Arjen ♥" and a line under it. The phone menu has room for one
 * line each; the narrow computer sidebar (stack) splits both onto two lines so the
 * writing can stay big enough to read.
 */
export function ArjenNote({ stack = false, delay = 450, live = false }: { stack?: boolean; delay?: number; live?: boolean }) {
  // live: after the writing, the heart beats, the star twinkles and the lines float a little.
  const beat = live ? "mm-beat" : "";
  const star = live ? "mm-twinkle" : "";
  if (stack)
    return (
      <div className={live ? "mm-float" : ""}>
        <p className="mm-write -rotate-3 font-hand text-[26px] leading-[1.05] text-ink" style={{ animationDelay: `${delay}ms` }}>
          made with care
          <br />
          <span className="ml-5">
            by <span className="font-semibold text-co">Arjen</span>
            <span className={beat}>
              <Heart className="h-[25px] w-[28px] align-[-3px]" delay={delay + 650} />
            </span>
          </span>
        </p>
        <p className="mm-write ml-1 mt-3 rotate-1 font-hand text-[21px] leading-[1.1] text-mute" style={{ animationDelay: `${delay + 350}ms` }}>
          keep going,
          <br />
          every word counts <span className={`${star} text-[22px] text-co`}>✦</span>
        </p>
      </div>
    );
  return (
    <div className={live ? "mm-float" : ""}>
      <p
        className="mm-write -rotate-2 whitespace-nowrap font-hand text-[clamp(20px,6.6vw,27px)] leading-none text-ink"
        style={{ animationDelay: `${delay}ms` }}
      >
        made with care by{" "}
        <span className="relative font-semibold text-co">
          Arjen
          {live && (
            <svg viewBox="0 0 80 10" className="absolute -bottom-[7px] left-0 h-[8px] w-full text-co" aria-hidden="true">
              <path
                className="scribble-draw"
                style={{ animationDelay: `${delay + 700}ms` }}
                pathLength={1}
                d="M2 6c14-4 26-4 40-1s26 2 36-2"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.5}
                strokeLinecap="round"
              />
            </svg>
          )}
        </span>
        <span className={beat}>
          <Heart className="h-[0.9em] w-[1em] align-[-3px]" delay={delay + 650} />
        </span>
      </p>
      <p
        className="mm-write ml-2 mt-3 rotate-1 whitespace-nowrap font-hand text-[clamp(16px,5.2vw,21px)] leading-none text-mute"
        style={{ animationDelay: `${delay + 350}ms` }}
      >
        keep going, every word counts <span className={`${star} text-co`}>✦</span>
      </p>
    </div>
  );
}

/** A wavy pen line, drawn in once. */
export function PenLine({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 20" className={`text-co ${className}`}>
      <path
        className="scribble-draw"
        pathLength={1}
        d="M3 12C20 5 32 5 46 10s26 6 40 0 28-6 42 0 26 5 40-1 18-3 28 1"
        fill="none"
        stroke="currentColor"
        strokeWidth={3}
        strokeLinecap="round"
      />
    </svg>
  );
}

/** A paper plane at the end of a dashed loop. */
export function PaperPlane({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 150 70" className={`text-ink ${className}`} style={style}>
      <path
        d="M4 62c20 0 34-8 32-20s-16-8-12 3 24 14 48 4 30-20 44-30"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeDasharray="2 7"
      />
      <g className="tb-bob" style={{ transformOrigin: "128px 20px" }}>
        <path d="M112 26 144 6l-12 34-9-11-11-3Z" className="fill-paper" stroke="currentColor" strokeWidth={2.4} strokeLinejoin="round" />
        <path d="M144 6 123 29l-2 12" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

/** Two sparkles. */
export function Sparks({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 40 40" className={className} style={style}>
      <Spark x={14} y={14} r={9} className="fill-hl" delay={200} />
      <Spark x={30} y={30} r={5} className="fill-co" delay={800} />
    </svg>
  );
}

/**
 * The free space in the computer sidebar, between the pages and the bottom links.
 * Arjen's note always shows; the other notes join as the window gets taller.
 */
export function SidebarNotes() {
  return (
    <div
      className="pointer-events-none flex min-h-0 flex-1 flex-col justify-end gap-3 overflow-hidden px-3 pb-5 pt-6 [&>*]:shrink-0 [@media(max-height:640px)]:invisible"
      aria-hidden="true"
    >
      <div className="hidden [@media(min-height:840px)]:block">
        <p
          className="mm-note -rotate-3 whitespace-nowrap font-hand text-[23px] font-semibold leading-none text-ink"
          style={{ animationDelay: "220ms" }}
        >
          a few words a day
        </p>
        <PenLine className="mm-note mt-1 h-[12px] w-[150px] -rotate-3" />
        <p className="mm-note ml-8 mt-3 rotate-2 whitespace-nowrap font-hand text-[18px] leading-none text-mute" style={{ animationDelay: "300ms" }}>
          hello → merhaba
        </p>
      </div>
      <PaperPlane className="mm-note hidden h-[48px] w-[104px] self-end [@media(min-height:900px)]:block" style={{ animationDelay: "380ms" }} />
      <ArjenNote stack live />
    </div>
  );
}
