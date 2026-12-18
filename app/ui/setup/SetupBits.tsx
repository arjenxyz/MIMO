import type { LevelId } from "@/app/drill/source";

/** The same colours the drawn level boxes use on the Packs picture. */
export const LEVEL_TINT: Record<LevelId, string> = {
  a1: "bg-ok/30",
  a2: "bg-hl",
  b1: "bg-co/30",
  b2: "bg-bad/25",
};

/** A short handwritten line for each level card. */
export const LEVEL_NOTE: Record<LevelId, string> = {
  a1: "just starting out",
  a2: "the basics are there",
  b1: "I can get by",
  b2: "fairly confident",
};

const STEPS = ["level", "pack", "your words", "go!"];

/** Four drawn dots joined by a pen line, so setup always shows how far along it is. */
export function SetupSteps({ at }: { at: number }) {
  return (
    <nav aria-label={`Setup, step ${at + 1} of ${STEPS.length}`} className="mb-4">
      <ol className="relative grid grid-cols-4">
        <svg
          aria-hidden="true"
          viewBox="0 0 300 10"
          preserveAspectRatio="none"
          className="pointer-events-none absolute left-[12.5%] top-[11px] h-[10px] w-[75%] overflow-visible text-line"
        >
          <path
            d="M2 5c24-4 48 4 74 0s50-4 74 0 50 4 74 0 48-4 74 0"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeDasharray="5 6"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          <path
            className="scribble-draw text-co"
            pathLength={1}
            style={{ animationDelay: "150ms", clipPath: `inset(0 ${100 - (at / (STEPS.length - 1)) * 100}% 0 0)` }}
            d="M2 5c24-4 48 4 74 0s50-4 74 0 50 4 74 0 48-4 74 0"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {STEPS.map((s, i) => {
          const done = i < at;
          const now = i === at;
          return (
            <li key={s} className="relative flex flex-col items-center" aria-current={now ? "step" : undefined}>
              <span
                className={`grid h-8 w-8 place-items-center rounded-full border-2 text-[14px] font-bold transition-colors ${
                  done ? "border-co bg-co text-white" : now ? "mm-pop border-ink bg-hl text-ink" : "border-line bg-paper text-mute"
                } ${i % 2 ? "rotate-3" : "-rotate-3"}`}
              >
                {done ? "✓" : i + 1}
              </span>
              <span className={`mt-1 font-hand text-[17px] leading-none ${now ? "text-ink" : "text-mute"}`}>{s}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** The top of a setup step: a handwritten kicker, a big title, a line under it and an optional picture. */
export function StepHead({
  kicker,
  title,
  children,
  art,
}: {
  kicker: string;
  title: React.ReactNode;
  children?: React.ReactNode;
  art?: React.ReactNode;
}) {
  return (
    <header className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-3">
      <div className="min-w-0">
        <p className="mm-write -rotate-1 font-hand text-[21px] leading-none text-co">{kicker}</p>
        <h1 className="rise headword mt-2 text-[31px] leading-[1.08] sm:text-[38px]" style={{ animationDelay: "60ms" }}>
          {title}
        </h1>
      </div>
      {art && (
        <div className="rise w-[104px] sm:w-[160px]" style={{ animationDelay: "90ms" }}>
          {art}
        </div>
      )}
      {children && (
        <div className="rise col-span-2 mt-2.5 text-[15px] leading-relaxed text-mute sm:text-[16px]" style={{ animationDelay: "120ms" }}>
          {children}
        </div>
      )}
    </header>
  );
}

/** A small drawn arrow that points down and a little to the right. */
export function HandArrow({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 34" className={`overflow-visible ${className}`} aria-hidden="true">
      <path
        className="scribble-draw"
        pathLength={1}
        style={{ animationDelay: "500ms" }}
        d="M4 4c10 2 20 9 24 22m-7-5 7 6 5-8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A circle and a tick drawn with a pen, for the end of the word check. */
export function DrawnTick({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={`overflow-visible ${className}`} aria-hidden="true">
      <circle cx="32" cy="32" r="27" className="fill-hl" />
      <path
        className="scribble-draw text-ink"
        pathLength={1}
        d="M31 5.5c15-.5 27 11 27 26.5S46 59 31.5 58.5 5 47 5.5 31 17 5.8 34 6.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        className="scribble-draw text-ink"
        pathLength={1}
        style={{ animationDelay: "450ms" }}
        d="M19 33l9 9 17-19"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
