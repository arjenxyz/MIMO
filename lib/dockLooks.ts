"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import { readItems, type ItemKind, type Look, type MarketItem } from "./market";

/** What the members wear from the Market. Read once for the whole page; who wears no banner has the hill. */
let looks: Record<string, Look> = {};
let read = 0;
const subs = new Set<() => void>();
const put = (next: typeof looks) => {
  looks = next;
  subs.forEach((f) => f());
};

async function load() {
  // Not on every card: a minute is new enough.
  if (Date.now() - read < 60_000) return;
  read = Date.now();
  const { data, error } = await createClient().rpc("dock_looks_all");
  const all = data as { looks?: Record<string, Partial<Record<ItemKind, string>>>; items?: unknown } | null;
  if (error || !all) return void (read = 0);
  const items = new Map(readItems(all.items).map((x) => [x.id, x]));
  put(Object.fromEntries(Object.entries(all.looks ?? {}).map(([id, l]) => [id, Object.fromEntries(Object.entries(l).flatMap(([kind, x]) => (items.has(x) ? [[kind, items.get(x)]] : []))) as Look])));
}

/** Shows a change of your own look at once. */
export const setLook = (me: string, kind: ItemKind, item: MarketItem | null) => put({ ...looks, [me]: { ...looks[me], [kind]: item ?? undefined } });

const listen = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
const none = {};
/** What everyone wears. `fetch`: this one also reads it from the server. */
export function useLooks(fetch = false): Record<string, Look> {
  useEffect(() => {
    if (fetch) void load().catch(() => (read = 0));
  }, [fetch]);
  return useSyncExternalStore(listen, () => looks, () => none);
}
