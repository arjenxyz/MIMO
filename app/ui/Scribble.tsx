/**
 * Hand-drawn marks for a word or a heading: a wavy pen line under it, or a marker stroke behind it.
 * They draw themselves in once (unless motion is reduced) and never cover the letters.
 */

type Props = { children: React.ReactNode; className?: string; delay?: number };

/** A wavy pen line under the words. */
export function Squiggle({ children, className = "", delay = 250 }: Props) {
  return (
    <span className={`relative inline-block whitespace-nowrap ${className}`}>
      {children}
      <svg
        aria-hidden="true"
        viewBox="0 0 120 12"
        preserveAspectRatio="none"
        className="pointer-events-none absolute -bottom-[0.28em] left-[-2%] h-[0.38em] w-[104%] overflow-visible text-co"
      >
        <path
          className="scribble-draw"
          style={{ animationDelay: `${delay}ms` }}
          pathLength={1}
          d="M2 7.5C9 2.5 15 2.5 21 6.5S33 10.5 40 6s13-4.5 19.5 0 13 4.5 19.5 0 13-4.5 19.5-.5 12 3.5 19.5-1"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </span>
  );
}

/** A highlighter stroke behind the words, a little uneven like a real pen. */
export function Marker({ children, className = "", delay = 250 }: Props) {
  return (
    <span className={`relative isolate inline-block whitespace-nowrap ${className}`}>
      <svg
        aria-hidden="true"
        viewBox="0 0 100 20"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-[-4%] bottom-[0.02em] -z-10 h-[0.62em] w-[108%] overflow-visible"
      >
        <path
          className="scribble-swipe fill-hl opacity-80 dark:opacity-30"
          style={{ animationDelay: `${delay}ms` }}
          d="M3 6.5C22 3.5 51 2.6 97 4.2c1.4.1 2 1.3 1.6 2.7l-1.3 7.8c-.2 1.4-1.4 2.3-2.9 2.3C66 15.6 33 16.4 4.6 18.2 2.9 18.3 1.6 17 1.6 15.4l-.1-7c0-.9.6-1.7 1.5-1.9Z"
        />
      </svg>
      {children}
    </span>
  );
}
