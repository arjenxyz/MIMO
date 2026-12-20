"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Channels this person muted: no unread marks and no notifications from them.
 * Kept on the device for everyone, and in the database for signed-in members,
 * so the server can skip their notifications and another device knows too.
 */
const KEY = "mimo.mutedChannels";
const EVENT = "mimo:muted-channels";
const EMPTY: string[] = [];

let cache: string[] | null = null;

function read(): string[] {
  if (cache) return cache;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 50) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(list: string[]) {
  cache = [...new Set(list)].slice(0, 50);
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(fn: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      fn();
    }
  };
  window.addEventListener(EVENT, fn);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, fn);
    window.removeEventListener("storage", onStorage);
  };
}

/** The muted channel ids, on this device. */
export function useMutedList(): string[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** Muted channels plus a toggle. Pass the signed-in user's id to keep it in step with the server. */
export function useMutedChannels(user: string | null) {
  const list = useMutedList();

  // On sign-in, the server's list wins: it is the one that stops notifications.
  useEffect(() => {
    if (!user) return;
    let stop = false;
    void (async () => {
      try {
        const { data, error } = await createClient().from("chat_channel_mutes").select("channel");
        if (stop || error || !Array.isArray(data)) return;
        const server = (data as { channel: string }[]).map((r) => r.channel);
        // Channels muted on this device before signing in go up too.
        const local = read().filter((c) => !server.includes(c));
        if (local.length) await createClient().from("chat_channel_mutes").insert(local.map((channel) => ({ channel })));
        if (!stop) write([...server, ...local]);
      } catch {}
    })();
    return () => {
      stop = true;
    };
  }, [user]);

  const toggle = useCallback(
    async (channel: string) => {
      const on = !read().includes(channel);
      write(on ? [...read(), channel] : read().filter((c) => c !== channel));
      if (!user) return;
      try {
        const sb = createClient();
        const { error } = on ? await sb.from("chat_channel_mutes").insert({ channel }) : await sb.from("chat_channel_mutes").delete().eq("channel", channel);
        // Put it back if the server said no, so the screen tells the truth.
        if (error && !error.message.includes("duplicate")) write(on ? read().filter((c) => c !== channel) : [...read(), channel]);
      } catch {}
    },
    [user],
  );

  return { muted: list, isMuted: (c: string) => list.includes(c), toggle };
}
