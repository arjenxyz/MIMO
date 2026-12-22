"use client";

import { useSyncExternalStore } from "react";

/**
 * The lofi room's music. It plays on each listener's own device: nobody sends sound to anybody.
 *
 * First choice is CC0 Radio's lofi station (cc0.tymh.app): free, no key, open to every site,
 * and every listener hears the same place in the same track. Its own rules ask apps to never
 * wait on it, to fall back once to music they ship themselves, and to hide "now playing" when
 * it can't be read. So when the stream fails we switch once to four CC0 tracks from Open Lo-Fi
 * that live in /public, played on the same clock for everyone.
 */
export const LOFI_STREAM = "https://cc0.tymh.app/stream/lofi";
const LOFI_INFO = "https://cc0.tymh.app/stream/lofi/info";

/** Open Lo-Fi (github.com/btahir/open-lofi), CC0 1.0. */
export const LOFI_LOCAL = [
  { file: "/sounds/lofi/dust-on-the-morning-keys.mp3", title: "Dust on the Morning Keys", sec: 152.79 },
  { file: "/sounds/lofi/window-seat-daydream.mp3", title: "Window Seat Daydream", sec: 139.99 },
  { file: "/sounds/lofi/soft-gold-sky.mp3", title: "Soft Gold Sky", sec: 142.97 },
  { file: "/sounds/lofi/stacks-of-quiet-books.mp3", title: "Stacks of Quiet Books", sec: 179.64 },
];

export type LofiState = {
  /** You pressed Join and haven't left. */
  on: boolean;
  /** Joined, waiting for the first sound. */
  loading: boolean;
  source: "stream" | "local" | null;
  title: string | null;
  artist: string | null;
  volume: number;
  /** Something stopped the music; the line to show. */
  problem: string | null;
};

const VOL_KEY = "mimo.voice.volume";
let state: LofiState = { on: false, loading: false, source: null, title: null, artist: null, volume: 0.6, problem: null };
const subs = new Set<() => void>();
const set = (p: Partial<LofiState>) => {
  state = { ...state, ...p };
  subs.forEach((f) => f());
};

let audio: HTMLAudioElement | null = null;
let fellBack = false;
let infoTimer: number | undefined;
let infoBroken = false;
let volumeRead = false;

function readVolume() {
  if (volumeRead) return;
  volumeRead = true;
  try {
    const v = Number(localStorage.getItem(VOL_KEY));
    if (localStorage.getItem(VOL_KEY) !== null && Number.isFinite(v)) state = { ...state, volume: Math.min(1, Math.max(0, v)) };
  } catch {
    /* private mode */
  }
}

/** Where everyone is in the shipped tracks right now, from the clock. */
export function localPosition(nowSec: number) {
  const total = LOFI_LOCAL.reduce((s, t) => s + t.sec, 0);
  let at = ((nowSec % total) + total) % total;
  for (let i = 0; i < LOFI_LOCAL.length; i++) {
    if (at < LOFI_LOCAL[i].sec) return { i, offset: at };
    at -= LOFI_LOCAL[i].sec;
  }
  return { i: 0, offset: 0 };
}

function showOnLockScreen() {
  try {
    if (!("mediaSession" in navigator) || !state.title) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: state.title, artist: state.artist ?? "Open Lo-Fi", album: "MIMO · lofi-lounge" });
  } catch {
    /* not supported */
  }
}

function stopInfo() {
  window.clearTimeout(infoTimer);
  infoTimer = undefined;
}

async function readInfo() {
  stopInfo();
  if (!state.on || state.source !== "stream" || infoBroken) return;
  const ctl = new AbortController();
  const t = window.setTimeout(() => ctl.abort(), 3500);
  try {
    const r = await fetch(LOFI_INFO, { signal: ctl.signal, cache: "no-store" });
    if (!r.ok) throw new Error(String(r.status));
    const j = (await r.json()) as { currentTrack?: { title?: unknown; artist?: unknown }; remainingSec?: unknown };
    if (!state.on || state.source !== "stream") return;
    const title = typeof j.currentTrack?.title === "string" ? j.currentTrack.title.slice(0, 80) : null;
    const artist = typeof j.currentTrack?.artist === "string" ? j.currentTrack.artist.slice(0, 60) : null;
    set({ title, artist });
    showOnLockScreen();
    const left = typeof j.remainingSec === "number" && Number.isFinite(j.remainingSec) ? j.remainingSec : 60;
    infoTimer = window.setTimeout(() => void readInfo(), Math.min(300, Math.max(10, left + 2)) * 1000);
  } catch {
    // Its rules: hide "now playing" and don't ask again in a loop.
    infoBroken = true;
    set({ title: null, artist: null });
  } finally {
    window.clearTimeout(t);
  }
}

function playLocal() {
  if (!audio || !state.on) return;
  const { i, offset } = localPosition(Date.now() / 1000);
  const t = LOFI_LOCAL[i];
  audio.src = `${t.file}#t=${offset.toFixed(1)}`;
  set({ source: "local", title: t.title, artist: "Open Lo-Fi", loading: true });
  showOnLockScreen();
  void audio.play().catch(onPlayRefused);
}

function onPlayRefused(e: unknown) {
  // A phone wants a tap before sound; a broken file shows up as an "error" event instead.
  if (e instanceof DOMException && e.name === "NotAllowedError") set({ loading: false, problem: "Your browser stopped the music. Tap Join again." });
}

function onError() {
  if (!state.on) return;
  stopInfo();
  if (!fellBack) {
    fellBack = true;
    playLocal();
    return;
  }
  set({ loading: false, problem: "The music can't play right now. Try again later." });
}

function ensureAudio() {
  if (audio) return audio;
  const a = new Audio();
  a.preload = "none";
  a.addEventListener("playing", () => set({ loading: false, problem: null }));
  a.addEventListener("error", onError);
  a.addEventListener("ended", () => {
    // An endless stream never ends; if it does, it dropped.
    if (state.source === "stream") onError();
    else playLocal();
  });
  audio = a;
  return a;
}

/** Starts the music. Call it from a tap, so phones allow the sound. */
export function joinLofi() {
  readVolume();
  const a = ensureAudio();
  fellBack = false;
  a.volume = state.volume;
  a.src = LOFI_STREAM;
  set({ on: true, loading: true, source: "stream", problem: null, title: null, artist: null });
  void a.play().catch(onPlayRefused);
  void readInfo();
}

export function leaveLofi() {
  stopInfo();
  if (audio) {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }
  if (state.on || state.loading) set({ on: false, loading: false, source: null, title: null, artist: null, problem: null });
  try {
    if ("mediaSession" in navigator) navigator.mediaSession.metadata = null;
  } catch {
    /* not supported */
  }
}

export function setLofiVolume(v: number) {
  const vol = Math.min(1, Math.max(0, v));
  if (audio) audio.volume = vol;
  set({ volume: vol });
  try {
    localStorage.setItem(VOL_KEY, String(vol));
  } catch {
    /* private mode */
  }
}

export function useLofi(): LofiState {
  return useSyncExternalStore(
    (f) => {
      readVolume();
      subs.add(f);
      return () => subs.delete(f);
    },
    () => state,
    () => state,
  );
}
