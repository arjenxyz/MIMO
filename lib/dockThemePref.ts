"use client";

import { useSyncExternalStore } from "react";
import { DOCK_THEME_KEY, dockTheme, type DockThemeId } from "./dockThemes";

const EVENT = "mimo:dock-theme";
let here: string | null = null;

function read(): DockThemeId {
  try {
    return dockTheme(localStorage.getItem(DOCK_THEME_KEY)).id;
  } catch {
    return dockTheme(here).id;
  }
}
export function setDockTheme(id: DockThemeId) {
  here = id;
  try {
    if (id === "pond") localStorage.removeItem(DOCK_THEME_KEY);
    else localStorage.setItem(DOCK_THEME_KEY, id);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}
function listen(run: () => void) {
  window.addEventListener(EVENT, run);
  window.addEventListener("storage", run);
  return () => {
    window.removeEventListener(EVENT, run);
    window.removeEventListener("storage", run);
  };
}
export const useDockTheme = () => dockTheme(useSyncExternalStore(listen, read, () => "pond" as const));

/** The picture over the channels: the hill, or the pier. */
export type DockPicture = "hill" | "dock";
const PICTURE_KEY = "mimo.dockPicture";
const readPicture = (): DockPicture => {
  try {
    return localStorage.getItem(PICTURE_KEY) === "dock" ? "dock" : "hill";
  } catch {
    return "hill";
  }
};
export function setDockPicture(p: DockPicture) {
  try {
    localStorage.setItem(PICTURE_KEY, p);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}
export const useDockPicture = () => useSyncExternalStore(listen, readPicture, () => "hill" as const);
