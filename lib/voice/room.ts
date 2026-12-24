"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Here, type Person } from "@/lib/here";

/**
 * Who is listening in lofi-lounge, kept for the whole app so it doesn't drop
 * when you move to another page while the music plays.
 * Members see names and pictures; visitors only see that somebody listens.
 */
export type Listener = Person;

const lounge = new Here("mimo-lofi");
const NOBODY: Listener[] = [];

/** Everyone in the room right now. */
export function useVoiceListeners(): Listener[] {
  useEffect(() => lounge.watch(), []);
  return useSyncExternalStore(lounge.subscribe, lounge.people, () => NOBODY);
}

/** Puts you in the list while the music plays on this device. Call once, near the top of the app. */
export function useVoiceIdentity(me: Listener | null, on: boolean) {
  const sig = me && on ? JSON.stringify(me) : "";
  useEffect(() => lounge.announce(sig ? (JSON.parse(sig) as Listener) : null), [sig]);
}
