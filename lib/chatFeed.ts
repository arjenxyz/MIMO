"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { MESSAGE_COLUMNS, type ChatMessage } from "./chat";

/**
 * New, changed and deleted chat messages, as they happen. One live line for the whole page:
 * the open channel and the counts in the channel list both listen to it, and nobody has to
 * ask the server for the messages again.
 */
export type FeedEvent =
  | { kind: "put"; message: ChatMessage; isNew: boolean }
  | { kind: "gone"; id: number }
  /** Something may have been missed: read everything again. */
  | { kind: "again" };

const subs = new Set<(e: FeedEvent) => void>();
const say = (e: FeedEvent) => [...subs].forEach((f) => f(e));
let live: { ch: RealtimeChannel; stop: () => void } | null = null;
let newest = 0;

/** What a page has already read, so the feed knows where to go on. */
export function readUpTo(ids: number[]) {
  for (const id of ids) if (id > newest) newest = id;
}

/** A row from the live line, or null when a part of it is missing (a very long text is left out). */
export function wholeMessage(row: unknown): ChatMessage | null {
  const m = row as Partial<ChatMessage> | null;
  return m && typeof m.id === "number" && typeof m.channel === "string" && typeof m.body === "string" && typeof m.created_at === "string" ? (m as ChatMessage) : null;
}

function start() {
  let sb: ReturnType<typeof createClient>;
  try {
    sb = createClient();
  } catch {
    return;
  }
  let joined = false;
  let t = 0;
  // What was written between the first read and the start of the live line.
  const catchUp = async () => {
    if (!newest) return say({ kind: "again" });
    const { data, error } = await sb.from("chat_messages").select(MESSAGE_COLUMNS).gt("id", newest).order("id").limit(50);
    if (!live || error) return;
    for (const m of (data as ChatMessage[] | null) ?? []) say({ kind: "put", message: m, isNew: true });
  };
  const ch = sb
    .channel(`chat-feed-${Math.random().toString(36).slice(2)}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "chat_messages" }, (p) => {
      if (p.eventType === "DELETE") {
        const id = (p.old as { id?: number }).id;
        return say(typeof id === "number" ? { kind: "gone", id } : { kind: "again" });
      }
      const message = p.errors?.length ? null : wholeMessage(p.new);
      if (!message) return say({ kind: "again" });
      readUpTo([message.id]);
      say({ kind: "put", message, isNew: p.eventType === "INSERT" });
    })
    .subscribe((s) => {
      if (s !== "SUBSCRIBED") return;
      // The line was down for a moment and is back.
      if (joined) return say({ kind: "again" });
      joined = true;
      t = window.setTimeout(() => void catchUp(), 1500);
    });
  live = {
    ch,
    stop: () => {
      window.clearTimeout(t);
      void sb.removeChannel(ch);
    },
  };
}

export function listenToChat(f: (e: FeedEvent) => void): () => void {
  subs.add(f);
  if (!live) start();
  return () => {
    subs.delete(f);
    // A moment later: changing the channel stops one listener and starts the next.
    window.setTimeout(() => {
      if (subs.size || !live) return;
      live.stop();
      live = null;
      newest = 0;
    }, 1000);
  };
}

/** The list with this message in it: a new one in its place by time, a known one replaced. */
export function putMessage(list: ChatMessage[], m: ChatMessage): ChatMessage[] {
  if (list.some((x) => x.id === m.id)) return list.map((x) => (x.id === m.id ? m : x));
  // Older than what is loaded: it comes with "older messages".
  if (list.length && m.created_at < list[0].created_at) return list;
  const at = list.findIndex((x) => x.created_at > m.created_at);
  return at < 0 ? [...list, m] : [...list.slice(0, at), m, ...list.slice(at)];
}
export const dropMessage = (list: ChatMessage[], id: number): ChatMessage[] => (list.some((x) => x.id === id) ? list.filter((x) => x.id !== id) : list);
