"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { countUnread } from "./chat";
import { listenToChat, readUpTo } from "./chatFeed";
import { onReturn } from "./onReturn";

/**
 * Which chat messages this member has read, per channel. Kept on the device,
 * under their account id, so two people on one computer don't share it.
 */
const EVENT = "mimo:chat-seen";
const keyOf = (me: string) => `mimo.chatSeen.${me}`;

function read(me: string): Record<string, string> {
  try {
    const v = JSON.parse(localStorage.getItem(keyOf(me)) ?? "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : {};
  } catch {
    return {};
  }
}

/** The time up to which this channel was read, or null on the first visit. */
export const chatSeenAt = (me: string, channel: string): string | null => read(me)[channel] ?? null;

export function markChatSeen(me: string, channel: string, at: string) {
  const all = read(me);
  if (all[channel] && all[channel] >= at) return;
  try {
    localStorage.setItem(keyOf(me), JSON.stringify({ ...all, [channel]: at }));
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

/** Go back: this time and everything after it counts as new again. */
export function markChatUnread(me: string, channel: string, at: string) {
  const before = new Date(Date.parse(at) - 1).toISOString();
  try {
    localStorage.setItem(keyOf(me), JSON.stringify({ ...read(me), [channel]: before }));
  } catch {}
  window.dispatchEvent(new CustomEvent(EVENT, { detail: "back" }));
  return before;
}

type Row = { id: number; channel: string; author_id: string; created_at: string };

/** New messages per channel for the channel list. The open channel marks itself read. */
export function useChatUnread(me: string | null, channels: string[]): Record<string, number> {
  const [rows, setRows] = useState<Row[]>([]);
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  const [seen, setSeen] = useState<Record<string, string>>({});
  const list = channels.join(",");

  useEffect(() => {
    setRows([]);
    if (!me || !list) return setSeen({});
    let sb: ReturnType<typeof createClient>;
    try {
      sb = createClient();
    } catch {
      return;
    }
    const ids = list.split(",");
    // A channel seen for the first time starts from now, so old messages don't count as new.
    const known = read(me);
    const now = new Date().toISOString();
    for (const c of ids) if (!known[c]) markChatSeen(me, c, now);

    let stop = false;
    let t = 0;
    const readSeen = (e?: Event) => {
      setSeen(read(me));
      // Marked unread: the older messages have to be counted again.
      if ((e as CustomEvent | undefined)?.detail === "back") soon();
    };
    let asked = 0;
    // What came in while the list was on its way.
    let meanwhile: ((r: Row[]) => Row[])[] | null = null;
    const change = (f: (r: Row[]) => Row[]) => {
      setRows(f);
      meanwhile?.push(f);
    };
    const load = async () => {
      const n = ++asked;
      meanwhile = [];
      const marks = read(me);
      const from = ids.map((c) => marks[c] ?? now).sort()[0];
      const [m, b] = await Promise.all([
        sb.from("chat_messages").select("id,channel,author_id,created_at").in("channel", ids).is("thread_root", null).gt("created_at", from).order("created_at", { ascending: false }).limit(300),
        sb.from("chat_blocks").select("blocked_id"),
      ]);
      if (stop || n !== asked) return;
      const late = meanwhile ?? [];
      meanwhile = null;
      if (m.error) return;
      const list = (m.data as Row[] | null) ?? [];
      readUpTo(list.map((r) => r.id));
      setRows(late.reduce((r, f) => f(r), list));
      setBlocked(new Set(((b.data as { blocked_id: string }[] | null) ?? []).map((x) => x.blocked_id)));
    };
    const soon = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => void load(), 400);
    };
    readSeen();
    void load();
    const quit = listenToChat((e) => {
      if (e.kind === "again") return soon();
      if (e.kind === "gone") return change((r) => (r.some((x) => x.id === e.id) ? r.filter((x) => x.id !== e.id) : r));
      const { id, channel, author_id, created_at, thread_root } = e.message;
      if (!e.isNew || thread_root !== null || !ids.includes(channel)) return;
      change((r) => (r.some((x) => x.id === id) ? r : [{ id, channel, author_id: author_id ?? "", created_at }, ...r].slice(0, 300)));
    });
    const stopReturn = onReturn(soon);
    window.addEventListener(EVENT, readSeen);
    // Read in another tab.
    window.addEventListener("storage", readSeen);
    return () => {
      stop = true;
      window.clearTimeout(t);
      window.removeEventListener(EVENT, readSeen);
      window.removeEventListener("storage", readSeen);
      stopReturn();
      quit();
    };
  }, [me, list]);

  return useMemo(() => (me ? countUnread(rows, seen, me, blocked) : {}), [rows, seen, me, blocked]);
}
