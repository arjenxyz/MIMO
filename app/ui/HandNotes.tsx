/**
 * The small handwritten note about MIMO and its maker, shared by the phone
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
