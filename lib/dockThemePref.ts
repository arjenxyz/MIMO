"use client";

import { dockPicture, type DockPicture } from "./dockPictures";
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

/** The picture over the channels. The developer chooses it for everyone; the device keeps the last one, so it is there at once. */
const PICTURE_KEY = "mimo.dockPicture";
const readPicture = (): DockPicture => {
  try {
    return dockPicture(localStorage.getItem(PICTURE_KEY)).id;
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
export const useDockPicture = () => useSyncExternalStore(listen, readPicture, () => "hill" as DockPicture);
