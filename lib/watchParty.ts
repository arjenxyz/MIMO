"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { onReturn } from "./onReturn";

/**
 * Members' own watch rooms, open and locked, and the chat inside one. Everyone sees the list; who is
 * inside shows only to the people in the room.
 * The owner's page says "still here" now and then; when it stops, the server deletes the room.
 */
type Sb = ReturnType<typeof createClient>;
const client = (): Sb | null => {
  try {
    return createClient();
  } catch {
    return null;
  }
};
/** The server waits 3 minutes. A page in the background may only run its timers once a minute. */
const PING_MS = 45_000;

export type PartyMember = { id: number; user_id: string; status: "invited" | "joined" | "declined" | "removed" };
export type Party = { id: string; name: string; owner_id: string; shared: boolean; open: boolean; /** Null: this member isn't in it. */ mine: "invited" | "joined" | null; people: number; members: PartyMember[] };
type Row = PartyMember & { room_id: string };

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
    const found = (r.data as Omit<Party, "mine" | "members" | "people">[] | null) ?? [];
    const counts = (c.data as { room_id: string; people: number }[] | null) ?? [];
    rooms.current = new Set(found.map((x) => x.id));
    setParties(
      found.map((x) => {
        const members = rows.filter((y) => y.room_id === x.id);
        const status = members.find((y) => y.user_id === me)?.status;
        const mine = status === "joined" || status === "invited" ? status : null;
        const people = counts.find((y) => y.room_id === x.id)?.people ?? members.filter((y) => y.status === "joined").length;
        return { ...x, mine, people, members };
      }),
    );
    setLoaded(true);
  }, [me]);

  /** Only how many people are in the rooms. */
  const recount = useCallback(async () => {
    const { data } = (await client()?.rpc("watch_counts")) ?? { data: null };
    if (!Array.isArray(data)) return;
    const counts = data as { room_id: string; people: number }[];
    setParties((l) => l.map((p) => ({ ...p, people: counts.find((c) => c.room_id === p.id)?.people ?? p.people })));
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
    const live = sb
      .channel(`parties-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "watch_members" }, soon)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "watch_members" }, soon)
      // Everyone hears about a deleted row, but only its number.
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "watch_members" }, (p) => known.current.has((p.old as { id?: number }).id ?? -1) && soon())
      // Rooms come and go. (Not UPDATE: every pause in every room would reach every member.)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "watch_room" }, soon)
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "watch_room" }, (p) => rooms.current.has((p.old as { id?: string }).id ?? "") && soon())
      .subscribe();
    const stopReturn = onReturn(soon);
    return () => {
      // An answer that is still on its way is for the old account.
      counter.current++;
      window.clearTimeout(t);
      stopReturn();
      void sb.removeChannel(live);
    };
  }, [me, reload]);

  const own = parties.find((p) => p.owner_id === me)?.id ?? null;
  useEffect(() => {
    if (!own) return;
    const ping = async () => {
      const { data, error } = (await client()?.rpc("watch_ping", { p_room: own })) ?? { data: null, error: true };
      // Closed in another tab, or away for too long.
      if (!error && data === false) void reload();
    };
    void ping();
    const t = window.setInterval(() => void ping(), PING_MS);
    return () => window.clearInterval(t);
  }, [own, reload]);

  return { parties, loaded, reload, recount };
}

export type PartyMessage = { id: number; author_id: string | null; author_name: string; body: string; created_at: string };

export function usePartyChat(room: string): { messages: PartyMessage[] | null; reload: () => void } {
  const [messages, setMessages] = useState<PartyMessage[] | null>(null);
  const load = useRef<() => void>(() => {});
  useEffect(() => {
    setMessages(null);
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
      const { data, error } = await sb.from("watch_messages").select("id,author_id,author_name,body,created_at").eq("room_id", room).order("id", { ascending: false }).limit(200);
      if (n === asked) reading = false;
      if (stop || error || n !== asked) return;
      const list = ((data as PartyMessage[] | null) ?? []).reverse();
      known.clear();
      list.forEach((m) => known.add(m.id));
      setMessages(list);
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
  return { messages, reload };
}
