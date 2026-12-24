"use client";

import { useSyncExternalStore } from "react";

/** How you talk and listen in voice rooms. Kept on this device. */
export type VoicePrefs = {
  /** Ids of the microphone and the speaker; empty is the device's own choice. */
  mic: string;
  speaker: string;
  /** Takes away fans and keyboards. */
  noise: boolean;
  /** Talk only while this key is down (KeyboardEvent.code), or null: talk any time. */
  key: string | null;
  /** The sounds for coming, going and muting. */
  sounds: boolean;
  /** 0–1 for each member, by account id. */
  volumes: Record<string, number>;
  /** Knows that the devices connect straight to each other. */
  told: boolean;
};
const KEY = "mimo.voiceRooms";
export const NO_PREFS: VoicePrefs = { mic: "", speaker: "", noise: true, key: null, sounds: true, volumes: {}, told: false };

export function cleanPrefs(x: unknown): VoicePrefs {
  if (!x || typeof x !== "object") return NO_PREFS;
  const p = x as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === "string" ? v.slice(0, 200) : "");
  const volumes = p.volumes && typeof p.volumes === "object" ? Object.entries(p.volumes).filter((v): v is [string, number] => typeof v[1] === "number" && v[1] >= 0 && v[1] < 1) : [];
  return { mic: text(p.mic), speaker: text(p.speaker), noise: p.noise !== false, key: text(p.key) || null, sounds: p.sounds !== false, volumes: Object.fromEntries(volumes.slice(-200)), told: p.told === true };
}

let now: VoicePrefs | null = null;
const subs = new Set<() => void>();
export function voicePrefs(): VoicePrefs {
  if (now) return now;
  try {
    now = cleanPrefs(JSON.parse(localStorage.getItem(KEY) ?? "null"));
  } catch {
    now = NO_PREFS;
  }
  return now;
}
export function saveVoicePrefs(p: Partial<VoicePrefs>) {
  now = cleanPrefs({ ...voicePrefs(), ...p });
  try {
    localStorage.setItem(KEY, JSON.stringify(now));
  } catch {}
  subs.forEach((f) => f());
}
export function onVoicePrefs(f: () => void) {
  subs.add(f);
  return () => void subs.delete(f);
}
export const useVoicePrefs = () => useSyncExternalStore(onVoicePrefs, voicePrefs, () => NO_PREFS);

/** "KeyV" → "V", for a button. */
export const keyName = (code: string) => code.replace(/^(Key|Digit)/, "").replace(/([a-z])([A-Z0-9])/g, "$1 $2");
