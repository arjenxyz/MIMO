"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useLearner } from "@/lib/store/LearnerProvider";
import { CHANNELS, linkParts, markSeen, type ChannelId, type Post } from "@/lib/announcements";
import { readEmbed, type ReleaseEmbed } from "@/lib/releases";
import { readWordEmbed, type WordEmbed } from "@/lib/wordOfDay";
import { SpeakButton } from "../ui/SpeakButton";
import { speak } from "@/lib/speak";
import { Icon } from "../ui/Icon";
import { Mark } from "../ui/Mark";
import { Avatar as UserPicture, userName } from "../ui/Avatar";
import { useLoginModal } from "../ui/LoginModalProvider";
import { ConfirmModal } from "../ui/Modal";
import { ColumnHead, Drawer, MemberList, ProfileCard, SectionLabel, type Member, type RoleTag } from "./Members";
import { CommunitySettingsSheet, RolePicker, type SettingsTab } from "./Manage";
import { useMutedChannels } from "@/lib/mutes";
import { guestIdentity } from "@/lib/presence";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { WATCH_CHANNEL, readCode } from "@/lib/watch";
import { useWatch } from "@/lib/watchRoom";
import { useParties } from "@/lib/watchParty";
import { WatchRoomView } from "./Watch";
import { JoinPartyModal, NewPartyModal, PartyNav, PartyRoom } from "./Party";
import { QuickSwitch } from "./QuickSwitch";
import { anyModalOpen } from "../ui/Modal";
import { ChatRoom, ChatSignIn, NotificationBell, useChatAccounts, type ChatFocus } from "./Chat";
import { powers, topRole } from "@/lib/chat";
import { useChatUnread } from "@/lib/chatUnread";
import { useCommunity } from "@/lib/community";
import { useOnline } from "@/lib/presence";
import { StaffFeed, Tickets, isStaffChannel } from "./Staff";
import { BotAvatar } from "./BotAvatar";
import { VoiceBar, VoiceNav, useVoiceListeners } from "./Voice";
import { joinLofi, useLofi } from "@/lib/voice/lofi";

const pen = { fill: "none", stroke: "currentColor", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const line = { stroke: "currentColor", strokeWidth: 2.5, strokeLinejoin: "round" } as const;

/** A megaphone with two speech bubbles, in MIMO's pen style. */
function WelcomeArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 130" className={`text-ink ${className}`} aria-hidden="true">
      <path className="fill-soft" d="M30 50c10-34 70-46 118-38 44 7 74 34 66 66-8 34-56 50-106 46-54-4-92-34-78-74Z" />
      <g className="tb-bob">
        <path className="fill-hl" {...line} d="M46 62v22l16 2 44 22V40L62 60Z" />
        <path className="fill-paper" {...line} d="M38 60h10v26H38a4 4 0 0 1-4-4V64a4 4 0 0 1 4-4Z" />
        <path {...pen} d="M58 86l6 20h10l-4-19" />
        <path {...pen} className="stroke-co" d="M118 56q8 18 0 34M128 48q14 26 0 50" />
      </g>
      <g className="tb-bob" style={{ animationDelay: "500ms" }}>
        <path className="fill-co" {...line} d="M146 14h56a8 8 0 0 1 8 8v20a8 8 0 0 1-8 8h-36l-12 10v-10h-8a8 8 0 0 1-8-8V22a8 8 0 0 1 8-8Z" />
        <path stroke="white" strokeWidth="2.5" strokeLinecap="round" d="M154 28h40M154 37h26" />
      </g>
      <g className="tb-bob" style={{ animationDelay: "1000ms" }}>
        <path className="fill-paper" {...line} d="M152 72h46a8 8 0 0 1 8 8v16a8 8 0 0 1-8 8h-8v9l-10-9h-28a8 8 0 0 1-8-8V80a8 8 0 0 1 8-8Z" />
        <path {...pen} className="stroke-line" d="M160 84h32M160 92h20" />
      </g>
    </svg>
  );
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
function dayLabel(d: Date) {
  const now = new Date();
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (sameDay(d, now)) return "today";
  if (sameDay(d, y)) return "yesterday";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: d.getFullYear() === now.getFullYear() ? undefined : "numeric" });
}
const timeLabel = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

function Body({ text }: { text: string }) {
  return (
    <p className="whitespace-pre-wrap break-words text-[16px] leading-relaxed text-ink">
      {linkParts(text).map((p, i) =>
        p.href ? (
          <a key={i} href={p.href} target="_blank" rel="noopener noreferrer nofollow" className="text-co underline decoration-co/40 underline-offset-2 hover:decoration-co">
            {p.text}
          </a>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </p>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <span
      className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-hl font-serif text-[17px] font-bold uppercase text-ink md:h-10 md:w-10 md:text-[19px]"
      aria-hidden="true"
    >
      {Array.from(name)[0] ?? "?"}
    </span>
  );
}

type PanelTab = "members" | "search" | "pinned";

/**
 * The right-hand panel. In a chat channel it has three tabs: Members, Search and Pinned.
 * Search and Pinned are drawn into it by the chat room, which holds their data.
 */
function SidePanel({
  tabs,
  tab,
  setTab,
  pins,
  target,
  children,
}: {
  tabs: boolean;
  tab: PanelTab;
  setTab: (t: PanelTab) => void;
  pins: number;
  target: (el: HTMLDivElement | null) => void;
  children: React.ReactNode;
}) {
  if (!tabs) return <>{children}</>;
  const list: { id: PanelTab; label: string; icon: "users" | "search" | "pin" }[] = [
    { id: "members", label: "Members", icon: "users" },
    { id: "search", label: "Search", icon: "search" },
    { id: "pinned", label: pins ? `Pinned (${pins})` : "Pinned", icon: "pin" },
  ];
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div role="tablist" aria-label="Side panel" className="mt-3 grid shrink-0 grid-cols-3 gap-1 rounded-2xl bg-ink/[0.05] p-1 md:mt-3.5">
        {list.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`tap flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[12.5px] font-semibold leading-none ${
              tab === t.id ? "bg-paper text-ink shadow-[0_1px_3px_rgb(var(--ink)/0.12)]" : "text-mute hover:text-ink"
            }`}
          >
            <Icon name={t.icon} size={17} className="shrink-0" />
            <span className="truncate">{t.label}</span>
          </button>
        ))}
      </div>
      {tab === "members" ? children : <div ref={target} role="tabpanel" aria-label={tab === "search" ? "Search" : "Pinned messages"} className="min-h-0 flex-1 overflow-y-auto pt-3" />}
    </div>
  );
}

/** A release card, like a chat app's embed: a coloured edge, a title and short lines. */
function ReleaseCard({ e }: { e: ReleaseEmbed }) {
  return (
    <div className="mt-1.5 max-w-[560px] overflow-hidden rounded-lg bg-soft">
      <div className="flex">
        <span className="w-1 shrink-0 bg-co" aria-hidden="true" />
        <div className="min-w-0 flex-1 px-3.5 py-3 md:px-4">
          <p className="flex items-center gap-2 font-hand text-[16px] leading-none text-co">
            <Icon name="bolt" size={15} />
            new update{e.version ? ` · ${e.version}` : ""}
          </p>
          <h3 className="headword mt-1.5 text-[19px] leading-tight md:text-[21px]">
            {e.title}
          </h3>
          {e.summary && <p className="mt-1.5 text-[15px] leading-relaxed">{e.summary}</p>}
          {e.points.length > 0 && (
            <ul className="mt-2 flex flex-col gap-1.5">
              {e.points.map((pt, i) => (
                <li key={i} className="flex gap-2 text-[14.5px] leading-snug">
                  <svg viewBox="0 0 20 20" className="mt-[3px] h-4 w-4 shrink-0 text-co" aria-hidden="true">
                    <path d="M3.5 10.5l4 4 9-9.5" {...pen} strokeWidth={2.6} />
                  </svg>
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

/** The word of the day, like a dictionary card: the word and how to say it, then what it means and how to use it. */
function WordCard({ e }: { e: WordEmbed }) {
  return (
    <div className="mt-1.5 max-w-[560px] overflow-hidden rounded-lg bg-soft">
      <div className="flex">
        <span className="w-1 shrink-0 bg-hl" aria-hidden="true" />
        <div className="min-w-0 flex-1 px-3.5 py-3 md:px-4">
          <p className="flex items-center gap-2 font-hand text-[16px] leading-none text-co">
            <Icon name="cards" size={15} />
            word of the day
          </p>
          <div className="mt-2 flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <h3 className="headword text-[26px] leading-none md:text-[30px]">
                <Link href={`/w/${encodeURIComponent(e.word)}`} className="hover:underline">
                  {e.word}
                </Link>
              </h3>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-mute">
                {e.ipa && <span className="font-mono text-[13.5px] text-ink">{e.ipa}</span>}
                {e.pos && <span className="italic">{e.pos}</span>}
                {e.cefr && <span className="rounded-md bg-paper px-1.5 text-[12px] font-semibold not-italic text-ink">{e.cefr}</span>}
              </p>
            </div>
            <SpeakButton text={e.word} label={`Listen to ${e.word}`} />
          </div>
          {e.meaning && <p className="mt-3 text-[15px] leading-relaxed">{e.meaning}</p>}
          {e.meaning_tr && <p className="mt-0.5 text-[14px] leading-snug text-mute">{e.meaning_tr}</p>}
          {e.example && (
            <div className="mt-3 flex items-start gap-2 rounded-lg bg-paper px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-[14.5px] leading-snug">“{e.example}”</p>
                {e.example_tr && <p className="mt-1 text-[13.5px] leading-snug text-mute">{e.example_tr}</p>}
              </div>
              <button type="button" onClick={() => void speak(e.example)} aria-label="Listen to the example" className="tap -mr-1 grid h-9 w-9 shrink-0 place-items-center rounded-full text-co hover:bg-soft">
                <Icon name="sound" size={18} />
              </button>
            </div>
          )}
          {(e.collocations.length > 0 || e.forms.length > 0 || e.synonyms.length > 0) && (
            <dl className="mt-3 flex flex-col gap-1.5 text-[14px] leading-snug">
              {e.collocations.length > 0 && (
                <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
                  <dt className="font-semibold">Use it like this:</dt>
                  {e.collocations.map((c) => (
                    <dd key={c} className="rounded-md bg-paper px-1.5 py-0.5">{c}</dd>
                  ))}
                </div>
              )}
              {e.forms.length > 0 && (
                <div className="flex flex-wrap gap-x-1.5">
                  <dt className="font-semibold">Other forms:</dt>
                  <dd>{e.forms.join(", ")}</dd>
                </div>
              )}
              {e.synonyms.length > 0 && (
                <div className="flex flex-wrap gap-x-1.5">
                  <dt className="font-semibold">Similar words:</dt>
                  <dd>{e.synonyms.join(", ")}</dd>
                </div>
              )}
            </dl>
          )}
        </div>
      </div>
    </div>
  );
}

type Draft = { id: number; body: string } | null;

export default function AnnouncementsPage() {
  const { developer, user, authKnown, settings } = useLearner();
  const { openLogin } = useLoginModal();
  const me = settings.name ?? (userName(user)?.split(/\s+/)[0] || (user?.email ?? "").split("@")[0]);
  const [channel, setChannel] = useState<ChannelId>("announcements");
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [editing, setEditing] = useState<Draft>(null);
  const [removing, setRemoving] = useState<Post | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [left, setLeft] = useState(false);
  const [right, setRight] = useState(false);
  const [picked, setPicked] = useState<Member | null>(null);
  const [sheet, setSheet] = useState<{ tab: SettingsTab; edit?: string } | null>(null);
  const reloadCommunity = useRef<() => void>(() => {});
  const closeSheet = useCallback(() => {
    setSheet(null);
    reloadCommunity.current();
  }, []);
  const closeLeft = useCallback(() => setLeft(false), []);
  const closeRight = useCallback(() => setRight(false), []);
  // The side panel: who's here, and for a chat channel also search and pinned messages.
  const [panelTab, setPanelTab] = useState<PanelTab>("members");
  const [deskPanel, setDeskPanel] = useState<HTMLDivElement | null>(null);
  const [drawerPanel, setDrawerPanel] = useState<HTMLDivElement | null>(null);
  const [pinCount, setPinCount] = useState(0);
  const closePicked = useCallback(() => setPicked(null), []);
  const [focus, setFocus] = useState<ChatFocus>(null);
  const clearFocus = useCallback(() => setFocus(null), []);
  // A member's watch room stands in the place of the channel.
  const [room, setRoom] = useState<string | null>(null);
  const goTo = useCallback((c: ChannelId, id: number, thread: number | null) => {
    setRoom(null);
    setChannel(c);
    setFocus({ id, thread });
  }, []);
  const community = useCommunity();
  const mutes = useMutedChannels(user?.id ?? null);
  reloadCommunity.current = community.reload;
  const staffChannel = isStaffChannel(channel);
  const [openTicket, setOpenTicket] = useState<number | null>(null);
  const ticketOpened = useCallback(() => setOpenTicket(null), []);
  // News first, then the chat channels from the database, and Staff for the developer.
  // (Support tickets and direct messages were taken out; their tables and data are kept.)
  type NavChannel = { id: string; name: string; kind: "news" | "chat" | "staff"; topic: string };
  const visible = useMemo<NavChannel[]>(
    () => [
      ...CHANNELS.filter((c) => c.kind === "news"),
      ...(community.channels ?? []).map((c) => ({ id: c.id, name: c.name, kind: "chat" as const, topic: c.topic })),
      ...(developer ? CHANNELS.filter((c) => c.kind === "staff") : []),
    ],
    [community.channels, developer],
  );
  const chat = Boolean(community.channels?.some((c) => c.id === channel));
  const can = powers(user?.id ?? null, developer, community.roles, community.given);
  // A channel only one role may write in: say so in one short line instead of the message box.
  const writeRole = community.channels?.find((c) => c.id === channel)?.write_role ?? null;
  const writeNote =
    writeRole !== null && !developer && !community.given.some((g) => g.user_id === user?.id && g.role_id === writeRole)
      ? `Only ${community.roles.find((r) => r.id === writeRole)?.name ?? "some members"} can write here.`
      : null;
  const tagOf = useCallback(
    (m: Member): RoleTag => {
      if (m.role !== "verified") return null;
      const r = topRole(m.key, community.roles, community.given);
      return r ? { name: r.name, color: r.color } : null;
    },
    [community.roles, community.given],
  );
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const c = q.get("c");
    if (!c || ["dm", "direct-messages", "support", "lofi-lounge"].includes(c) || !/^[a-z0-9-]{2,30}$/.test(c)) return;
    setChannel(c);
    // A copied link opens its message.
    const num = (k: string) => (/^\d{1,15}$/.test(q.get(k) ?? "") ? Number(q.get(k)) : null);
    const m = num("m");
    if (m) setFocus({ id: m, thread: num("t") });
  }, []);
  // A staff channel is never left open on a device that isn't the developer's.
  useEffect(() => {
    if (authKnown && !developer && isStaffChannel(channel)) setChannel("announcements");
  }, [authKnown, developer, channel]);
  const accounts = useChatAccounts(Boolean(user));
  // The watch room: its channel shows a video next to the chat.
  const inWatch = channel === WATCH_CHANNEL && chat && Boolean(user);
  const [watching, setWatching] = useState(false);
  const watch = useWatch(user?.id ?? null, Boolean(community.channels?.some((c) => c.id === WATCH_CHANNEL)), watching);
  const roomsOpen = Boolean(user && community.channels?.some((c) => c.id === WATCH_CHANNEL));
  const { parties, loaded: partiesLoaded, reload: reloadParties } = useParties(roomsOpen ? user!.id : null);
  const party = parties.find((p) => p.id === room) ?? null;
  const invited = parties.filter((p) => p.mine === "invited" && p.id !== room);
  const [making, setMaking] = useState(false);
  const [partyNote, setPartyNote] = useState<string | null>(null);
  // Joining with a code: typed here, or from an invite link (?room=CODE).
  const [joinCode, setJoinCode] = useState<string | null>(null);
  const [linkCode, setLinkCode] = useState<string | null>(null);
  useEffect(() => {
    const code = readCode(new URLSearchParams(window.location.search).get("room") ?? "");
    if (code) setLinkCode(code);
  }, []);
  useEffect(() => {
    if (!linkCode || !authKnown) return;
    if (!user) {
      setLinkCode(null);
      openLogin(`/announcements?room=${linkCode}`);
    } else if (roomsOpen) {
      setLinkCode(null);
      setJoinCode(linkCode);
      // A reload must not ask again.
      window.history.replaceState(window.history.state, "", "/announcements");
    }
  }, [linkCode, authKnown, user, roomsOpen, openLogin]);
  const openParty = useCallback((id: string) => {
    setPartyNote(null);
    setRoom(id);
    setLeft(false);
  }, []);
  // The room admin left, or took this member out.
  const wasIn = useRef<{ id: string; name: string } | null>(null);
  useEffect(() => {
    if (party) wasIn.current = { id: party.id, name: party.name };
    else if (room && partiesLoaded && wasIn.current?.id === room) {
      setPartyNote(`“${wasIn.current.name}” is closed for you now.`);
      setRoom(null);
      setChannel(WATCH_CHANNEL);
    }
  }, [party, room, partiesLoaded]);
  useEffect(() => {
    if (!partyNote || room) return;
    const t = window.setTimeout(() => setPartyNote(null), 8000);
    return () => window.clearTimeout(t);
  }, [partyNote, room]);
  const online = useOnline();
  // A name in the chat opens the same card as the member list.
  const showProfile = useCallback(
    (id: string) => {
      const a = accounts.find((x) => x.id === id);
      if (!a) return;
      setPicked({ key: a.id, name: a.developer ? "Arjen" : a.name, pic: a.avatar, role: a.developer ? "developer" : "verified", joined: a.joined, online: online.some((o) => o.k === a.id), you: a.id === user?.id });
    },
    [accounts, online, user?.id],
  );
  const [guestKey, setGuestKey] = useState<string | null>(null);
  useEffect(() => {
    if (authKnown && !user) setGuestKey(guestIdentity().id);
  }, [authKnown, user]);
  const myKey = user?.id ?? guestKey;
  const live = useRef<RealtimeChannel | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const info: NavChannel = visible.find((c) => c.id === channel) ?? { id: channel, name: channel, kind: "chat", topic: "" };
  // The lofi voice channel: a tap on it starts the music where you are. It keeps playing on other MIMO pages.
  const lofi = useLofi();
  const listeners = useVoiceListeners();
  const openVoice = useCallback(() => {
    if (!lofi.on) joinLofi();
  }, [lofi.on]);

  const load = useCallback(async () => {
    let sb: ReturnType<typeof createClient>;
    try {
      sb = createClient();
    } catch {
      setPosts([]);
      return;
    }
    const { data, error } = await sb
      .from("announcements")
      .select("id,channel,body,author_name,author_kind,embed,created_at,edited_at,hidden")
      .order("created_at", { ascending: true })
      .limit(300);
    if (error) {
      setPosts([]);
      setProblem("Announcements can’t be loaded right now.");
      return;
    }
    setProblem(null);
    setPosts((data as Post[]) ?? []);
  }, []);

  useEffect(() => {
    void load();
    let sb: ReturnType<typeof createClient>;
    try {
      sb = createClient();
    } catch {
      return;
    }
    const ch = sb
      .channel(`announcements-page-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "announcements" }, () => void load())
      .subscribe();
    // A hidden or deleted post is no longer readable, so the database can't tell other pages.
    // The developer's page says it out loud instead, and every open page reloads.
    const news = sb
      .channel("mimo-news")
      .on("broadcast", { event: "refresh" }, () => void load())
      .subscribe();
    live.current = news;
    const back = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", back);
    return () => {
      document.removeEventListener("visibilitychange", back);
      live.current = null;
      void sb.removeChannel(ch);
      void sb.removeChannel(news);
    };
  }, [load]);

  const shown = useMemo(() => (posts ?? []).filter((p) => p.channel === channel && (developer || !p.hidden)), [posts, channel, developer]);
  const chatIds = useMemo(() => (community.channels ?? []).map((c) => c.id), [community.channels]);
  const chatUnread = useChatUnread(user?.id ?? null, chatIds);
  const unread = useMemo(() => {
    const out: Partial<Record<ChannelId, number>> = {};
    let seen: string | null = null;
    try {
      seen = localStorage.getItem("mimo.announcementsSeen");
    } catch {}
    for (const p of posts ?? []) if (!p.hidden && (!seen || p.created_at > seen) && p.channel !== channel && !mutes.muted.includes(p.channel)) out[p.channel] = (out[p.channel] ?? 0) + 1;
    for (const [c, n] of Object.entries(chatUnread)) if (c !== channel && !mutes.muted.includes(c)) out[c] = n;
    return out;
  }, [posts, channel, mutes.muted, chatUnread]);

  // Ctrl+K jumps to a channel; Alt+Up and Alt+Down go through them.
  const [jump, setJump] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (anyModalOpen()) return;
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setJump(true);
      } else if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        const i = visible.findIndex((c) => c.id === channel);
        if (i < 0) return;
        e.preventDefault();
        setRoom(null);
        setChannel(visible[(i + (e.key === "ArrowUp" ? -1 : 1) + visible.length) % visible.length].id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, channel]);

  // Reading the page marks everything up to the newest post as seen, and keeps the newest in view.
  useEffect(() => {
    const newest = (posts ?? []).filter((p) => !p.hidden).at(-1);
    if (newest) markSeen(newest.created_at);
    end.current?.scrollIntoView({ block: "end", inline: "nearest" });
  }, [posts, channel]);

  async function send() {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    const { error } = await createClient().rpc("post_announcement", { p_channel: channel, p_body: body });
    setSending(false);
    if (error) {
      setProblem(error.message === "not allowed" ? "Only the developer account can post here." : "It didn’t send. Try again.");
      return;
    }
    setText("");
    void load();
  }

  async function saveEdit() {
    if (!editing || !editing.body.trim()) return;
    const { error } = await createClient().rpc("edit_announcement", { p_id: editing.id, p_body: editing.body });
    if (error) return setProblem("The change didn’t save. Try again.");
    setEditing(null);
    void load();
  }

  function tellEveryone() {
    void live.current?.send({ type: "broadcast", event: "refresh", payload: {} });
  }

  async function setHidden(p: Post, hidden: boolean) {
    const { error } = await createClient().rpc("hide_announcement", { p_id: p.id, p_hidden: hidden });
    if (error) return setProblem("That didn’t work. Try again.");
    setProblem(null);
    setPosts((all) => all?.map((x) => (x.id === p.id ? { ...x, hidden } : x)) ?? all);
    tellEveryone();
    void load();
  }

  async function remove(p: Post) {
    setDeleting(true);
    const { error } = await createClient().rpc("delete_announcement", { p_id: p.id });
    setDeleting(false);
    setRemoving(null);
    if (error) return setProblem("The message wasn’t deleted. Try again.");
    setProblem(null);
    setPosts((all) => all?.filter((x) => x.id !== p.id) ?? all);
    tellEveryone();
    void load();
  }

  // Auto-size the box as the message grows.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [text]);

  // The channel column: beside the chat on a wide screen, in the left menu on a phone.
  const column = (
    <>
      <ColumnHead>
        <Link href="/" className="tap -ml-2 flex min-h-[40px] items-center gap-2 rounded-lg px-2 text-[15px] font-semibold text-ink hover:bg-ink/[0.05] hover:text-co">
          <Icon name="back" size={19} />
          Back to MIMO
        </Link>
      </ColumnHead>
      <div className="flex items-center gap-2.5 rounded-xl bg-paper px-3 py-2.5 shadow-[0_1px_2px_rgb(var(--ink)/0.06)]">
        <Mark size={30} className="-rotate-3 rounded-[8px]" />
        <span className="min-w-0">
          <span className="block font-serif text-[19px] font-bold leading-none">mimo</span>
          <span className="mt-0.5 block font-hand text-[15px] leading-none text-co">news & updates</span>
        </span>
        {developer && (
          <button
            type="button"
            onClick={() => {
              setSheet({ tab: "channels" });
              setLeft(false);
            }}
            aria-label="Community settings"
            title="Community settings"
            className="tap ml-auto grid h-9 w-9 shrink-0 place-items-center rounded-lg text-mute hover:bg-soft hover:text-ink"
          >
            <Icon name="settings" size={18} />
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={() => {
          setLeft(false);
          setJump(true);
        }}
        className="tap mt-3 flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl bg-ink/[0.05] px-3 text-left text-[14.5px] text-mute hover:bg-ink/[0.08] hover:text-ink"
      >
        <Icon name="search" size={16} className="shrink-0" />
        <span className="flex-1">Jump to…</span>
        <kbd className="hidden rounded-md bg-paper px-1.5 font-sans text-[12px] font-semibold md:inline">Ctrl K</kbd>
      </button>
      <nav aria-label="Channels" className="-mx-1 mt-4 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-1 pb-3">
        {visible.map((c, i) => {
          const group = (k: string) => (k === "news" ? "News" : k === "staff" ? "Staff" : "Community");
          const head = i === 0 || group(c.kind) !== group(visible[i - 1].kind) ? group(c.kind) : null;
          const on = c.id === channel && !room;
          const n = unread[c.id] ?? 0;
          return (
            <div key={c.id} className="contents">
            {head && (
              <div className={`flex items-center ${i ? "mt-4" : ""}`}>
                <div className="min-w-0 flex-1">
                  <SectionLabel>{head}</SectionLabel>
                </div>
                {developer && head === "Community" && (
                  <button
                    type="button"
                    onClick={() => {
                      setSheet({ tab: "channels", edit: "new" });
                      setLeft(false);
                    }}
                    aria-label="Make a channel"
                    title="Make a channel"
                    className="tap mr-1 grid h-8 w-8 place-items-center rounded-lg text-mute hover:bg-ink/[0.05] hover:text-ink"
                  >
                    <Icon name="plus" size={16} />
                  </button>
                )}
              </div>
            )}
            <div className="group relative">
            <button
              type="button"
              onClick={() => {
                setRoom(null);
                setChannel(c.id);
                setLeft(false);
              }}
              aria-current={on ? "page" : undefined}
              className={`tap flex min-h-[44px] w-full items-center gap-1.5 rounded-xl px-3 text-left text-[15px] ${on ? "bg-ink/[0.07] font-semibold text-ink" : n > 0 ? "font-semibold text-ink hover:bg-ink/[0.04]" : "text-mute hover:bg-ink/[0.04] hover:text-ink"}`}
            >
              <Icon name={c.id === WATCH_CHANNEL ? "play" : "hash"} size={17} />
              <span className={`min-w-0 flex-1 truncate ${mutes.isMuted(c.id) && !on ? "opacity-60" : ""}`}>{c.name}</span>
              {c.id === WATCH_CHANNEL && watch.current && (
                <span className="flex shrink-0 items-center gap-1 text-[12.5px] font-semibold text-ok">
                  <span className="h-2 w-2 rounded-full bg-ok" aria-hidden="true" />
                  {watch.watchers.length ? `${watch.watchers.length} watching` : watch.room?.playing ? "on now" : "paused"}
                </span>
              )}
              {mutes.isMuted(c.id) && <Icon name="bellOff" size={14} className="shrink-0 text-mute" />}
              {c.kind !== "news" && c.kind !== "staff" && authKnown && !user && <Icon name="lock" size={14} className="text-mute" />}
              {n > 0 && <span className="rounded-full bg-co px-1.5 text-[12px] font-semibold tabular-nums text-white">{n > 99 ? "99+" : n}</span>}
              {developer && c.kind === "chat" && <span className="w-7 shrink-0" aria-hidden="true" />}
            </button>
            {developer && c.kind === "chat" && (
              <button
                type="button"
                onClick={() => {
                  setSheet({ tab: "channels", edit: c.id });
                  setLeft(false);
                }}
                aria-label={`Edit #${c.name}`}
                title={`Edit #${c.name}`}
                className={`tap absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-mute hover:bg-ink/[0.06] hover:text-ink focus:opacity-100 ${on ? "opacity-100" : "opacity-0 group-hover:opacity-100 max-lg:opacity-100"}`}
              >
                <Icon name="settings" size={15} />
              </button>
            )}
            </div>
            </div>
          );
        })}
        {roomsOpen && (
          <PartyNav
            parties={parties}
            me={user!.id}
            accounts={accounts}
            open={room}
            onOpen={openParty}
            onNew={() => {
              setLeft(false);
              setMaking(true);
            }}
            onCode={() => {
              setLeft(false);
              setJoinCode("");
            }}
          />
        )}
        <div className="mt-4">
          <SectionLabel>Voice</SectionLabel>
        </div>
        <VoiceNav on={lofi.on} listeners={listeners} onOpen={openVoice} />
      </nav>
      <VoiceBar />
      {/* Who you are, like the bottom of a chat app's channel list. */}
      <div className="-mx-4 -mb-4 flex shrink-0 items-center gap-1 bg-ink/[0.035] px-3 py-2.5">
        {!authKnown ? null : user ? (
          <Link href="/account" className="tap flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2 hover:bg-soft">
            <UserPicture user={user} size={30} />
            <span className="min-w-0 truncate text-[15px] font-medium">{me}</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => openLogin("/announcements")}
            className="tap flex min-h-[44px] flex-1 items-center gap-2 rounded-xl px-2 text-[15px] font-semibold text-co hover:bg-soft"
          >
            <Icon name="user" size={20} />
            Sign in
          </button>
        )}
        <Link href="/settings" aria-label="Settings" title="Settings" className="tap grid h-11 w-11 shrink-0 place-items-center rounded-xl text-ink hover:bg-soft hover:text-co">
          <Icon name="settings" size={20} />
        </Link>
      </div>
    </>
  );

  return (
    <div
      lang="en"
      className="-mx-4 -mb-[calc(2.5rem+env(safe-area-inset-bottom))] -mt-5 flex h-[100dvh] flex-col md:m-0 md:h-[100dvh] md:flex-row"
    >
      {/* The server and its channels, like a chat app, drawn like the rest of MIMO. */}
      <aside className="hidden w-[264px] shrink-0 flex-col bg-[rgb(247_248_252)] px-4 pb-4 md:flex">{column}</aside>

      {party && user ? (
        <PartyRoom
          key={party.id}
          party={party}
          me={user.id}
          accounts={accounts}
          mod={can.moderate}
          notice={partyNote}
          onMenu={() => setLeft(true)}
          onLeft={() => {
            wasIn.current = null;
            setRoom(null);
            setChannel(WATCH_CHANNEL);
          }}
          reload={reloadParties}
        />
      ) : (
      <section aria-label={`#${info.name}`} className="flex min-h-0 min-w-0 flex-1 flex-col bg-paper">
        <header className="relative z-[1] flex h-14 shrink-0 items-center gap-1 bg-paper/95 shadow-[0_1px_0_rgb(var(--ink)/0.06),0_2px_6px_rgb(var(--ink)/0.03)] px-2 pt-[env(safe-area-inset-top)] md:h-[64px] md:gap-2 md:px-6 md:pt-0">
          <button type="button" onClick={() => setLeft(true)} aria-label="Channels" className="tap relative grid h-11 w-11 place-items-center rounded-full hover:bg-soft md:hidden">
            <Icon name="menu" />
            {(Object.values(unread).some(Boolean) || invited.length > 0) && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-co" aria-hidden="true" />}
          </button>
          <Icon name={inWatch ? "play" : "hash"} size={20} className="shrink-0 text-co" />
          <h1 className="min-w-0 truncate text-[16px] font-bold">{info.name}</h1>
          <span className="mx-1 hidden h-5 w-[2px] shrink-0 rounded-full bg-line md:block" aria-hidden="true" />
          <span className="hidden min-w-0 flex-1 truncate text-[14px] text-mute md:inline">{info.topic}</span>
          <span className="ml-auto" />
          {(info.kind === "news" || info.kind === "chat") && (
            <button
              type="button"
              onClick={() => void mutes.toggle(channel)}
              aria-pressed={mutes.isMuted(channel)}
              aria-label={mutes.isMuted(channel) ? `Unmute #${info.name}` : `Mute #${info.name}`}
              title={mutes.isMuted(channel) ? "Unmute channel" : "Mute channel"}
              className={`tap inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-full px-2.5 text-[14px] font-semibold md:h-9 md:px-3 ${mutes.isMuted(channel) ? "bg-co/10 text-co" : "text-mute hover:bg-soft hover:text-ink"}`}
            >
              <Icon name="bellOff" size={18} />
              <span className="hidden md:inline">{mutes.isMuted(channel) ? "Muted" : "Mute"}</span>
            </button>
          )}
          {user && (
            <NotificationBell
              me={user.id}
              onGo={goTo}
              staff={developer}
              onTicket={(id) => {
                setChannel("tickets");
                setOpenTicket(id);
              }}
            />
          )}
          <button
            type="button"
            onClick={() => setRight(true)}
            aria-label="Members"
            title="Members"
            className={`tap grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-soft ${inWatch ? "" : "lg:hidden"}`}
          >
            <Icon name="users" />
          </button>
        </header>

        {!room && partyNote && (
          <p role="status" className="mx-3 mt-2 shrink-0 rounded-xl bg-soft px-3 py-2 text-[14.5px]">
            {partyNote}
          </p>
        )}
        {invited[0] && (
          <div role="status" className="mx-3 mt-2 flex shrink-0 flex-wrap items-center gap-2 rounded-xl bg-hl/60 px-3 py-1.5 text-[14.5px]">
            <span className="min-w-0 flex-1">
              <strong>{accounts.find((a) => a.id === invited[0].owner_id)?.name ?? "A member"}</strong> invites you to watch together: “{invited[0].name}”
            </span>
            <button type="button" onClick={() => openParty(invited[0].id)} className="press tap min-h-[40px] rounded-lg bg-co px-3 font-semibold text-white">
              Look
            </button>
          </div>
        )}
        {staffChannel ? (
          !developer ? null : channel === "tickets" ? (
            <Tickets me={user?.id ?? ""} staff open={openTicket} onOpened={ticketOpened} />
          ) : (
            <StaffFeed key={channel} channel={channel} />
          )
        ) : chat ? (
          user ? (
            (() => {
              const talk = (
                <ChatRoom
                  key={channel}
                  channel={channel}
                  name={info.name}
                  topic={info.topic}
                  me={user.id}
                  can={can}
                  roles={community.roles}
                  given={community.given}
                  welcome={channel === "general" ? community.settings.welcome : ""}
                  readOnly={writeNote}
                  onProfile={showProfile}
                  focus={focus}
                  onFocused={clearFocus}
                  panelTab={panelTab}
                  panelEl={right ? drawerPanel : deskPanel}
                  onPanelPick={closeRight}
                  onPinCount={setPinCount}
                  onGo={goTo}
                  narrow={inWatch}
                  showTyping={(community.channels?.find((c) => c.id === channel)?.read_role ?? null) === null}
                />
              );
              return inWatch ? (
                <WatchRoomView w={watch} me={user.id} host={can.moderate} accounts={accounts} watching={watching} setWatching={setWatching}>
                  {talk}
                </WatchRoomView>
              ) : (
                talk
              );
            })()
          ) : authKnown ? (
            <ChatSignIn name={info.name} onSignIn={() => openLogin(`/announcements?c=${channel}`)} />
          ) : (
            <p className="px-6 py-6 text-[15px] text-mute">Loading…</p>
          )
        ) : (
        <>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3 md:px-6 md:pb-4">
          {/* The start of the channel. */}
          <div className="flex flex-col items-start gap-1.5 pb-2 pt-5 md:pt-7">
            <WelcomeArt className="w-[130px] md:w-[180px]" />
            <h2 className="headword mt-1 text-[23px] leading-tight md:mt-2 md:text-[28px]">
              Welcome to <span className="whitespace-nowrap bg-[linear-gradient(transparent_60%,rgb(var(--hl))_60%,rgb(var(--hl))_92%,transparent_92%)] px-1">#{info.name}</span>
            </h2>
            <p className="text-[14px] text-mute md:text-[15px]">{info.topic}</p>
          </div>

          {problem && (
            <p role="status" className="mb-3 rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad">
              {problem}
            </p>
          )}

          {posts === null ? (
            <p className="py-6 text-[15px] text-mute">Loading…</p>
          ) : shown.length === 0 ? (
            <p className="py-6 font-hand text-[20px] text-mute">nothing here yet. come back soon!</p>
          ) : (
            <ol className="flex flex-col">
              {shown.map((p, i) => {
                const at = new Date(p.created_at);
                const prev = shown[i - 1];
                const prevAt = prev ? new Date(prev.created_at) : null;
                const newDay = !prevAt || !sameDay(at, prevAt);
                const grouped = !newDay && prev && prev.author_name === p.author_name && prev.author_kind === p.author_kind && at.getTime() - prevAt!.getTime() < 7 * 60_000;
                return (
                  <li key={p.id}>
                    {newDay && (
                      <div className="my-4 flex items-center gap-3 md:my-5" role="separator" aria-label={dayLabel(at)}>
                        <span className="h-px flex-1 bg-line" />
                        <span className="text-[12px] font-semibold text-mute">{dayLabel(at)}</span>
                        <span className="h-px flex-1 bg-line" />
                      </div>
                    )}
                    <article className={`group relative flex gap-2.5 rounded-md px-1.5 py-1 hover:bg-ink/[0.025] md:gap-3 md:px-2 md:py-1.5 ${grouped ? "" : "mt-2"} ${p.hidden ? "[&_.post-body]:opacity-50" : ""}`}>
                      {grouped ? (
                        <span className="w-9 shrink-0 pt-1 text-right text-[11px] tabular-nums text-mute opacity-0 group-hover:opacity-100 md:w-10">{timeLabel(at)}</span>
                      ) : (
                        p.author_kind === "bot" ? <BotAvatar /> : <Avatar name={p.author_name} />
                      )}
                      <div className="min-w-0 flex-1">
                        {!grouped && (
                          <p className="flex flex-wrap items-center gap-x-2 leading-tight">
                            <span className="font-semibold text-co">{p.author_name}</span>
                            {p.author_kind === "bot" ? (
                              <span className="inline-flex items-center gap-0.5 rounded bg-co px-1 text-[10.5px] font-bold uppercase leading-[16px] tracking-wide text-white">
                                <Icon name="check" size={11} />
                                bot
                              </span>
                            ) : (
                              <span className="rounded-md bg-co px-1.5 py-px text-[11px] font-semibold uppercase tracking-wide text-white">developer</span>
                            )}
                            <time dateTime={p.created_at} className="text-[12.5px] text-mute">
                              {timeLabel(at)}
                            </time>
                          </p>
                        )}
                        {editing?.id === p.id ? (
                          <div className="mt-1">
                            <textarea
                              value={editing.body}
                              onChange={(e) => setEditing({ id: p.id, body: e.target.value })}
                              rows={3}
                              maxLength={4000}
                              aria-label="Edit message"
                              className="w-full rounded-xl border-2 border-ink bg-paper px-3 py-2 text-[16px] outline-none focus:border-co"
                            />
                            <div className="mt-1 flex gap-2 text-[14px]">
                              <button type="button" onClick={() => void saveEdit()} className="tap font-semibold text-co">
                                Save
                              </button>
                              <button type="button" onClick={() => setEditing(null)} className="tap text-mute hover:text-ink">
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className={grouped ? "" : "mt-0.5"}>
                            {(() => {
                              const w = p.author_kind === "bot" ? readWordEmbed(p.embed) : null;
                              const e = p.author_kind === "bot" && !w ? readEmbed(p.embed) : null;
                              return <div className="post-body">{w ? <WordCard e={w} /> : e ? <ReleaseCard e={e} /> : <Body text={p.body} />}</div>;
                            })()}
                            {p.edited_at && <span className="text-[12px] text-mute">(edited)</span>}
                            {p.hidden && (
                              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border-2 border-dashed border-line px-2.5 py-1.5 text-[13px] text-mute">
                                <Icon name="eyeOff" size={14} />
                                Hidden from everyone. Only you can see it.
                                <button type="button" onClick={() => void setHidden(p, false)} className="tap font-semibold text-co">
                                  Show again
                                </button>
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                      {developer && editing?.id !== p.id && (
                        <div className="absolute -top-3 right-2 hidden gap-0.5 rounded-lg bg-paper p-0.5 shadow-[0_2px_10px_rgb(var(--ink)/0.12)] group-focus-within:flex group-hover:flex">
                          {p.author_kind !== "bot" && (
                            <button type="button" onClick={() => setEditing({ id: p.id, body: p.body })} aria-label="Edit" className="tap grid h-8 w-8 place-items-center rounded-lg hover:bg-soft">
                              <Icon name="edit" size={16} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void setHidden(p, !p.hidden)}
                            aria-label={p.hidden ? "Show again" : "Hide from everyone"}
                            title={p.hidden ? "Show again" : "Hide from everyone"}
                            className="tap grid h-8 w-8 place-items-center rounded-lg hover:bg-soft"
                          >
                            <Icon name={p.hidden ? "eye" : "eyeOff"} size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setRemoving(p)}
                            aria-label="Delete"
                            title="Delete"
                            className="tap grid h-8 w-8 place-items-center rounded-lg text-bad hover:bg-badbg"
                          >
                            <Icon name="trash" size={16} />
                          </button>
                        </div>
                      )}
                    </article>
                  </li>
                );
              })}
            </ol>
          )}
          <div ref={end} />
        </div>

        {/* The message box: only the developer can post; everyone else sees why. */}
        <div className={developer ? "shrink-0 bg-paper px-3 pb-[calc(0.6rem+env(safe-area-inset-bottom))] pt-2.5 md:px-6 md:pb-5 md:pt-3" : "shrink-0 px-3 pb-[calc(0.6rem+env(safe-area-inset-bottom))] pt-2.5 md:px-6 md:pb-5 md:pt-3"}>
          {developer ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
              className="flex items-end gap-2 rounded-xl bg-soft py-1.5 pl-3 pr-1.5 ring-co/40 focus-within:ring-2"
            >
              <textarea
                ref={box}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void send();
                  }
                }}
                rows={1}
                maxLength={4000}
                placeholder={`Message #${info.name}`}
                aria-label={`Message #${info.name}`}
                autoComplete="off"
                className="max-h-[220px] min-h-[40px] flex-1 resize-none bg-transparent py-2 text-[16px] outline-none placeholder:text-mute"
              />
              <button
                type="submit"
                disabled={!text.trim() || sending}
                aria-label="Send"
                className="press tap grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-co text-white disabled:opacity-40"
              >
                <Icon name="send" size={18} />
              </button>
            </form>
          ) : (
            <p className="flex min-h-[46px] w-full items-center gap-2.5 border border-line bg-transparent px-4 text-[14px] text-mute">
              <Icon name="lock" size={16} className="shrink-0" />
              {channel === "updates" || channel === "word-of-the-day" ? "Only the MIMO bot posts here." : "Only Arjen posts here."}
            </p>
          )}
        </div>
        </>
        )}
      </section>
      )}
      {/* Who's here, like a chat app's member list. */}
      <aside className={`hidden w-[280px] shrink-0 flex-col bg-[rgb(247_248_252)] px-4 pb-4 ${inWatch || party ? "" : "lg:flex"}`}>
        <SidePanel tabs={chat && !!user} tab={panelTab} setTab={setPanelTab} pins={pinCount} target={setDeskPanel}>
          <MemberList myKey={myKey} onPick={setPicked} tag={tagOf} head={!(chat && user)} />
        </SidePanel>
      </aside>
      <Drawer side="left" label="Channels" open={left} onClose={closeLeft}>
        {column}
      </Drawer>
      <Drawer side="right" label="Members" open={right} onClose={closeRight}>
        <SidePanel tabs={chat && !!user} tab={panelTab} setTab={setPanelTab} pins={pinCount} target={setDrawerPanel}>
          <MemberList myKey={myKey} onPick={setPicked} tag={tagOf} head={!(chat && user)} />
        </SidePanel>
      </Drawer>
      {jump && (
        <QuickSwitch
          channels={visible.map((c) => ({ ...c, unread: unread[c.id] ?? 0 }))}
          people={accounts}
          onClose={() => setJump(false)}
          onChannel={(id) => {
            setJump(false);
            setRoom(null);
            setChannel(id);
          }}
          onPerson={(id) => {
            setJump(false);
            showProfile(id);
          }}
        />
      )}
      {joinCode !== null && user && (
        <JoinPartyModal
          code={joinCode}
          onClose={() => setJoinCode(null)}
          onJoined={(id) => {
            setJoinCode(null);
            void reloadParties().then(() => openParty(id));
          }}
        />
      )}
      {making && user && (
        <NewPartyModal
          me={user.id}
          accounts={accounts}
          onClose={() => setMaking(false)}
          onMade={(id, note) => {
            setMaking(false);
            void reloadParties().then(() => {
              openParty(id);
              setPartyNote(note);
            });
          }}
        />
      )}
      {sheet && developer && <CommunitySettingsSheet tab={sheet.tab} edit={sheet.edit} onClose={closeSheet} />}
      {picked && (
        <ProfileCard
          m={picked}
          tag={tagOf(picked)}
          manage={developer && picked.role === "verified" && !picked.you && accounts.some((a) => a.id === picked.key) ? <RolePicker user={picked.key} /> : undefined}
          onClose={closePicked}
        />
      )}

      {removing && (
        <ConfirmModal
          title="Delete this message?"
          text="It goes away for everyone and can’t be brought back. To keep it, hide it instead."
          confirm="Delete"
          busy={deleting}
          busyLabel="Deleting…"
          onConfirm={() => void remove(removing)}
          onCancel={() => setRemoving(null)}
        />
      )}
    </div>
  );
}
