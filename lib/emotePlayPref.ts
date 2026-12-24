"use client";

import { useSyncExternalStore } from "react";

/** Emoji that run on the screen: on for everyone, until somebody turns it off on this device. */
const KEY = "mimo.emojiPlay";
const EVENT = "mimo:emoji-play";

export function playIsOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}
export function setPlay(on: boolean) {
  try {
    if (on) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, "off");
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}
const calm = "(prefers-reduced-motion: reduce)";
/** A device that asks for less motion never gets the show. */
export const playIsPossible = () => !window.matchMedia(calm).matches;

function listen(run: () => void) {
  const m = window.matchMedia(calm);
  window.addEventListener(EVENT, run);
  window.addEventListener("storage", run);
  m.addEventListener("change", run);
  return () => {
    window.removeEventListener(EVENT, run);
    window.removeEventListener("storage", run);
    m.removeEventListener("change", run);
  };
}
export const usePlay = () => ({
  on: useSyncExternalStore(listen, playIsOn, () => true),
  possible: useSyncExternalStore(listen, playIsPossible, () => true),
});
