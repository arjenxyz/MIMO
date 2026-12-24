"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

/**
 * Who is somewhere right now, in two live lists. The open one, which visitors can read too, says only
 * "a member is here", or a guest's random name. Members' names and pictures go over a private one,
 * and the server lets only signed-in members into it.
 */
export type Person = {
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
type State = Record<string, unknown[]>;

/** What goes on the open list about someone. Nothing here may tell who a member is. */
export const openMeta = (p: Person): Record<string, unknown> => (p.v ? { v: true, d: p.d } : { n: p.n, v: false, d: false, j: p.j });

/** Reads a live list. In the open one a member has no name, whatever the entry says. */
export function readHere(state: State, open: boolean): Person[] {
  const out: Person[] = [];
  for (const [key, metas] of Object.entries(state)) {
    const m = (metas?.[metas.length - 1] ?? {}) as Partial<Person>;
    const v = m.v === true;
    if (open && v) out.push({ k: key, n: m.d === true ? "Arjen" : "Member", a: null, v, d: m.d === true, j: null });
    else if (typeof m.n === "string")
      out.push({ k: key, n: m.n.slice(0, 40), a: typeof m.a === "string" && /^https:\/\//.test(m.a) ? m.a : null, v, d: m.d === true, j: typeof m.j === "string" ? m.j : null });
  }
  return out;
}

/** A visitor sees the open list. A member sees the members' own list, and the guests from the open one. */
export const mergeHere = (open: Person[], members: Person[], member: boolean): Person[] => (member ? [...members.filter((p) => p.v), ...open.filter((p) => !p.v)] : open);

/** Tells members apart on the open list, without saying who. Two tabs of one browser count once. */
function openKey(): string {
  const KEY = "mimo.hereId";
  const make = () => `m-${Math.random().toString(36).slice(2, 12)}`;
  try {
    const id = localStorage.getItem(KEY) ?? make();
    localStorage.setItem(KEY, id);
    return id;
  } catch {
    return make();
  }
}

/** The signed-in account on this page, or null. */
let account: string | null = null;
const rooms = new Set<Here>();
export function setHereAccount(id: string | null) {
  if (account === id) return;
  account = id;
  rooms.forEach((r) => r.refresh());
}

type Live = { ch: RealtimeChannel; key: string; ready: boolean; list: Person[] };

export class Here {
  private wanted = false;
  private me: Person | null = null;
  private live: { open: Live | null; members: Live | null } = { open: null, members: null };
  private list: Person[] = [];
  private subs = new Set<() => void>();

  constructor(private topic: string) {
    rooms.add(this);
  }

  subscribe = (f: () => void) => {
    this.subs.add(f);
    return () => void this.subs.delete(f);
  };
  people = () => this.list;

  /** Starts listening. */
  watch() {
    this.wanted = true;
    this.refresh();
  }
  /** Puts me in the list, or takes me out. */
  announce(p: Person | null) {
    this.me = p;
    if (p) this.wanted = true;
    this.refresh();
  }

  refresh() {
    if (!this.wanted || typeof window === "undefined") return;
    // A guest keeps the same id as before; a member gets one that says nothing.
    this.join("open", this.me && !this.me.v ? this.me.k : openKey());
    this.join("members", account);
    this.track();
  }

  private join(kind: "open" | "members", key: string | null) {
    const old = this.live[kind];
    if (old?.key === key || (!old && !key)) return;
    let sb: ReturnType<typeof createClient>;
    try {
      sb = createClient();
    } catch {
      return;
    }
    if (old) {
      this.live[kind] = null;
      void sb.removeChannel(old.ch);
      this.changed();
    }
    if (!key) return;
    const secret = kind === "members";
    const ch = sb.channel(secret ? `members:${this.topic}` : `${this.topic}-open`, { config: { private: secret, presence: { key } } });
    const l: Live = { ch, key, ready: false, list: [] };
    this.live[kind] = l;
    ch.on("presence", { event: "sync" }, () => {
      l.list = readHere(ch.presenceState() as State, !secret);
      this.changed();
    });
    const go = () =>
      this.live[kind] === l &&
      ch.subscribe((s) => {
        l.ready = s === "SUBSCRIBED";
        if (l.ready) this.track();
      });
    // The private list needs the account's own token.
    if (secret) void sb.realtime.setAuth().then(go, go);
    else go();
  }

  private track() {
    const { open, members } = this.live;
    if (open?.ready) void (this.me ? open.ch.track(openMeta(this.me)) : open.ch.untrack());
    if (members?.ready) void (this.me?.v ? members.ch.track({ n: this.me.n, a: this.me.a, v: true, d: this.me.d, j: this.me.j }) : members.ch.untrack());
  }

  private changed() {
    this.list = mergeHere(this.live.open?.list ?? [], this.live.members?.list ?? [], account !== null);
    this.subs.forEach((f) => f());
  }
}
