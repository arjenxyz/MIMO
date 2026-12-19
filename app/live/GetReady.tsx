"use client";

import { LIVE_COUNTDOWN, compactTitle } from "@/lib/live/client";

/** The few seconds before the first question: the same count on the board and on every phone. */
export function GetReady({
  left,
  total,
  seconds,
  title,
  big = false,
}: {
  left: number;
  total: number;
  seconds: number;
  title?: string;
  big?: boolean;
}) {
  const n = Math.ceil(left);
  const label = n > 3 ? "Ready?" : String(Math.max(1, n));
  const frac = Math.min(1, Math.max(0, left / LIVE_COUNTDOWN));
  const size = big ? "h-[min(46vh,340px)] w-[min(46vh,340px)]" : "h-[220px] w-[220px]";
  return (
    <div className="flex flex-1 flex-col items-center justify-center py-6 text-center" role="status" aria-live="assertive">
      <p className={`mm-write -rotate-2 font-hand text-co ${big ? "text-[44px] sm:text-[56px]" : "text-[34px]"}`}>get ready!</p>
      <div className={`relative mt-4 grid place-items-center ${size}`}>
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r="44" pathLength={1} className="fill-hl stroke-ink" strokeWidth="2.5" />
          <circle
            cx="50"
            cy="50"
            r="44"
            pathLength={1}
            fill="none"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray="1"
            strokeDashoffset={1 - frac}
            className="stroke-co transition-[stroke-dashoffset] duration-300 ease-linear"
          />
        </svg>
        <span
          key={label}
          className={`pop-in relative font-serif font-bold leading-none tabular-nums ${
            label === "Ready?" ? (big ? "text-[clamp(44px,8vh,72px)]" : "text-[44px]") : big ? "text-[clamp(110px,24vh,200px)]" : "text-[120px]"
          }`}
        >
          {label}
        </span>
      </div>
      {title && <p className="mt-6 max-w-[90vw] truncate text-[26px] font-bold sm:text-[32px]">{compactTitle(title)}</p>}
      <p className={`${title ? "mt-1" : "mt-6"} text-mute ${big ? "text-[20px]" : "text-[17px]"}`}>
        {total} {total === 1 ? "question" : "questions"} · {seconds} seconds each
      </p>
      {!big && <p className="mt-1 text-[17px] font-semibold">The answers come on this phone.</p>}
    </div>
  );
}
