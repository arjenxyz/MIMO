"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import { dockPicture, type DockPicture } from "./dockPictures";

/** The banners members chose for their card. Read once for the whole page; who chose none has the hill. */
let banners: Record<string, DockPicture> = {};
let read = 0;
const subs = new Set<() => void>();
const put = (next: typeof banners) => {
  banners = next;
  subs.forEach((f) => f());
};

async function load() {
  // Not on every card: a minute is new enough.
  if (Date.now() - read < 60_000) return;
  read = Date.now();
  const { data, error } = await createClient().from("dock_banners").select("user_id,picture");
  if (error || !data) read = 0;
  else put(Object.fromEntries((data as { user_id: string; picture: string }[]).map((b) => [b.user_id, dockPicture(b.picture).id])));
}

/** The choice that waits to be sent, and what the server has. */
let waiting: { me: string; id: DockPicture; timer: number; tell: (bad: string | null) => void } | null = null;
let kept: DockPicture | null = null;

async function send() {
  const w = waiting;
  if (!w) return;
  waiting = null;
  window.clearTimeout(w.timer);
  const before = kept ?? "hill";
  kept = null;
  if (before === w.id) return w.tell(null);
  const failed = await createClient()
    .rpc("dock_banner_save", { p_picture: w.id })
    .then(({ error }) => Boolean(error), () => true);
  if (failed) {
    if (waiting) kept = before;
    else if (banners[w.me] === w.id) put({ ...banners, [w.me]: before });
  }
  w.tell(failed ? "That didn’t work. Check your connection and try again." : null);
}
// Leaving the page sends it at once.
if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && void send());

/**
 * The banner shows at once and is sent a moment later, so trying ten pictures sends only the last one.
 * When the server says no, the old one comes back. Null when it worked.
 */
export function saveBanner(me: string, id: DockPicture): Promise<string | null> {
  if (waiting) {
    window.clearTimeout(waiting.timer);
    waiting.tell(null);
  } else kept = banners[me] ?? "hill";
  put({ ...banners, [me]: id });
  return new Promise((tell) => {
    waiting = { me, id, tell, timer: window.setTimeout(() => void send(), 900) };
  });
}

const listen = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
const none = {};
export function useBanners(): Record<string, DockPicture> {
  useEffect(() => void load().catch(() => (read = 0)), []);
  return useSyncExternalStore(listen, () => banners, () => none);
}
