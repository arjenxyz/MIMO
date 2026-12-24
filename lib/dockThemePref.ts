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
