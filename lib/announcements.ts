"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import { useMutedList } from "@/lib/mutes";
import { useQuiet } from "@/lib/quiet";

export const CHANNELS = [
  { id: "announcements", name: "announcements", kind: "news", topic: "News from MIMO, straight from the developer." },
  { id: "updates", name: "updates", kind: "news", topic: "What’s new on the site: new pages, fixes and small changes." },
  { id: "word-of-the-day", name: "word-of-the-day", kind: "news", topic: "One Oxford 3000 word every day, with its meaning, an example and how to say it." },
  { id: "system-logs", name: "system-logs", kind: "staff", topic: "Errors, checks and events. Only you can see this." },
  { id: "reports", name: "reports", kind: "staff", topic: "Problem reports and reported chat messages. Only you can see this." },
  { id: "suggestions", name: "suggestions", kind: "staff", topic: "Ideas from members. Only you can see this." },
  { id: "audit-log", name: "audit-log", kind: "staff", topic: "Everything done with the developer tools. Only you can see this." },
  { id: "tickets", name: "tickets", kind: "staff", topic: "Support tickets from members. Only you can see this." },
] as const;
/** Fixed channels plus chat channels the developer makes, so any slug. */
export type ChannelId = string;

export type Post = {
  id: number;
  channel: ChannelId;
  body: string;
  author_name: string;
  created_at: string;
  edited_at: string | null;
  hidden: boolean;
  /** Missing on rows from before the bot came. */
  author_kind?: "person" | "bot";
  embed?: unknown;
};

export const SEEN_KEY = "mimo.announcementsSeen";
export const SEEN_EVENT = "mimo:announcements-seen";

export function markSeen(at: string) {
  try {
    const old = localStorage.getItem(SEEN_KEY);
    if (!old || old < at) localStorage.setItem(SEEN_KEY, at);
  } catch {}
  window.dispatchEvent(new Event(SEEN_EVENT));
}

/** The newest posts, read once for the whole page: the menu and the header both ask. */
type Latest = { created_at: string; channel: string };
const NO_POSTS: Latest[] = [];
let newest = NO_POSTS;
let stopNewest: (() => void) | null = null;
const newestSubs = new Set<() => void>();
const putNewest = (next: Latest[]) => {
  newest = next;
  newestSubs.forEach((f) => f());
};
function startNewest(): (() => void) | null {
  let sb: ReturnType<typeof createClient>;
  try {
    sb = createClient();
  } catch {
    return null;
  }
  const read = () =>
    void sb
      .from("announcements")
      .select("created_at,channel")
      .eq("hidden", false)
      .order("created_at", { ascending: false })
      .limit(30)
      .then(({ data }) => data && putNewest(data as Latest[]));
  read();
  let joined = false;
  const channel = sb
    .channel(`announcements-unread-${Math.random().toString(36).slice(2)}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "announcements" }, (msg) => {
      const row = msg.new as Partial<Latest>;
      if (row.created_at && row.channel) putNewest([{ created_at: row.created_at, channel: row.channel }, ...newest].slice(0, 30));
    })
    .subscribe((s) => {
      if (s !== "SUBSCRIBED") return;
      if (joined) read();
      joined = true;
    });
  return () => void sb.removeChannel(channel);
}
const listenNewest = (f: () => void) => {
  newestSubs.add(f);
  stopNewest ??= startNewest();
  return () => {
    newestSubs.delete(f);
    // A moment later: a page change stops one listener and starts the next.
    window.setTimeout(() => {
      if (newestSubs.size) return;
      stopNewest?.();
      stopNewest = null;
    }, 1000);
  };
};

/** True when there is a post this device hasn't seen, in a channel it hasn't muted, outside quiet hours. Quiet if the page can't be reached. */
export function useUnreadAnnouncements(): boolean {
  const posts = useSyncExternalStore(listenNewest, () => newest, () => NO_POSTS);
  const [seen, setSeen] = useState<string | null>(null);
  const muted = useMutedList();
  const quiet = useQuiet().until !== null;

  useEffect(() => {
    const readSeen = () => {
      try {
        setSeen(localStorage.getItem(SEEN_KEY));
      } catch {}
    };
    readSeen();
    window.addEventListener(SEEN_EVENT, readSeen);
    return () => window.removeEventListener(SEEN_EVENT, readSeen);
  }, []);

  const latest = posts.find((p) => !muted.includes(p.channel))?.created_at ?? null;
  return Boolean(!quiet && latest && (!seen || seen < latest));
}

/** Plain text with web links made clickable; nothing else is read as markup. */
export function linkParts(text: string): { text: string; href?: string }[] {
  const out: { text: string; href?: string }[] = [];
  const re = /https?:\/\/[^\s<>"')]+[^\s<>"').,!?;:]/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index! > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: m[0], href: m[0] });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

const CHECKED_KEY = "mimo.releaseChecked";

/** The server is asked for this once per device: `key` remembers what is done. */
function knock(path: string, key: string, now: string, wait: number, done: (skipped: string | undefined) => string) {
  try {
    if (localStorage.getItem(key) === now) return;
  } catch {}
  const t = window.setTimeout(() => {
    // Another tab may have asked in the meantime.
    try {
      if (localStorage.getItem(key) === now) return;
    } catch {}
    void fetch(path, { method: "POST", keepalive: true })
      .then(async (r) => {
        if (r.ok) localStorage.setItem(key, done(((await r.json()) as { skipped?: string }).skipped));
      })
      .catch(() => {});
  }, wait);
  return () => window.clearTimeout(t);
}

export function useReleaseCheck() {
  // Once per version: lets the server post this version's note if it hasn't yet.
  useEffect(() => {
    const build = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";
    return knock("/api/release", CHECKED_KEY, build, 4000, () => build);
  }, []);
  // Once a day: a backup for the morning schedule. While the word isn't due yet, once an hour.
  useEffect(() => {
    const day = new Date().toISOString().slice(0, 10);
    const hour = `${day}:${new Date().getUTCHours()}`;
    try {
      if (localStorage.getItem(WORD_KEY) === day) return;
    } catch {}
    return knock("/api/word-of-the-day", WORD_KEY, hour, 6000, (skipped) => (skipped === "not yet" || skipped === "turned off" ? hour : day));
  }, []);
}

const WORD_KEY = "mimo.wordChecked";
