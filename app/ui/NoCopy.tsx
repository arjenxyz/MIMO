"use client";

import { useEffect } from "react";

/** Places where people type: these keep selection, paste and the browser's own menu. */
const TYPING = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]';

/**
 * No long-press or right-click menu, no text selection and no saving pictures by dragging
 * anywhere in MIMO, except in boxes where people type. (Styles are in globals.css.)
 */
export function NoCopy() {
  useEffect(() => {
    const typing = (t: EventTarget | null) => t instanceof Element && Boolean(t.closest(TYPING));
    const menu = (e: MouseEvent) => {
      if (!typing(e.target)) e.preventDefault();
    };
    const drag = (e: DragEvent) => {
      if (e.target instanceof HTMLImageElement || (e.target instanceof Element && e.target.closest("svg"))) e.preventDefault();
    };
    document.addEventListener("contextmenu", menu);
    document.addEventListener("dragstart", drag);
    return () => {
      document.removeEventListener("contextmenu", menu);
      document.removeEventListener("dragstart", drag);
    };
  }, []);
  return null;
}
