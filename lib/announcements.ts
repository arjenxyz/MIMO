"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useMutedList } from "@/lib/mutes";

export const CHANNELS = [
  { id: "announcements", name: "announcements", kind: "news", topic: "News from MIMO, straight from the developer." },
  { id: "updates", name: "updates", kind: "news", topic: "What’s new on the site: new pages, fixes and small changes." },
  { id: "word-of-the-day", name: "word-of-the-day", kind: "news", topic: "One Oxford 3000 word every day, with its meaning, an example and how to say it." },
  { id: "support", name: "support", kind: "support", topic: "Ask the developer for help. Only you and Arjen see your tickets." },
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

/** True when there is a post this device hasn't seen, in a channel it hasn't muted. Quiet if the page can't be reached. */
export function useUnreadAnnouncements(): boolean {
  const [posts, setPosts] = useState<{ created_at: string; channel: string }[]>([]);
  const [seen, setSeen] = useState<string | null>(null);
  const muted = useMutedList();

  useEffect(() => {
    let sb: ReturnType<typeof createClient>;
    try {
      sb = createClient();
    } catch {
      return;
    }
    const readSeen = () => {
      try {
        setSeen(localStorage.getItem(SEEN_KEY));
      } catch {}
    };
    readSeen();
    void sb
      .from("announcements")
      .select("created_at,channel")
      .eq("hidden", false)
      .order("created_at", { ascending: false })
      .limit(30)
      .then(({ data }) => setPosts((data as { created_at: string; channel: string }[] | null) ?? []));
    const channel = sb
      .channel(`announcements-unread-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "announcements" }, (msg) => {
        const row = msg.new as { created_at?: string; channel?: string };
        if (row.created_at && row.channel) setPosts((p) => [{ created_at: row.created_at!, channel: row.channel! }, ...p].slice(0, 30));
      })
      .subscribe();
    window.addEventListener(SEEN_EVENT, readSeen);
    return () => {
      window.removeEventListener(SEEN_EVENT, readSeen);
      void sb.removeChannel(channel);
    };
  }, []);

  const latest = posts.find((p) => !muted.includes(p.channel))?.created_at ?? null;
  return Boolean(latest && (!seen || seen < latest));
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

/** Once per version per tab: lets the server post this version's note if it hasn't yet. */
export function useReleaseCheck() {
  useEffect(() => {
    const build = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";
    try {
      if (sessionStorage.getItem(CHECKED_KEY) === build) return;
    } catch {}
    const t = window.setTimeout(() => {
      void fetch("/api/release", { method: "POST", keepalive: true })
        .then((r) => {
          if (r.ok) sessionStorage.setItem(CHECKED_KEY, build);
        })
        .catch(() => {});
    }, 4000);
    return () => window.clearTimeout(t);
  }, []);
  // Once a day per tab: a backup for the morning schedule. The server posts only if today's word is due.
  useEffect(() => {
    const day = new Date().toISOString().slice(0, 10) + ":" + new Date().getUTCHours();
    try {
      if (sessionStorage.getItem(WORD_KEY) === day) return;
    } catch {}
    const t = window.setTimeout(() => {
      void fetch("/api/word-of-the-day", { method: "POST", keepalive: true })
        .then((r) => {
          if (r.ok) sessionStorage.setItem(WORD_KEY, day);
        })
        .catch(() => {});
    }, 6000);
    return () => window.clearTimeout(t);
  }, []);
}

const WORD_KEY = "mimo.wordChecked";
