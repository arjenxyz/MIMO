"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Reaction } from "./chat";
import { onReturn } from "./onReturn";

/**
 * Members' own watch rooms, open and locked, and the chat inside one. Everyone sees the list; who is
 * inside shows only to the people in the room.
 * A page with the room open says "I am here" now and then. When nobody is inside, a countdown of one minute starts and
 * shows in the list; then the room is deleted.
 */
type Sb = ReturnType<typeof createClient>;
const client = (): Sb | null => {
  try {
    return createClient();
  } catch {
    return null;
  }
};
/** The server waits 90 seconds for the next word. A page in the background may only run its timers once a minute. */
const HERE_MS = 20_000;

export type PartyMember = { id: number; user_id: string; status: "invited" | "joined" | "declined" | "removed" };
export type Party = { id: string; name: string; owner_id: string; shared: boolean; open: boolean; /** Null: this member isn't in it. */ mine: "invited" | "joined" | null; people: number; /** Nobody is inside: when the room is deleted, on this device's clock. */ closesAt: number | null; members: PartyMember[] };
type Row = PartyMember & { room_id: string };
type Count = { room_id: string; people: number; closes_in: number | null };
/** Whole seconds come from the server; a countdown that already runs must not jump because of that. */
const closing = (c: Count | undefined, was: number | null = null) => {
  if (typeof c?.closes_in !== "number") return null;
  const at = Date.now() + c.closes_in * 1000;
  return was !== null && Math.abs(was - at) < 2000 ? was : at;
};

export function useParties(me: string | null): { parties: Party[]; loaded: boolean; reload: () => Promise<void>; recount: () => Promise<void> } {
  const [parties, setParties] = useState<Party[]>([]);
  const [loaded, setLoaded] = useState(false);
  const known = useRef<Set<number>>(new Set());
  const rooms = useRef<Set<string>>(new Set());
  const asked = useRef(0);

  const reload = useCallback(async () => {
    const sb = client();
    if (!sb || !me) return;
    const n = ++asked.current;
    // The database only answers with rooms this member may know about.
    const [m, r, c] = await Promise.all([
      sb.from("watch_members").select("id,room_id,user_id,status").order("id").limit(200),
      sb.from("watch_room").select("id,name,owner_id,shared,open").neq("id", "main").order("created_at", { ascending: false }).limit(50),
      sb.rpc("watch_counts"),
    ]);
    if (n !== asked.current || m.error || r.error) return;
    const rows = (m.data as Row[] | null) ?? [];
    known.current = new Set(rows.map((x) => x.id));
    const found = (r.data as Omit<Party, "mine" | "members" | "people" | "closesAt">[] | null) ?? [];
    const counts = (c.data as Count[] | null) ?? [];
    rooms.current = new Set(found.map((x) => x.id));
    setParties((l) =>
      found.map((x) => {
        const members = rows.filter((y) => y.room_id === x.id);
        const status = members.find((y) => y.user_id === me)?.status;
        const mine = status === "joined" || status === "invited" ? status : null;
        const count = counts.find((y) => y.room_id === x.id);
        return { ...x, mine, people: count?.people ?? members.filter((y) => y.status === "joined").length, closesAt: closing(count, l.find((y) => y.id === x.id)?.closesAt), members };
      }),
    );
    setLoaded(true);
  }, [me]);

  /** Only how many people are in the rooms. */
  const recount = useCallback(async () => {
    const { data } = (await client()?.rpc("watch_counts")) ?? { data: null };
    if (!Array.isArray(data)) return;
    const counts = data as Count[];
    setParties((l) =>
      l.map((p) => {
        const c = counts.find((x) => x.room_id === p.id);
        return c ? { ...p, people: c.people, closesAt: closing(c, p.closesAt) } : p;
      }),
    );
  }, []);

  useEffect(() => {
    setParties([]);
    setLoaded(false);
    const sb = client();
    if (!sb || !me) return;
    void reload();
    const counter = asked;
    let t = 0;
    const soon = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => void reload(), 80);
    };
    let u = 0;
    const count = () => {
      window.clearTimeout(u);
      u = window.setTimeout(() => void recount(), 80);
    };
    const live = sb
      .channel(`parties-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "watch_members" }, soon)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "watch_members" }, soon)
      // Everyone hears about a deleted row, but only its number.
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "watch_members" }, (p) => known.current.has((p.old as { id?: number }).id ?? -1) && soon())
      // Rooms come and go. (Not UPDATE: every pause in every room would reach every member.)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "watch_room" }, soon)
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "watch_room" }, (p) => rooms.current.has((p.old as { id?: string }).id ?? "") && soon())
      // Nobody is inside any more, or someone came back.
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "watch_empty" }, count)
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "watch_empty" }, (p) => rooms.current.has((p.old as { room_id?: string }).room_id ?? "") && count())
      .subscribe();
    // How many people are inside changes without a word from the server.
    const every = window.setInterval(() => rooms.current.size > 0 && document.visibilityState === "visible" && void recount(), 45_000);
    const stopReturn = onReturn(soon);
    return () => {
      // An answer that is still on its way is for the old account.
      counter.current++;
      window.clearTimeout(t);
      window.clearTimeout(u);
      window.clearInterval(every);
      stopReturn();
      void sb.removeChannel(live);
    };
  }, [me, reload, recount]);

  // The minute is over: ask the server to look. It deletes the room only if nobody is inside.
  const over = parties.filter((p) => p.closesAt !== null).map((p) => `${p.id}:${p.closesAt}`).join(" ");
  useEffect(() => {
    if (!over) return;
    const timers = over.split(" ").map((x) => {
      const [id, at] = x.split(":");
      // Not every page in the same moment.
      return window.setTimeout(() => {
        void client()
          ?.rpc("watch_expire", { p_room: id })
          .then(() => void reload());
      }, Math.max(0, Number(at) - Date.now()) + 300 + Math.random() * 900);
    });
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [over, reload]);

  return { parties, loaded, reload, recount };
}

/** Tells the server that this page has the room open, and says goodbye when it goes. `gone` runs when the room is closed. */
export function useInside(room: string | null, gone: () => void) {
  const closed = useRef(gone);
  closed.current = gone;
  useEffect(() => {
    const sb = room ? client() : null;
    if (!room || !sb) return;
    const page = Math.random().toString(36).slice(2, 12).padEnd(6, "0");
    let token = "";
    let stop = false;
    const here = async () => {
      const [{ data, error }, s] = await Promise.all([sb.rpc("watch_here", { p_room: room, p_page: page, p_in: true }), sb.auth.getSession()]);
      token = s.data.session?.access_token ?? token;
      // A database that doesn't know this yet: there, the admin's word keeps the room open.
      if (error?.code === "PGRST202") return void (await sb.rpc("watch_ping", { p_room: room }));
      if (!stop && !error && data === false) closed.current();
    };
    void here();
    const t = window.setInterval(() => void here(), HERE_MS);
    // The tab closes: a normal question would be cut off.
    const bye = () => {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!url || !key || !token) return;
      void fetch(`${url}/rest/v1/rpc/watch_here`, { method: "POST", keepalive: true, headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ p_room: room, p_page: page, p_in: false }) }).catch(() => {});
    };
    const back = (e: PageTransitionEvent) => e.persisted && void here();
    const seen = () => document.visibilityState === "visible" && void here();
    window.addEventListener("pagehide", bye);
    window.addEventListener("pageshow", back);
    document.addEventListener("visibilitychange", seen);
    return () => {
      stop = true;
      window.clearInterval(t);
      window.removeEventListener("pagehide", bye);
      window.removeEventListener("pageshow", back);
      document.removeEventListener("visibilitychange", seen);
      void sb.rpc("watch_here", { p_room: room, p_page: page, p_in: false }).then(() => {});
    };
  }, [room]);
}

export type PartyMessage = { id: number; author_id: string | null; author_name: string; body: string; created_at: string; reply_to: number | null; edited_at: string | null };
/** `id` is the row: a reaction that is taken back tells only that. */
export type PartyReaction = Reaction & { id: number };

const sameReaction = (a: Reaction, b: Reaction) => a.message_id === b.message_id && a.user_id === b.user_id && a.emoji === b.emoji;

export function usePartyChat(room: string): { messages: PartyMessage[] | null; reactions: PartyReaction[]; /** Shows a reaction at once; the live line brings the row. */ mark: (r: Reaction, on: boolean) => void; reload: () => void } {
  const [reactions, setReactions] = useState<PartyReaction[]>([]);
  const [messages, setMessages] = useState<PartyMessage[] | null>(null);
  const load = useRef<() => void>(() => {});
  useEffect(() => {
    setMessages(null);
    setReactions([]);
    const sb = client();
    if (!sb) return;
    let stop = false;
    let asked = 0;
    let reading = false;
    let t = 0;
    const known = new Set<number>();
    const read = async () => {
      const n = ++asked;
      reading = true;
      const [{ data, error }, { data: rx }] = await Promise.all([
        sb.from("watch_messages").select("id,author_id,author_name,body,created_at,reply_to,edited_at").eq("room_id", room).order("id", { ascending: false }).limit(200),
        sb.from("watch_reactions").select("id,message_id,user_id,emoji").eq("room_id", room).order("id", { ascending: false }).limit(1000),
      ]);
      if (n === asked) reading = false;
      if (stop || error || n !== asked) return;
      const list = ((data as PartyMessage[] | null) ?? []).reverse();
      known.clear();
      list.forEach((m) => known.add(m.id));
      setMessages(list);
      if (rx) setReactions(rx as PartyReaction[]);
    };
    const soon = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => void read(), 80);
    };
    load.current = () => void read();
    void read();
    const live = sb
      .channel(`party-chat-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "watch_messages", filter: `room_id=eq.${room}` }, (p) => {
        const m = p.new as PartyMessage;
        // The message comes along; only an incomplete one is read again. A read on its way starts over.
        if (typeof m?.id !== "number" || typeof m.body !== "string" || reading) return soon();
        known.add(m.id);
        setMessages((l) => (!l || l.some((x) => x.id === m.id) ? l : [...l, m].slice(-200)));
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "watch_messages", filter: `room_id=eq.${room}` }, (p) => {
        const m = p.new as PartyMessage;
        if (typeof m?.id !== "number" || typeof m.body !== "string" || reading) return soon();
        setMessages((l) => l && l.map((x) => (x.id === m.id ? m : x)));
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "watch_reactions", filter: `room_id=eq.${room}` }, (p) => {
        const r = p.new as PartyReaction;
        if (reading) return soon();
        setReactions((l) => [...l.filter((x) => !sameReaction(x, r)), r]);
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "watch_reactions" }, (p) => {
        if (reading) return soon();
        setReactions((l) => (l.some((x) => x.id === (p.old as { id?: number }).id) ? l.filter((x) => x.id !== (p.old as { id?: number }).id) : l));
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "watch_messages" }, (p) => known.has((p.old as { id?: number }).id ?? -1) && soon())
      .subscribe((s) => s === "SUBSCRIBED" && soon());
    const stopReturn = onReturn(soon);
    return () => {
      stop = true;
      load.current = () => {};
      window.clearTimeout(t);
      stopReturn();
      void sb.removeChannel(live);
    };
  }, [room]);
  const reload = useCallback(() => load.current(), []);
  const mark = useCallback((r: Reaction, on: boolean) => setReactions((l) => [...l.filter((x) => !sameReaction(x, r)), ...(on ? [{ ...r, id: 0 }] : [])]), []);
  return { messages, reactions, mark, reload };
}
