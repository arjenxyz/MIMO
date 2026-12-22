"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

/**
 * Who is listening in lofi-lounge, kept for the whole app so it doesn't drop
 * when you move to another page while the music plays.
 * Each listener says a name and a picture, nothing else.
 */
export type Listener = { k: string; n: string; a: string | null; v: boolean; d: boolean };

let channel: RealtimeChannel | null = null;
let ready = false;
let list: Listener[] = [];
let mine: Listener | null = null;
let joined = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

function read(state: Record<string, unknown[]>): Listener[] {
  const seen = new Map<string, Listener>();
  for (const metas of Object.values(state)) {
    for (const raw of metas ?? []) {
      const m = raw as Partial<Listener>;
      if (typeof m.n !== "string" || typeof m.k !== "string") continue;
      seen.set(m.k, { k: m.k.slice(0, 64), n: m.n.slice(0, 40), a: typeof m.a === "string" && /^https:\/\//.test(m.a) ? m.a : null, v: m.v === true, d: m.d === true });
    }
  }
  return [...seen.values()];
}

function sync() {
  if (!channel || !ready) return;
  if (joined && mine) void channel.track({ ...mine });
  else void channel.untrack();
}

function ensure() {
  if (channel || typeof window === "undefined") return;
  let sb: ReturnType<typeof createClient>;
  try {
    sb = createClient();
  } catch {
    return;
  }
  const c = sb.channel("mimo-voice-lofi", { config: { presence: { key: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}` } } });
  channel = c;
  c.on("presence", { event: "sync" }, () => {
    list = read(c.presenceState() as Record<string, unknown[]>);
    emit();
  }).subscribe((s) => {
    ready = s === "SUBSCRIBED";
    if (ready) sync();
  });
}

/** Everyone in the room right now. */
export function useVoiceListeners(): Listener[] {
  useEffect(() => ensure(), []);
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => list,
    () => list,
  );
}

/** Puts you in the list while the music plays on this device. Call once, near the top of the app. */
export function useVoiceIdentity(me: Listener | null, on: boolean) {
  const sig = me && on ? JSON.stringify(me) : "";
  useEffect(() => {
    mine = sig ? (JSON.parse(sig) as Listener) : null;
    joined = Boolean(sig);
    if (joined) ensure();
    sync();
  }, [sig]);
}
