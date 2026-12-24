"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * Quiet hours in The Dock: no marks for new messages in these hours. Messages still come and wait;
 * the marks are back when the time is over. Kept on the device, like the learner's clock.
 */
export type Quiet = {
  /** The plan below is on. */
  on: boolean;
  /** Minutes after midnight. An end before the start is on the next day. */
  from: number;
  to: number;
  /** The days a quiet time starts on; 0 is Sunday. */
  days: number[];
  /** "Quiet now" until this moment (ms), or 0. */
  until: number;
  /** The plan rests until this moment (ms), after "End now". */
  awake: number;
};

const KEY = "mimo.quietHours";
const EVENT = "mimo:quiet-hours";
export const NO_QUIET: Quiet = { on: false, from: 22 * 60, to: 8 * 60, days: [0, 1, 2, 3, 4, 5, 6], until: 0, awake: 0 };

const minute = (x: unknown, or: number) => (typeof x === "number" && Number.isInteger(x) && x >= 0 && x < 1440 ? x : or);
const moment = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x > 0 ? x : 0);

/** What was saved, made whole again. */
export function cleanQuiet(x: unknown): Quiet {
  if (!x || typeof x !== "object") return NO_QUIET;
  const q = x as Record<string, unknown>;
  const days = Array.isArray(q.days) ? [...new Set(q.days.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : [];
  return { on: q.on === true, from: minute(q.from, NO_QUIET.from), to: minute(q.to, NO_QUIET.to), days: days.length ? days : NO_QUIET.days, until: moment(q.until), awake: moment(q.awake) };
}

/** When the quiet time that runs now ends (ms), or null when it isn't quiet. */
export function quietUntil(q: Quiet, now: Date): number | null {
  const t = now.getTime();
  let end = q.until > t ? q.until : 0;
  if (q.on && q.from !== q.to && q.awake <= t)
    // The time that began today, or yesterday evening.
    for (const back of [0, 1]) {
      const day = (n: number, minutes: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + n, 0, minutes);
      const start = day(-back, q.from);
      const stop = day(-back + (q.to > q.from ? 0 : 1), q.to).getTime();
      if (q.days.includes(start.getDay()) && start.getTime() <= t && t < stop) end = Math.max(end, stop);
    }
  return end || null;
}

/** Ends the quiet time that runs now; the plan starts again next time. */
export function endQuiet(q: Quiet, now: Date): Quiet {
  const plan = quietUntil({ ...q, until: 0 }, now);
  return { ...q, until: 0, awake: plan ?? 0 };
}

/** 8 in the morning, today or tomorrow. */
export function nextMorning(now: Date): number {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 8).getTime();
  return today > now.getTime() ? today : new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 8).getTime();
}

export const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
export const clockOf = (at: number) => new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

let raw: string | null | undefined;
let cache = NO_QUIET;
function read(): Quiet {
  try {
    const now = localStorage.getItem(KEY);
    if (now !== raw) {
      raw = now;
      cache = cleanQuiet(JSON.parse(now ?? "null"));
    }
  } catch {
    // Blocked or broken storage: what is in use stays.
  }
  return cache;
}
export function saveQuiet(q: Quiet) {
  cache = q;
  try {
    raw = JSON.stringify(q);
    localStorage.setItem(KEY, raw);
  } catch {
    raw = undefined;
  }
  window.dispatchEvent(new Event(EVENT));
}
function subscribe(fn: () => void) {
  window.addEventListener(EVENT, fn);
  window.addEventListener("storage", fn);
  return () => {
    window.removeEventListener(EVENT, fn);
    window.removeEventListener("storage", fn);
  };
}

/** The settings, and when the quiet time ends (null: not quiet). It changes by itself on the minute. */
export function useQuiet(): { quiet: Quiet; until: number | null } {
  const quiet = useSyncExternalStore(subscribe, read, () => NO_QUIET);
  const [until, setUntil] = useState<number | null>(null);
  useEffect(() => {
    const look = () => setUntil(quietUntil(quiet, new Date()));
    look();
    if (!quiet.on && !quiet.until) return;
    const t = window.setInterval(look, 5000);
    // A phone stops timers while it sleeps.
    document.addEventListener("visibilitychange", look);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", look);
    };
  }, [quiet]);
  return { quiet, until };
}
