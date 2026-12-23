"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Private watch rooms: the ones this member is in or is asked to join, and the chat inside one.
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

export type PartyMember = { id: number; user_id: string; status: "invited" | "joined" | "declined" };
export type Party = { id: string; name: string; owner_id: string; shared: boolean; mine: "invited" | "joined"; members: PartyMember[] };
type Row = PartyMember & { room_id: string };

export function useParties(me: string | null): { parties: Party[]; loaded: boolean; reload: () => Promise<void> } {
  const [parties, setParties] = useState<Party[]>([]);
  const [loaded, setLoaded] = useState(false);
  const known = useRef<Set<number>>(new Set());
  const asked = useRef(0);

  const reload = useCallback(async () => {
    const sb = client();
    if (!sb || !me) return;
    const n = ++asked.current;
    // The database only answers with rooms this member is in or is asked to join.
    const [m, r] = await Promise.all([
      sb.from("watch_members").select("id,room_id,user_id,status").order("id").limit(200),
      sb.from("watch_room").select("id,name,owner_id,shared").neq("id", "main").limit(50),
    ]);
    if (n !== asked.current || m.error || r.error) return;
    const rows = (m.data as Row[] | null) ?? [];
    known.current = new Set(rows.map((x) => x.id));
    const rooms = (r.data as Omit<Party, "mine" | "members">[] | null) ?? [];
    setParties(
      rooms.flatMap((x) => {
        const members = rows.filter((y) => y.room_id === x.id);
        const mine = members.find((y) => y.user_id === me)?.status;
        return mine === "joined" || mine === "invited" ? [{ ...x, mine, members }] : [];
      }),
    );
    setLoaded(true);
  }, [me]);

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
      // Everyone hears about a deleted row, but only its number. Other people's rooms are none of our business.
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "watch_members" }, (p) => known.current.has((p.old as { id?: number }).id ?? -1) && soon())
      .subscribe();
    const back = () => document.visibilityState === "visible" && soon();
    document.addEventListener("visibilitychange", back);
    window.addEventListener("online", back);
    return () => {
      // An answer that is still on its way is for the old account.
      counter.current++;
      window.clearTimeout(t);
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("online", back);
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

  return { parties, loaded, reload };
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
    let t = 0;
    const known = new Set<number>();
    const read = async () => {
      const n = ++asked;
      const { data, error } = await sb.from("watch_messages").select("id,author_id,author_name,body,created_at").eq("room_id", room).order("id", { ascending: false }).limit(200);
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
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "watch_messages", filter: `room_id=eq.${room}` }, soon)
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "watch_messages" }, (p) => known.has((p.old as { id?: number }).id ?? -1) && soon())
      .subscribe((s) => s === "SUBSCRIBED" && soon());
    const back = () => document.visibilityState === "visible" && soon();
    document.addEventListener("visibilitychange", back);
    window.addEventListener("online", back);
    return () => {
      stop = true;
      load.current = () => {};
      window.clearTimeout(t);
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("online", back);
      void sb.removeChannel(live);
    };
  }, [room]);
  const reload = useCallback(() => load.current(), []);
  return { messages, reload };
}
