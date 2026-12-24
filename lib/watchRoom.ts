"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { onReturn } from "./onReturn";
import { EMOJIS } from "./chat";
import type { WatchItem, WatchRoom, WatchVote } from "./watch";

type Sb = ReturnType<typeof createClient>;
const client = (): Sb | null => {
  try {
    return createClient();
  } catch {
    return null;
  }
};

export type Cheer = { id: number; user: string; emoji: string };

export type Watch = {
  /** Null until the first load; the room is closed or can't be read if it stays null. */
  room: WatchRoom | null;
  items: WatchItem[];
  votes: Map<number, string[]>;
  current: WatchItem | null;
  /** The server's time now, whatever this device's clock says. */
  serverNow: () => number;
  reload: () => void;
  /** Show a change at once and send it. The room is read again when the server has answered. */
  act: (change: Partial<WatchRoom>, send: () => Promise<unknown>) => void;
  /** Account ids of the people with the video open. */
  watchers: string[];
  /** How many pages have the video open: one person can have two. */
  screens: number;
  cheers: Cheer[];
  cheer: (emoji: string) => void;
};

const ROOM_COLUMNS = "item_id,playing,position,rate,at,next_at,next_note,shared,name,open";

/** A room (the big one, or a private one), kept fresh. `watching` puts this member in the list of watchers. */
export function useWatch(me: string | null, open: boolean, watching: boolean, roomId = "main"): Watch {
  const [room, setRoom] = useState<WatchRoom | null>(null);
  const [items, setItems] = useState<WatchItem[]>([]);
  const [voteRows, setVoteRows] = useState<WatchVote[]>([]);
  const [watchers, setWatchers] = useState<string[]>([]);
  const [screens, setScreens] = useState(0);
  const [cheers, setCheers] = useState<Cheer[]>([]);
  const offset = useRef(0);
  const load = useRef<() => void>(() => {});
  const asked = useRef(0);
  /** Changes on their way: until they arrive, what the server says is older than what is on the screen. */
  const sending = useRef(0);
  const live = useRef<{ ch: RealtimeChannel; ready: boolean } | null>(null);
  const here = useRef(watching);
  here.current = watching;
  const on = Boolean(me && open);

  useEffect(() => {
    setRoom(null);
    setItems([]);
    if (!on) return;
    const sb = client();
    if (!sb) return;
    let stop = false;
    let t = 0;
    const count = asked;
    const known = new Set<number>();
    let shownItem: number | null = null;
    const read = async () => {
      const n = ++count.current;
      const [r, open_, played] = await Promise.all([
        sb.from("watch_room").select(ROOM_COLUMNS).eq("id", roomId).maybeSingle(),
        sb.from("watch_items").select("*").eq("room_id", roomId).in("status", ["suggested", "queued", "playing"]).order("created_at").limit(150),
        sb.from("watch_items").select("*").eq("room_id", roomId).eq("status", "played").order("played_at", { ascending: false }).limit(6),
      ]);
      const list = [...((open_.data as WatchItem[] | null) ?? []), ...((played.data as WatchItem[] | null) ?? [])];
      const ids = list.filter((i) => i.status === "suggested" || i.status === "queued").map((i) => i.id);
      const v = ids.length ? await sb.from("watch_votes").select("item_id,user_id").in("item_id", ids) : { data: [] };
      // A slower, older answer never replaces a newer one.
      if (stop || n !== count.current || sending.current > 0 || r.error) return;
      setRoom((r.data as WatchRoom | null) ?? null);
      shownItem = (r.data as WatchRoom | null)?.item_id ?? null;
      known.clear();
      list.forEach((i) => known.add(i.id));
      setItems(list);
      setVoteRows((v.data as WatchVote[] | null) ?? []);
    };
    /** The best of three questions (the quickest answer) sets the clock. */
    const setClock = async () => {
      let best = Infinity;
      for (let i = 0; i < 3 && !stop; i++) {
        const a = Date.now();
        const { data } = await sb.rpc("watch_now");
        const b = Date.now();
        if (typeof data === "string" && b - a < best) {
          best = b - a;
          offset.current = Date.parse(data) - (a + b) / 2;
        }
      }
    };
    const soon = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => void read(), 80);
    };
    load.current = () => void read();
    void setClock().then(() => {
      if (!stop) void read();
    });
    void read();
    const db = sb
      .channel(`watch-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "watch_room", filter: `id=eq.${roomId}` }, soon)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "watch_items", filter: `room_id=eq.${roomId}` }, soon)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "watch_items", filter: `room_id=eq.${roomId}` }, soon)
      // A deleted row only says its number, for every room.
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "watch_items" }, (p) => known.has((p.old as { id?: number }).id ?? -1) && soon());
    // Private rooms have no votes.
    if (roomId === "main") db.on("postgres_changes", { event: "*", schema: "public", table: "watch_votes" }, soon);
    db.subscribe();
    // A laptop that slept can have a different clock and missed changes.
    const stopReturn = onReturn(() => {
      soon();
      void setClock();
    });
    // If a live note gets lost, the room is right again within half a minute. Only the room itself is asked for; its list only when another video plays.
    const look = async () => {
      const n = asked.current;
      const { data } = await sb.from("watch_room").select(ROOM_COLUMNS).eq("id", roomId).maybeSingle();
      const now = data as WatchRoom | null;
      if (stop || !now || n !== asked.current || sending.current > 0) return;
      if (now.item_id !== shownItem) return soon();
      setRoom(now);
    };
    const every = window.setInterval(() => here.current && document.visibilityState === "visible" && void look(), 30_000);
    return () => {
      stop = true;
      load.current = () => {};
      window.clearTimeout(t);
      window.clearInterval(every);
      stopReturn();
      void sb.removeChannel(db);
    };
  }, [on, roomId]);

  // Who is watching, and quick reactions. Nothing here is stored; only an account id and an emoji go out.
  useEffect(() => {
    setWatchers([]);
    setScreens(0);
    if (!on || !me) return;
    const sb = client();
    if (!sb) return;
    const ch = sb.channel(roomId === "main" ? "mimo-watch" : `mimo-watch-${roomId}`, { config: { presence: { key: `${me}:${Math.random().toString(36).slice(2, 8)}` } } });
    const mine = { ch, ready: false };
    live.current = mine;
    let n = 0;
    const timers = new Set<number>();
    ch.on("presence", { event: "sync" }, () => {
      const keys = Object.keys(ch.presenceState());
      setWatchers([...new Set(keys.map((k) => k.split(":")[0]))]);
      setScreens(keys.length);
    })
      .on("broadcast", { event: "cheer" }, ({ payload }) => {
        const p = (payload ?? {}) as { u?: unknown; e?: unknown };
        if (typeof p.u !== "string" || typeof p.e !== "string" || !(EMOJIS as readonly string[]).includes(p.e)) return;
        const c = { id: ++n, user: p.u, emoji: p.e };
        setCheers((l) => [...l, c].slice(-8));
        const t = window.setTimeout(() => {
          timers.delete(t);
          setCheers((l) => l.filter((x) => x !== c));
        }, 3500);
        timers.add(t);
      })
      .subscribe((s) => {
        mine.ready = s === "SUBSCRIBED";
        if (mine.ready && here.current) void ch.track({ w: 1 });
      });
    return () => {
      live.current = null;
      timers.forEach((t) => window.clearTimeout(t));
      setCheers([]);
      void sb.removeChannel(ch);
    };
  }, [on, me, roomId]);

  useEffect(() => {
    const l = live.current;
    if (!l?.ready) return;
    if (watching) void l.ch.track({ w: 1 });
    else void l.ch.untrack();
  }, [watching]);

  const last = useRef(0);
  const cheer = useCallback(
    (emoji: string) => {
      const l = live.current;
      const now = Date.now();
      if (!l?.ready || !me || now - last.current < 400) return;
      last.current = now;
      void l.ch.send({ type: "broadcast", event: "cheer", payload: { u: me, e: emoji } });
      const c = { id: -now, user: me, emoji };
      setCheers((x) => [...x, c].slice(-8));
      window.setTimeout(() => setCheers((x) => x.filter((y) => y !== c)), 3500);
    },
    [me],
  );

  const votes = useMemo(() => {
    const m = new Map<number, string[]>();
    for (const v of voteRows) m.set(v.item_id, [...(m.get(v.item_id) ?? []), v.user_id]);
    return m;
  }, [voteRows]);
  const current = items.find((i) => i.id === room?.item_id) ?? null;
  const serverNow = useCallback(() => Date.now() + offset.current, []);
  const reload = useCallback(() => load.current(), []);
  const act = useCallback((change: Partial<WatchRoom>, send: () => Promise<unknown>) => {
    sending.current++;
    setRoom((r) => r && { ...r, ...change });
    void send().finally(() => {
      sending.current--;
      asked.current++;
      if (!sending.current) load.current();
    });
  }, []);
  return { room, items, votes, current, serverNow, reload, act, watchers, screens, cheers, cheer };
}
