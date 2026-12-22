"use client";

import { useEffect, useSyncExternalStore } from "react";

/**
 * Music and sound effects for the live game. Where every file comes from, and its licence,
 * is in LICENSES/SOUNDS.md. Sound can be switched off; the choice is kept on this device.
 */

export type Sfx = "tick" | "time-up" | "question" | "join" | "board" | "tap" | "correct" | "wrong" | "stamp" | "type";
export type Music = "lobby" | "question" | "podium" | "case-story" | "case-think" | "case-solved";

const KEY = "mimo.live.sound";
const EVENT = "mimo:live-sound";
const MUSIC_VOLUME = 0.45;

function readOn() {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

function subscribe(cb: () => void) {
  const on = (e: StorageEvent) => {
    if (e.key === KEY) cb();
  };
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", on);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", on);
  };
}

/** Whether sound is on for this device. */
export function useSoundOn() {
  return useSyncExternalStore(subscribe, readOn, () => true);
}

export function setSoundOn(on: boolean) {
  try {
    if (on) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, "off");
  } catch {
    // Kept for this page only.
  }
  window.dispatchEvent(new Event(EVENT));
}

const cache = new Map<Sfx, HTMLAudioElement>();

/** Plays a short sound once, if sound is on. Never throws. */
export function playSfx(name: Sfx, volume = 0.8) {
  if (typeof window === "undefined" || !readOn()) return;
  try {
    let base = cache.get(name);
    if (!base) {
      base = new Audio(`/sounds/${name}.mp3`);
      base.preload = "auto";
      cache.set(name, base);
    }
    // A copy, so the same sound can play again before the last one ends.
    const a = base.cloneNode(true) as HTMLAudioElement;
    a.volume = volume;
    void a.play().catch(() => {});
  } catch {
    // No sound on this browser.
  }
}

/** Loads the short sounds early, so the first one is not late. */
export function preloadSfx(names: Sfx[]) {
  if (typeof window === "undefined") return;
  for (const n of names) {
    if (cache.has(n)) continue;
    const a = new Audio(`/sounds/${n}.mp3`);
    a.preload = "auto";
    cache.set(n, a);
  }
}

let player: HTMLAudioElement | null = null;
let playing: Music | null = null;
let wanted: Music | null = null;
const fades = new WeakMap<HTMLAudioElement, ReturnType<typeof setInterval>>();
let waitingForTap = false;

function fadeTo(a: HTMLAudioElement, to: number, ms: number, done?: () => void) {
  const running = fades.get(a);
  if (running) clearInterval(running);
  const from = a.volume;
  const steps = Math.max(1, Math.round(ms / 50));
  let i = 0;
  const t = setInterval(() => {
    i++;
    a.volume = Math.min(1, Math.max(0, from + ((to - from) * i) / steps));
    if (i >= steps) {
      clearInterval(t);
      fades.delete(a);
      done?.();
    }
  }, 50);
  fades.set(a, t);
}

/** Browsers start sound only after a tap or a key, so the music waits for the first one. */
function retryOnTap() {
  if (waitingForTap) return;
  waitingForTap = true;
  const go = () => {
    waitingForTap = false;
    window.removeEventListener("pointerdown", go);
    window.removeEventListener("keydown", go);
    if (wanted && readOn()) {
      playing = null;
      player = null;
      startMusic(wanted);
    }
  };
  window.addEventListener("pointerdown", go);
  window.addEventListener("keydown", go);
}

function startMusic(name: Music) {
  if (playing === name && player) return;
  const old = player;
  if (old) fadeTo(old, 0, 400, () => old.pause());
  const a = new Audio(`/sounds/music-${name}.mp3`);
  a.loop = name !== "podium" && name !== "case-solved";
  a.volume = 0;
  player = a;
  playing = name;
  a.play()
    .then(() => {
      if (player === a) fadeTo(a, MUSIC_VOLUME, 900);
    })
    .catch(() => {
      if (player !== a) return;
      playing = null;
      retryOnTap();
    });
}

function stopMusic() {
  const a = player;
  playing = null;
  player = null;
  if (a) fadeTo(a, 0, 500, () => a.pause());
}

/** Plays one piece of music while it is asked for, and fades it out when it is not. */
export function useMusic(name: Music | null) {
  const on = useSoundOn();
  useEffect(() => {
    wanted = name;
    if (!name || !on) stopMusic();
    else startMusic(name);
  }, [name, on]);
  useEffect(
    () => () => {
      wanted = null;
      stopMusic();
    },
    [],
  );
}
