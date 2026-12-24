"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Here, setHereAccount, type Person } from "./here";

/**
 * Who has MIMO open right now, for the member list on the news page.
 * Members see each other's display name and picture, never an email. Visitors see only how many are here.
 * People who aren't signed in show as "Guest" with a short tag.
 * Each page says these things about itself, so a role here is a label, not a permission.
 */
export type Online = Person;
export type Me = Person;

const online = new Here("mimo-online");

/** Says "I'm here" for this page; call once near the top of the app. `inside`: may see the names, once the rules of The Dock are accepted. */
export function useAnnouncePresence(me: Me | null, inside: boolean) {
  const sig = me ? JSON.stringify(me) : "";
  useEffect(() => {
    setHereAccount(me?.v && inside ? me.k : null);
    online.announce(me);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, inside]);
}

/** Everyone who has MIMO open, this page included. */
export const useOnline = (): Online[] => useSyncExternalStore(online.subscribe, online.people, () => NOBODY);
const NOBODY: Online[] = [];

const GUEST_KEY = "mimo.guestId";
const FIRST_KEY = "mimo.firstVisit";

/** A guest's own id and first visit, kept on this device only. */
export function guestIdentity(): { id: string; first: string } {
  let id = "";
  let first = "";
  try {
    id = localStorage.getItem(GUEST_KEY) ?? "";
    first = localStorage.getItem(FIRST_KEY) ?? "";
    if (!id) {
      id = `g-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(GUEST_KEY, id);
    }
    if (!first) {
      first = new Date().toISOString();
      localStorage.setItem(FIRST_KEY, first);
    }
  } catch {
    id ||= `g-${Math.random().toString(36).slice(2, 10)}`;
    first ||= new Date().toISOString();
  }
  return { id, first };
}

/** "Guest" and a short tag, so two guests can be told apart. */
export const guestName = (id: string) => `Guest ${id.replace(/^g-/, "").slice(0, 4).toUpperCase()}`;

/** Whole days since a date, at least 0. */
export function daysSince(iso: string | null, now = Date.now()): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((now - t) / 86_400_000));
}
