"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import { onReturn } from "./onReturn";

/** A registered account, as the server shares it: no email, nothing private. */
export type Account = { id: string; name: string; avatar: string | null; joined: string | null; developer: boolean; number?: number | null };

/** The ID of an account in The Dock, like #0012. It never changes. */
export const dockId = (a: { number?: number | null } | undefined) => (a?.number ? `#${String(a.number).padStart(4, "0")}` : null);
/** Is this account searched for, by its name or its ID? */
export const isFound = (a: { name: string; number?: number | null }, words: string) => {
  const q = words.trim().toLowerCase();
  const id = /^(?:#|dock-)?0*([1-9]\d*)$/.exec(q);
  return a.name.toLowerCase().includes(q) || (id !== null && a.number === Number(id[1]));
};

/**
 * Everyone in The Dock, read once for the whole page: the chat, the member list and the cards share it.
 * It is read again when someone new shows up, or after a longer time away.
 */
const NONE: Account[] = [];
const OLD = 5 * 60_000;
let list = NONE;
let owner: string | null = null;
let readAt = 0;
const met = new Set<string>();
const subs = new Set<() => void>();
const put = (next: Account[]) => {
  list = next;
  subs.forEach((f) => f());
};

async function read() {
  const who = owner;
  if (!who) return;
  readAt = Date.now();
  try {
    const { data, error } = await createClient().rpc("announcement_members");
    if (who !== owner) return;
    if (!error && Array.isArray(data)) return put(data as Account[]);
  } catch {}
  if (who === owner) readAt = 0;
}

/** People who are here now. Someone the list doesn't know yet is a new member: read it again, once per person. */
export function meet(ids: string[]) {
  if (!list.length) return;
  const strangers = ids.filter((id) => !met.has(id) && !list.some((a) => a.id === id));
  if (!strangers.length) return;
  strangers.forEach((id) => met.add(id));
  void read();
}

const listen = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};

/** `me`: the signed-in account, or null for nobody. Left out: only looks at the list the page has. */
export function useAccounts(me?: string | null): Account[] {
  useEffect(() => {
    if (me === undefined) return;
    if (me !== owner) {
      owner = me;
      readAt = 0;
      met.clear();
      put(NONE);
    }
    const refresh = () => void (Date.now() - readAt > OLD && read());
    refresh();
    return onReturn(refresh);
  }, [me]);
  return useSyncExternalStore(listen, () => list, () => NONE);
}
