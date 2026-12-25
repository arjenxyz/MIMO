"use client";

import { useEffect, useState } from "react";

/** Counts from 0 to the value once; shows the value at once for reduced motion. */
export function CountUp({ value, ms = 700 }: { value: number; ms?: number }) {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || value <= 0) {
      setShown(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    // The first frame can carry a time from just before `start`.
    const tick = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - start) / ms));
      setShown(Math.round(value * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return <>{shown}</>;
}
