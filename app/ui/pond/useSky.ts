"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { skyAt, type Sky } from "@/lib/meadow";

// Before the first paint, so a window opened at night never flashes a blue sky.
const useEarly = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** The sky of this hour; it changes while the page stays open. Null until the page runs in the browser. */
export function useSky(): Sky | null {
  const [sky, setSky] = useState<Sky | null>(null);
  useEarly(() => {
    const look = () => setSky(skyAt(new Date().getHours()));
    look();
    const t = setInterval(look, 60_000);
    return () => clearInterval(t);
  }, []);
  return sky;
}

/** Tells the style sheet that it is daytime: fish and dragonflies only show then, also in the menus. */
export function Daylight() {
  const sky = useSky();
  const awake = sky !== null && !isDark(sky);
  useEffect(() => {
    const root = document.documentElement;
    if (awake) root.dataset.awake = "";
    else delete root.dataset.awake;
  }, [awake]);
  return null;
}

/** Evening and night: the animals sleep, and the words are stars instead of balloons. */
export function isDark(sky: Sky) {
  return sky === "evening" || sky === "night";
}
