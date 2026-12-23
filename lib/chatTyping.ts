"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

/** How long a "typing" note counts, and how often one is sent while someone keeps typing. */
const LASTS = 6000;
const EVERY = 3000;

type Typing = { user: string; thread: number | null; until: number };

/**
 * Who is typing in a channel. Nothing is stored: pages tell each other over a live channel,
 * and only an account id goes out, never the text. Turned off for channels only a role can
 * read, because that live channel is open to every page.
 */
export function useTyping(channel: string, me: string, on: boolean) {
  const [list, setList] = useState<Typing[]>([]);
  const live = useRef<{ ch: RealtimeChannel; ready: boolean } | null>(null);
  const sent = useRef(0);

  useEffect(() => {
    setList([]);
    if (!on) return;
    let sb: ReturnType<typeof createClient>;
    try {
      sb = createClient();
    } catch {
      return;
    }
    const ch = sb.channel(`mimo-typing-${channel}`);
    const mine = { ch, ready: false };
    live.current = mine;
    ch.on("broadcast", { event: "typing" }, ({ payload }) => {
      const p = (payload ?? {}) as { u?: unknown; t?: unknown; on?: unknown };
      if (typeof p.u !== "string" || p.u === me) return;
      const user = p.u;
      const thread = typeof p.t === "number" ? p.t : null;
      setList((l) => {
        const rest = l.filter((x) => x.user !== user && x.until > Date.now());
        return p.on === false ? rest : [...rest, { user, thread, until: Date.now() + LASTS }].slice(-20);
      });
    }).subscribe((status) => {
      mine.ready = status === "SUBSCRIBED";
    });
    return () => {
      live.current = null;
      void sb.removeChannel(ch);
    };
  }, [channel, me, on]);

  // Forget people who stopped without sending.
  useEffect(() => {
    if (!list.length) return;
    const next = Math.min(...list.map((x) => x.until)) - Date.now();
    const t = window.setTimeout(() => setList((l) => l.filter((x) => x.until > Date.now())), Math.max(50, next + 20));
    return () => window.clearTimeout(t);
  }, [list]);

  /** Call on every keystroke; `false` once the box is empty or the message went out. */
  const tell = useCallback(
    (typing: boolean, thread: number | null) => {
      const l = live.current;
      if (!l?.ready) return;
      const now = Date.now();
      if (typing ? now - sent.current < EVERY : sent.current === 0) return;
      sent.current = typing ? now : 0;
      void l.ch.send({ type: "broadcast", event: "typing", payload: { u: me, t: thread, on: typing } });
    },
    [me],
  );

  return { typing: list, tell };
}
