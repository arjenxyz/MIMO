"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "../ui/Icon";
import { anyModalOpen } from "../ui/Modal";

/** After a right answer the next word comes by itself after this long. */
export const AUTO_NEXT_MS = 3000;

/**
 * The button under an answer. After a right answer it fills up for three seconds and then moves on
 * by itself; a press moves on at once. The count stops while the page is in the background or while
 * a report form or a window is open, and goes on from where it was.
 */
export function NextButton({ auto, onNext, submit = false }: { auto: boolean; onNext: () => void; submit?: boolean }) {
  const [left, setLeft] = useState(AUTO_NEXT_MS);
  const done = useRef(false);
  const go = useRef(onNext);
  go.current = onNext;

  useEffect(() => {
    if (!auto) return;
    let remaining = AUTO_NEXT_MS;
    let last = performance.now();
    let raf = 0;
    const held = () => document.hidden || anyModalOpen() || !!document.querySelector("[data-pause-auto]");
    const step = (t: number) => {
      if (!held()) remaining -= t - last;
      last = t;
      setLeft(Math.max(0, remaining));
      if (remaining <= 0) {
        if (!done.current) {
          done.current = true;
          go.current();
        }
        return;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    const back = () => {
      last = performance.now();
    };
    document.addEventListener("visibilitychange", back);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", back);
    };
  }, [auto]);

  const press = () => {
    if (done.current) return;
    done.current = true;
    go.current();
  };
  const frac = auto ? 1 - left / AUTO_NEXT_MS : 0;
  const secs = Math.ceil(left / 1000);

  return (
    <button
      type={submit ? "submit" : "button"}
      autoFocus
      onClick={(e) => {
        e.preventDefault();
        press();
      }}
      className="tap press group relative flex min-h-[58px] w-full items-center justify-center overflow-hidden rounded-[18px] border-2 border-transparent bg-co px-5 text-[17px] font-semibold text-white shadow-[0_16px_36px_-22px_rgb(13_36_130/0.5)] transition-transform active:translate-x-[1px] active:translate-y-[1px] active:shadow-none dark:text-paper"
    >
      {auto && <span className="absolute inset-y-0 left-0 bg-white/20" style={{ width: `${frac * 100}%` }} aria-hidden="true" />}
      <span className="relative flex items-center gap-2">
        Continue <Icon name="arrow" size={18} />
      </span>
      {auto && (
        <span className="absolute right-3 grid h-8 w-8 place-items-center" aria-hidden="true">
          <svg viewBox="0 0 32 32" className="absolute inset-0 h-full w-full -rotate-90">
            <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2.5" />
            <circle
              cx="16"
              cy="16"
              r="13"
              pathLength={1}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="1"
              strokeDashoffset={frac}
            />
          </svg>
          <span className="relative text-[13px] font-semibold tabular-nums">{secs}</span>
        </span>
      )}
      {auto && <span className="sr-only">The next word comes in {secs} seconds.</span>}
    </button>
  );
}
