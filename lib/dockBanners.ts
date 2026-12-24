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

/** The banner shows at once; when the server says no, the old one comes back. Null when it worked. */
export async function saveBanner(me: string, id: DockPicture): Promise<string | null> {
  const before = banners[me];
  put({ ...banners, [me]: id });
  const failed = await createClient()
    .rpc("dock_banner_save", { p_picture: id })
    .then(({ error }) => Boolean(error), () => true);
  if (!failed) return null;
  if (banners[me] === id) put({ ...banners, [me]: before ?? "hill" });
  return "That didn’t work. Check your connection and try again.";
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
