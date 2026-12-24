"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import { dockPicture, type DockPicture } from "./dockPictures";
import { readItems, type ItemKind, type Look, type MarketItem } from "./market";

/** How the members look: the free banner of their card (who chose none has the hill) and what they wear from the Market. Read once for the whole page. */
let looks: Record<string, Look> = {};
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
  const { data, error } = await createClient().rpc("dock_looks_all");
  const all = data as { pictures?: Record<string, string>; looks?: Record<string, Partial<Record<ItemKind, string>>>; items?: unknown } | null;
  if (error || !all) return void (read = 0);
  const items = new Map(readItems(all.items).map((x) => [x.id, x]));
  looks = Object.fromEntries(
    Object.entries(all.looks ?? {}).map(([id, l]) => [id, Object.fromEntries(Object.entries(l).flatMap(([kind, x]) => (items.has(x) ? [[kind, items.get(x)]] : []))) as Look]),
  );
  put(Object.fromEntries(Object.entries(all.pictures ?? {}).map(([id, x]) => [id, dockPicture(x).id])));
}

/** Shows a change of your own look at once. */
export function setLook(me: string, kind: ItemKind, item: MarketItem | null) {
  looks = { ...looks, [me]: { ...looks[me], [kind]: item ?? undefined } };
  put({ ...banners });
}

/** The choice that waits to be sent, and what the server has. */
let waiting: { me: string; id: DockPicture; timer: number; tell: (bad: string | null) => void } | null = null;
let kept: { picture: DockPicture; look: Look | undefined } | null = null;

async function send() {
  const w = waiting;
  if (!w) return;
  waiting = null;
  window.clearTimeout(w.timer);
  const before = kept;
  kept = null;
  if (!before || (before.picture === w.id && !before.look?.banner)) return w.tell(null);
  const failed = await createClient()
    .rpc("dock_banner_save", { p_picture: w.id })
    .then(({ error }) => Boolean(error), () => true);
  if (failed) {
    if (waiting) kept = before;
    else if (banners[w.me] === w.id) {
      looks = { ...looks, [w.me]: { ...looks[w.me], banner: before.look?.banner } };
      put({ ...banners, [w.me]: before.picture });
    }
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
  } else kept = { picture: banners[me] ?? "hill", look: looks[me] };
  // A free banner takes the place of one from the Market.
  if (looks[me]?.banner) looks = { ...looks, [me]: { ...looks[me], banner: undefined } };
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

const nobody: Record<string, Look> = {};
/** What everyone wears. The page that shows people reads it with useBanners. */
export function useLooks(): Record<string, Look> {
  return useSyncExternalStore(listen, () => looks, () => nobody);
}
