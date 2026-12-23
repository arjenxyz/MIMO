"use client";

import { useEffect } from "react";

/** Gives a phone's own bar at the top the colour of ours, while ours shows. */
export function BarColour({ on = true, colour = "#16329c" }: { on?: boolean; colour?: string }) {
  useEffect(() => {
    const bar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!on || !bar || !window.matchMedia("(max-width: 767px)").matches) return;
    const before = bar.content;
    bar.content = colour;
    return () => {
      bar.content = before;
    };
  }, [on, colour]);
  return null;
}
