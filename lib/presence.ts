"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

/**
 * Who has MIMO open right now, for the member list on the news page.
 * Only what a chat app shows goes out: a display name, a picture, signed in or not, and
 * since when. Never an email. People who aren't signed in show as "Guest" with a short tag.
 * Each page says these things about itself, so a role here is a label, not a permission.
 */
export type Online = {
  /** Account id, or a random id kept on this device for a guest. */
  k: string;
  n: string;
  a: string | null;
  /** Signed in. */
  v: boolean;
  /** The developer's own page. */
  d: boolean;
  /** Joined: the account's creation, or a guest's first visit. */
  j: string | null;
};

export type Me = Omit<Online, "k"> & { k: string };

let channel: RealtimeChannel | null = null;
let joined = false;
let mine: Me | null = null;
let list: Online[] = [];
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

function read(state: Record<string, unknown[]>): Online[] {
  const out: Online[] = [];
  for (const [key, metas] of Object.entries(state)) {
    const m = (metas?.[metas.length - 1] ?? {}) as Partial<Online>;
    if (typeof m.n !== "string") continue;
    out.push({
      k: key,
      n: m.n.slice(0, 40),
      a: typeof m.a === "string" && /^https:\/\//.test(m.a) ? m.a : null,
      v: m.v === true,
      d: m.d === true,
      j: typeof m.j === "string" ? m.j : null,
    });
  }
  return out;
}

function ensure(me: Me) {
  const changedKey = mine && mine.k !== me.k;
  mine = me;
  let sb: ReturnType<typeof createClient>;
  try {
    sb = createClient();
  } catch {
    return;
  }
  if (channel && changedKey) {
    void sb.removeChannel(channel);
    channel = null;
    joined = false;
  }
  if (!channel) {
    const ch = sb.channel("mimo-online", { config: { presence: { key: me.k } } });
    channel = ch;
    ch.on("presence", { event: "sync" }, () => {
      list = read(ch.presenceState() as Record<string, unknown[]>);
      emit();
    }).subscribe((status) => {
      if (status === "SUBSCRIBED") {
        joined = true;
        if (mine) void ch.track(stripKey(mine));
      }
    });
  } else if (joined) {
    void channel.track(stripKey(me));
  }
}

/** Stops saying "I'm here", for example once an account is suspended. */
function leave() {
  mine = null;
  if (channel && joined) void channel.untrack();
}

const stripKey = (m: Me) => ({ n: m.n, a: m.a, v: m.v, d: m.d, j: m.j });

/** Says "I'm here" for this page; call once near the top of the app. */
export function useAnnouncePresence(me: Me | null) {
  const sig = me ? JSON.stringify(me) : "";
  useEffect(() => {
    if (me) ensure(me);
    else leave();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
}

/** Everyone who has MIMO open, this page included. */
export function useOnline(): Online[] {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => list,
    () => list,
  );
}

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
