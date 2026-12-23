"use client";

import { forwardRef, useCallback, useEffect, useRef, useState } from "react";

const HOLD_MS = 5000;

/**
 * Confirm something that can't be undone by holding for five seconds. On a phone or tablet it
 * looks like a fingerprint pad (only a picture: nothing is read); with a mouse it is a pad to
 * press and hold. Space or Enter held down does the same. Letting go early starts it over.
 */
export const HoldToConfirm = forwardRef<HTMLButtonElement, { onDone: () => void; disabled?: boolean; what: string }>(function HoldToConfirm(
  { onDone, disabled = false, what },
  ref,
) {
  const [touch, setTouch] = useState(false);
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const [early, setEarly] = useState(false);
  const started = useRef<number | null>(null);
  const frame = useRef(0);
  const finished = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse)");
    const set = () => setTouch(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);

  const stop = useCallback((letGo: boolean) => {
    cancelAnimationFrame(frame.current);
    if (started.current !== null && !finished.current && letGo) setEarly(true);
    started.current = null;
    setHolding(false);
    if (!finished.current) setProgress(0);
  }, []);

  const start = useCallback(() => {
    if (disabled || finished.current || started.current !== null) return;
    setEarly(false);
    setHolding(true);
    started.current = performance.now();
    const tick = (now: number) => {
      if (started.current === null) return;
      const p = Math.min(1, (now - started.current) / HOLD_MS);
      setProgress(p);
      if (p >= 1) {
        finished.current = true;
        started.current = null;
        setHolding(false);
        navigator.vibrate?.(40);
        onDone();
        return;
      }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, [disabled, onDone]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  useEffect(() => {
    if (disabled) stop(false);
  }, [disabled, stop]);

  const left = Math.ceil((1 - progress) * (HOLD_MS / 1000));
  const r = 46;
  const c = 2 * Math.PI * r;
  const message = disabled
    ? `Write your ${what} first.`
    : progress >= 1
      ? "Confirmed!"
      : holding
        ? `Keep holding… ${left}`
        : early
          ? "You let go too soon. Hold for 5 seconds."
          : touch
            ? "Hold your finger here for 5 seconds"
            : "Press and hold here for 5 seconds";

  return (
    <div className="flex flex-col items-center">
      <button
        ref={ref}
        type="button"
        disabled={disabled}
        aria-label={`Hold for 5 seconds to confirm your ${what}`}
        aria-describedby="hold-help"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          start();
        }}
        onPointerUp={() => stop(true)}
        onPointerCancel={() => stop(true)}
        onLostPointerCapture={() => stop(true)}
        onKeyDown={(e) => {
          if ((e.key === " " || e.key === "Enter") && !e.repeat) {
            e.preventDefault();
            start();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === " " || e.key === "Enter") stop(true);
        }}
        onBlur={() => stop(false)}
        onContextMenu={(e) => e.preventDefault()}
        style={{ WebkitTouchCallout: "none", WebkitUserSelect: "none", touchAction: "none" }}
        className={`group relative grid h-[124px] w-[124px] select-none place-items-center rounded-full outline-none transition-transform duration-200 focus-visible:ring-4 focus-visible:ring-co/30 disabled:cursor-not-allowed ${
          holding ? "scale-[0.97]" : "hover:scale-[1.02]"
        }`}
      >
        <svg viewBox="0 0 108 108" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="54" cy="54" r={r} fill="none" className={disabled ? "stroke-line" : "stroke-ink/15"} strokeWidth="6" />
          <circle
            cx="54"
            cy="54"
            r={r}
            fill="none"
            className={progress >= 1 ? "stroke-ok" : "stroke-co"}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - progress)}
          />
        </svg>
        <span
          className={`grid h-[92px] w-[92px] place-items-center rounded-full border-2 transition-colors ${
            disabled
              ? "border-line bg-soft text-line"
              : progress >= 1
                ? "border-transparent bg-ok/25 text-ok"
                : holding
                  ? "border-transparent bg-hl text-ink"
                  : "border-transparent bg-paper text-ink"
          }`}
          aria-hidden="true"
        >
          {touch ? <Fingerprint fill={progress} /> : <PressMark />}
        </span>
      </button>
      <p
        id="hold-help"
        className={`mt-3 min-h-[24px] text-center text-[15px] font-semibold ${early && !holding ? "text-bad" : progress >= 1 ? "text-ok" : disabled ? "text-mute" : "text-ink"}`}
        aria-live="polite"
      >
        {message}
      </p>
    </div>
  );
});

/** A drawn fingerprint whose ridges darken from the bottom as the hold goes on. */
function Fingerprint({ fill }: { fill: number }) {
  const ridges = [
    "M30 62c0-14 10-25 24-25s24 11 24 25",
    "M24 58c2-19 15-31 30-31s28 12 30 31",
    "M36 66c0-11 8-19 18-19s18 8 18 19c0 6-1 11-3 15",
    "M42 70c0-8 5-13 12-13s12 5 12 13c0 7-2 13-5 18",
    "M48 74c0-4 2-7 6-7s6 3 6 7c0 8-2 15-6 20",
    "M54 72v8c0 6-2 11-5 16",
    "M36 74c1 8 4 15 9 21",
    "M28 68c0 10 4 20 10 28",
    "M80 66c0 9-2 18-6 26",
  ];
  return (
    <svg viewBox="16 20 76 80" className="h-[64px] w-[64px]">
      <defs>
        <linearGradient id="fp-fill" x1="0" y1="1" x2="0" y2="0">
          <stop offset={fill} stopColor="rgb(var(--co))" />
          <stop offset={fill} stopColor="currentColor" />
        </linearGradient>
      </defs>
      {ridges.map((d) => (
        <path key={d} d={d} fill="none" stroke="url(#fp-fill)" strokeWidth="3" strokeLinecap="round" />
      ))}
    </svg>
  );
}

/** A mouse pointer pressing down, for screens with a mouse. */
function PressMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-[46px] w-[46px]">
      <path d="M16 8l20 20-9 1 5 11-5 2-5-11-6 6Z" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M8 18a14 14 0 0 1 6-10M6 26a22 22 0 0 1 2-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" opacity="0.5" />
    </svg>
  );
}
