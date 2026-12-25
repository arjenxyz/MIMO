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
import { Avatar as UserPicture, userPicture, userName } from "../ui/Avatar";
import { useLoginModal } from "../ui/LoginModalProvider";
import { ConfirmModal } from "../ui/Modal";
import { CategoryLabel, Drawer, type Member, type RoleTag } from "./Members";
import { ProfileCard } from "./ProfileCard";
import { ReportMember } from "./ReportMember";
import { DockSettings, isSettingsTab, type SettingsTab } from "./settings/DockSettings";
import { FIXED } from "./settings/Channels";
import { CategoryModal, DeleteModal, NewChannelModal, type Going } from "./settings/dialogs";
import { RolePicker } from "./settings/RolePicker";
import { NavMenu, type NavItem, type NavMenuAt } from "./NavMenu";
import { groupChannels, type Category } from "@/lib/dock";
import { useMutedChannels } from "@/lib/mutes";
import { guestIdentity } from "@/lib/presence";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { WATCH_CHANNEL, readCode } from "@/lib/watch";
import { useParties } from "@/lib/watchParty";
import { Lobby } from "./Lobby";
import { JoinPartyModal, NewPartyModal, PartyNav, PartyRoom } from "./Party";
import { anyModalOpen } from "../ui/Modal";
import { ChatRoom, ChatSignIn, type ChatFocus } from "./Chat";
import { NotesButton, NotesModal, useNotes } from "./Notes";
import { PinIcon } from "./PinIcon";
import { SidePanel } from "./SidePanel";
import { meet, useAccounts } from "@/lib/accounts";
import { onReturn } from "@/lib/onReturn";
import { powers, topRole } from "@/lib/chat";
import { markChatSeen, useChatUnread } from "@/lib/chatUnread";
import { useCommunity } from "@/lib/community";
import { useOnline } from "@/lib/presence";
import { StaffFeed, Tickets, isStaffChannel } from "./Staff";
import { Friends, PixelFriend } from "../ui/pond/PixelFriend";
import { BotAvatar } from "./BotAvatar";
import { DockHead } from "./DockHead";
import { EmoteText } from "./Emote";
import { FilmRow } from "./Film";
import { MyDock, type MyTab } from "./MyDock";
import { QuietHours } from "./QuietHours";
import { useQuiet } from "@/lib/quiet";
import { VoiceNav, useVoiceListeners } from "./Voice";
import { DockGate, DockRulesText, DockWaiting, RULES_CHANNEL } from "./Rules";
import { useDockGate } from "@/lib/dockGate";
import { useLooks } from "@/lib/dockLooks";
import { MARKET } from "@/lib/market";
import { Market } from "./Market";
import { ShopDoor } from "./MarketArt";
import { MarketNav, type Place, type Stock } from "./MarketNav";
import { Framed } from "./Wear";
import { joinLofi, useLofi } from "@/lib/voice/lofi";

const pen = { fill: "none", stroke: "currentColor", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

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
          <span key={i}>
            <EmoteText text={p.text} />
          </span>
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

/** A release card, like a chat app's embed: a coloured edge, a title and short lines. */
function ReleaseCard({ e }: { e: ReleaseEmbed }) {
  return (
    <div className="mt-1.5 max-w-[560px] overflow-hidden rounded-lg bg-soft">
      <div className="flex">
        <span className="w-1 shrink-0 bg-co" aria-hidden="true" />
        <div className="min-w-0 flex-1 px-3.5 py-3 md:px-4">
          <p className="flex items-center gap-2 text-[14px] first-letter:uppercase leading-none text-co">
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
          <p className="flex items-center gap-2 text-[14px] first-letter:uppercase leading-none text-co">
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

/** The watch rooms and voice in the list of closed categories. */
const WATCH_KEY = "watch";
const VOICE_KEY = "voice";
type Draft = { id: number; body: string } | null;
const NAV_BUTTON = "tap grid h-8 w-8 shrink-0 place-items-center rounded-lg text-mute hover:bg-ink/[0.06] hover:text-ink";

/** The Dock opens for members who accepted the rules. */
export default function AnnouncementsPage() {
  const { user, authKnown, settings } = useLearner();
  const gate = useDockGate();
  if (authKnown && !user) return <DockGate name={null} gate="guest" />;
  if (!authKnown || !user || gate === "loading") return <DockWaiting />;
  if (gate === "in") return <TheDock />;
  return <DockGate name={settings.name ?? userName(user)?.split(/\s+/)[0] ?? null} gate={gate} />;
}

/** Where you were: this tab knows it best, then this device. The page checks if the channel is still there. */
const LAST = "mimo.dockChannel";
const LAST_ROOM = "mimo.dockRoom";
const lastChannel = (): ChannelId => {
  try {
    const c = sessionStorage.getItem(LAST) ?? localStorage.getItem(LAST);
    return c && /^[a-z0-9-]{2,30}$/.test(c) ? c : "announcements";
  } catch {
    return "announcements";
  }
};
// A link to a channel or a message wins over the room.
const lastRoom = () => {
  try {
    return new URLSearchParams(window.location.search).has("c") ? null : sessionStorage.getItem(LAST_ROOM);
  } catch {
    return null;
  }
};

function TheDock() {
  const { developer, user, authKnown, settings } = useLearner();
  const { openLogin } = useLoginModal();
  const me = settings.name ?? (userName(user)?.split(/\s+/)[0] || (user?.email ?? "").split("@")[0]);
  const [channel, setChannel] = useState<ChannelId>(lastChannel);
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [editing, setEditing] = useState<Draft>(null);
  const [removing, setRemoving] = useState<Post | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [left, setLeft] = useState(false);
  // The side panel on a small screen: open, or open in its search field.
  const [right, setRight] = useState(false);
  const [picked, setPicked] = useState<Member | null>(null);
  const [sheet, setSheet] = useState<{ tab?: SettingsTab; edit?: string } | null>(null);
  const reloadCommunity = useRef<() => void>(() => {});
  const closeSheet = useCallback(() => {
    setSheet(null);
    reloadCommunity.current();
  }, []);
  const closeLeft = useCallback(() => setLeft(false), []);
  const closeRight = useCallback(() => setRight(false), []);
  const [pinCount, setPinCount] = useState(0);
  const [pinsOpen, setPinsOpen] = useState(false);
  const closePins = useCallback(() => setPinsOpen(false), []);
  const notes = useNotes(user?.id ?? null, developer);
  const [notesOpen, setNotesOpen] = useState(false);
  const [reported, setReported] = useState<{ id: string; name: string } | null>(null);
  const closePicked = useCallback(() => setPicked(null), []);
  const [focus, setFocus] = useState<ChatFocus>(null);
  const clearFocus = useCallback(() => setFocus(null), []);
  // A member's watch room stands in the place of the channel.
  const [room, setRoom] = useState<string | null>(lastRoom);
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
  type NavChannel = { id: string; name: string; kind: "news" | "chat" | "staff"; topic: string; icon?: "lock" | "megaphone" };
  type NavSection = { key: string; label: string | null; cat: Category | null; channels: NavChannel[] };
  const sections = useMemo<NavSection[]>(() => {
    const [loose, ...cats] = groupChannels((community.channels ?? []).filter((c) => c.id !== WATCH_CHANNEL), community.categories).map((g) => ({
      key: g.cat ? `c${g.cat.id}` : "loose",
      label: g.cat?.name ?? null,
      cat: g.cat,
      channels: g.channels.map((c) => ({ id: c.id, name: c.name, kind: "chat" as const, topic: c.topic, icon: c.read_role !== null ? ("lock" as const) : c.read_only ? ("megaphone" as const) : undefined })),
    }));
    return [
      loose,
      { key: "news", label: "News", cat: null, channels: [RULES_CHANNEL, ...CHANNELS.filter((c) => c.kind === "news")] },
      ...cats,
      ...(developer ? [{ key: "staff", label: "Staff", cat: null, channels: CHANNELS.filter((c) => c.kind === "staff") }] : []),
      // An empty category is only for the developer, who fills it.
    ].filter((x) => x.channels.length > 0 || (developer && x.cat));
  }, [community.channels, community.categories, developer]);
  const visible = useMemo(() => sections.flatMap((x) => x.channels), [sections]);
  // #make-a-room looks like a channel, but the bot's buttons and the rooms are in it. It stands above the rooms.
  const lobbyRow = community.channels?.find((c) => c.id === WATCH_CHANNEL) ?? null;
  const lobby = channel === WATCH_CHANNEL && lobbyRow !== null;
  const stops = useMemo<NavChannel[]>(() => (lobbyRow ? [...visible, { id: lobbyRow.id, name: lobbyRow.name, kind: "chat", topic: lobbyRow.topic }] : visible), [visible, lobbyRow]);
  const chat = !lobby && Boolean(community.channels?.some((c) => c.id === channel));
  const can = powers(user?.id ?? null, developer, community.roles, community.given);
  // A channel only one role may write in: say so in one short line instead of the message box.
  const chatRow = community.channels?.find((c) => c.id === channel);
  const writeRole = chatRow?.write_role ?? null;
  const writeNote =
    chatRow?.read_only && !developer
      ? "You can only read here."
      :
    writeRole !== null && !developer && !community.given.some((g) => g.user_id === user?.id && g.role_id === writeRole)
      ? `Only ${community.roles.find((r) => r.id === writeRole)?.name ?? "some members"} can write here.`
      : null;
  const looks = useLooks(true);
  // In the Market its departments stand in the place of the channels.
  const [place, setPlace] = useState<Place>("front");
  const [earn, setEarn] = useState(false);
  const [stock, setStock] = useState<Stock | null>(null);
  const shop = room === MARKET && Boolean(user);
  /** The button that was pressed is gone: the focus goes to the one that stands there now. */
  const focusMarket = (which: "back" | "door") => requestAnimationFrame(() => [...document.querySelectorAll<HTMLElement>(`[data-market="${which}"]`)].find((e) => e.offsetParent)?.focus({ preventScroll: true }));
  const openMarket = () => {
    setMine(null);
    setLeft(false);
    setPlace("front");
    setRoom(MARKET);
    focusMarket("back");
  };
  const leaveMarket = () => {
    setRoom(null);
    focusMarket("door");
  };
  const rolesOf = (id: string) => community.roles.filter((r) => community.given.some((g) => g.user_id === id && g.role_id === r.id)).sort((a, b) => a.position - b.position || a.id - b.id);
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
    // The developer panel links to a page of the settings: ?settings=bans.
    const s = q.get("settings");
    if (isSettingsTab(s)) {
      // The address is plain again at once: the window has its own step in the history.
      window.history.replaceState(window.history.state, "", "/announcements");
      setSheet({ tab: s });
    }
    const c = q.get("c");
    if (!c || ["dm", "direct-messages", "support", "lofi-lounge"].includes(c) || !/^[a-z0-9-]{2,30}$/.test(c)) return;
    setChannel(c === "make-a-room" ? WATCH_CHANNEL : c);
    // A copied link opens its message.
    const num = (k: string) => (/^\d{1,15}$/.test(q.get(k) ?? "") ? Number(q.get(k)) : null);
    const m = num("m");
    if (m) setFocus({ id: m, thread: num("t") });
    // Later a reload opens the channel you are in, not the one of the link.
    window.history.replaceState(window.history.state, "", "/announcements");
  }, []);
  // A staff channel is never left open on a device that isn't the developer's.
  useEffect(() => {
    if (authKnown && !developer && isStaffChannel(channel)) setChannel("announcements");
  }, [authKnown, developer, channel]);
  // A channel you just made opens as soon as it is in the list.
  const [made, setMade] = useState<string | null>(null);
  useEffect(() => {
    if (!made || !stops.some((c) => c.id === made)) return;
    setMade(null);
    setRoom(null);
    setChannel(made);
    setLeft(false);
  }, [made, stops]);
  // A channel that was deleted or archived while it was open.
  useEffect(() => {
    if (!authKnown || !community.channels || isStaffChannel(channel)) return;
    if (!stops.some((c) => c.id === channel)) setChannel("announcements");
  }, [authKnown, community.channels, channel, stops]);
  useEffect(() => {
    // Without the list (no connection) nobody knows yet where you belong.
    if (!community.channels?.length || !stops.some((c) => c.id === channel)) return;
    try {
      sessionStorage.setItem(LAST, channel);
      localStorage.setItem(LAST, channel);
      if (room) sessionStorage.setItem(LAST_ROOM, room);
      else sessionStorage.removeItem(LAST_ROOM);
    } catch {}
  }, [channel, room, stops, community.channels]);
  const accounts = useAccounts(user?.id ?? null);
  const devId = accounts.find((a) => a.developer)?.id ?? "";
  const roomsOpen = Boolean(user && lobbyRow);
  const { parties, loaded: partiesLoaded, reload: reloadParties, recount: recountParties } = useParties(roomsOpen ? user!.id : null);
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
      setPartyNote(`“${wasIn.current.name}” is closed now.`);
      setRoom(null);
      setChannel(WATCH_CHANNEL);
    }
  }, [party, room, partiesLoaded]);
  // The room of the last visit may be closed by now.
  const back = useRef(room);
  useEffect(() => {
    if (!back.current || back.current !== room || party || room === MARKET) return void (back.current = null);
    if (partiesLoaded || (community.channels && !roomsOpen)) setRoom(null);
  }, [party, room, partiesLoaded, community.channels, roomsOpen]);
  useEffect(() => {
    if (!partyNote || room) return;
    const t = window.setTimeout(() => setPartyNote(null), 8000);
    return () => window.clearTimeout(t);
  }, [partyNote, room]);
  const online = useOnline();
  useEffect(() => meet(online.filter((o) => o.v).map((o) => o.k)), [online]);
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
  const info: NavChannel = stops.find((c) => c.id === channel) ?? { id: channel, name: channel, kind: "chat", topic: "" };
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
    const quit = onReturn(() => void load());
    return () => {
      quit();
      live.current = null;
      void sb.removeChannel(ch);
      void sb.removeChannel(news);
    };
  }, [load]);

  const shown = useMemo(() => (posts ?? []).filter((p) => p.channel === channel && (developer || !p.hidden)), [posts, channel, developer]);
  const chatIds = useMemo(() => (community.channels ?? []).map((c) => c.id).filter((c) => c !== WATCH_CHANNEL), [community.channels]);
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

  // In quiet hours the numbers and dots are hidden; the counting goes on.
  const quiet = useQuiet().until !== null;
  const [quietOpen, setQuietOpen] = useState(false);
  const [mine, setMine] = useState<{ tab: MyTab; list: boolean } | null>(null);
  const openMine = (tab: MyTab, list = true) => {
    setLeft(false);
    setMine({ tab, list });
  };
  const marks: Partial<Record<ChannelId, number>> = quiet ? {} : unread;

  // "Only what’s new" in the menu: the channels with something new, and the open one.
  const [onlyNew, setOnlyNew] = useState(false);
  useEffect(() => {
    try {
      setOnlyNew(localStorage.getItem("mimo.dockOnlyNew") === "1");
    } catch {}
  }, []);
  const toggleOnlyNew = () => {
    setOnlyNew(!onlyNew);
    try {
      localStorage.setItem("mimo.dockOnlyNew", onlyNew ? "0" : "1");
    } catch {}
  };
  const fresh = (c: NavChannel) => c.id === channel || (unread[c.id] ?? 0) > 0;
  // Closed categories are kept on this device. The open channel and new messages still show.
  const [closed, setClosed] = useState<string[]>([]);
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem("mimo.dockClosed") ?? "[]");
      if (Array.isArray(v)) setClosed(v.filter((x): x is string => typeof x === "string"));
    } catch {}
  }, []);
  const keepClosed = (next: string[]) => {
    setClosed(next);
    try {
      localStorage.setItem("mimo.dockClosed", JSON.stringify(next));
    } catch {}
  };
  const toggleClosed = (key: string) => keepClosed(closed.includes(key) ? closed.filter((k) => k !== key) : [...closed, key]);
  const [menu, setMenu] = useState<NavMenuAt | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const [newChannel, setNewChannel] = useState<{ category: number | null } | null>(null);
  const [naming, setNaming] = useState<{ category: Category | null } | null>(null);
  const [going, setGoing] = useState<Going | null>(null);
  const readAll = () => {
    const newest = (posts ?? []).filter((p) => !p.hidden).at(-1);
    if (newest) markSeen(newest.created_at);
    // The marks are counted from the list again.
    setPosts((all) => (all ? [...all] : all));
    const now = new Date().toISOString();
    if (user) for (const c of chatIds) markChatSeen(user.id, c, now);
  };

  const readOne = (id: string) => {
    if (user && chatIds.includes(id)) markChatSeen(user.id, id, new Date().toISOString());
    else {
      const newest = (posts ?? []).filter((p) => !p.hidden).at(-1);
      if (newest) markSeen(newest.created_at);
      setPosts((all) => (all ? [...all] : all));
    }
  };
  /** Where a menu opens: at the pointer, or under its button. */
  const spot = (e: React.MouseEvent) => {
    e.preventDefault();
    const b = e.currentTarget.getBoundingClientRect();
    return e.type === "contextmenu" && (e.clientX || e.clientY) ? { x: e.clientX, y: e.clientY } : { x: b.left, y: b.bottom + 4 };
  };
  const openSettings = (edit?: string) => {
    setSheet({ tab: "channels", edit });
    setLeft(false);
  };
  const channelMenu = (e: React.MouseEvent, c: NavChannel) => {
    const items: NavItem[] = [
      { label: "Mark as read", icon: "check", run: () => readOne(c.id) },
      { label: mutes.isMuted(c.id) ? "Unmute channel" : "Mute channel", icon: mutes.isMuted(c.id) ? "bell" : "bellOff", run: () => void mutes.toggle(c.id) },
      { label: "Copy link", icon: "link", run: () => void navigator.clipboard?.writeText(`${window.location.origin}/announcements?c=${c.id}`).catch(() => {}) },
    ];
    if (developer && c.kind === "chat") {
      items.push({ label: "Edit channel", icon: "settings", line: true, run: () => openSettings(c.id) });
      items.push({ label: "Make a channel", icon: "plus", run: () => setNewChannel({ category: community.channels?.find((x) => x.id === c.id)?.category_id ?? null }) });
      if (!FIXED.includes(c.id)) items.push({ label: "Delete channel", icon: "trash", danger: true, line: true, run: () => setGoing({ kind: "channel", id: c.id, name: c.name }) });
    }
    setMenu({ ...spot(e), title: `#${c.name}`, items: c.kind === "staff" ? items.slice(2, 3) : items });
  };
  const closeAll = () => keepClosed([...sections.filter((y) => y.label).map((y) => y.key), WATCH_KEY, VOICE_KEY]);
  /** The menu of a category that is always there. */
  const fixedMenu = (key: string, title: string) => (e: React.MouseEvent) =>
    setMenu({
      ...spot(e),
      title,
      items: [
        { label: closed.includes(key) ? "Open category" : "Close category", icon: "chevron", run: () => toggleClosed(key) },
        { label: "Close all categories", icon: "menu", run: closeAll },
      ],
    });
  const sectionMenu = (e: React.MouseEvent, x: NavSection) => {
    const shut = closed.includes(x.key);
    const items: NavItem[] = [
      { label: shut ? "Open category" : "Close category", icon: "chevron", run: () => toggleClosed(x.key) },
      { label: "Close all categories", icon: "menu", run: closeAll },
      { label: "Mark as read", icon: "check", run: () => x.channels.forEach((c) => readOne(c.id)) },
    ];
    const cat = x.cat;
    if (developer && cat) {
      items.push({ label: "Make a channel", icon: "plus", line: true, run: () => setNewChannel({ category: cat.id }) });
      items.push({ label: "Make a category", icon: "copy", run: () => setNaming({ category: null }) });
      items.push({ label: "Change the name", icon: "edit", run: () => setNaming({ category: cat }) });
      items.push({ label: "Move channels", icon: "settings", run: () => openSettings() });
      items.push({ label: "Delete category", icon: "trash", danger: true, line: true, run: () => setGoing({ kind: "category", id: cat.id, name: cat.name }) });
    }
    setMenu({ ...spot(e), title: (x.label ?? "").toUpperCase(), items });
  };

  // Alt+Up and Alt+Down go through the channels.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (anyModalOpen()) return;
      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        const i = stops.findIndex((c) => c.id === channel);
        if (i < 0) return;
        e.preventDefault();
        setRoom(null);
        setChannel(stops[(i + (e.key === "ArrowUp" ? -1 : 1) + stops.length) % stops.length].id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stops, channel]);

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
      <DockHead
        unread={Object.values(unread).filter(Boolean).length}
        onReadAll={readAll}
        onQuiet={() => {
          setLeft(false);
          setQuietOpen(true);
        }}
        onThemes={() => openMine("look", false)}
        onUnlock={
          user && !developer && accounts.some((a) => a.id === user.id && a.developer)
            ? () => {
                try {
                  sessionStorage.setItem("mimo.dev.openAfter", "/announcements?settings=overview");
                } catch {}
                window.location.assign("/dev?arjenhub=1");
              }
            : undefined
        }
        onSettings={
          developer
            ? () => {
                setSheet({});
                setLeft(false);
              }
            : undefined
        }
      />
      {shop ? (
        <MarketNav place={place} stock={stock} news={!quiet && (Object.values(unread).some(Boolean) || invited.length > 0)} onPlace={setPlace} onEarn={() => setEarn(true)} onBack={leaveMarket}>
          {lofi.on && <VoiceNav on listeners={listeners} onOpen={openVoice} />}
        </MarketNav>
      ) : (
      <nav aria-label="Channels" className="list-scroll relative -mx-1 mt-1 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-1 pb-3">
        {user && <ShopDoor onOpen={openMarket} />}
        {onlyNew && (
          <button type="button" onClick={toggleOnlyNew} className="tap flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl bg-hl/50 px-3 text-left text-[14px] text-ink hover:bg-hl/70">
            <span className="min-w-0 flex-1">{visible.some((c) => c.id !== channel && fresh(c)) ? "Only what’s new" : "Nothing new now"}</span>
            <span className="shrink-0 font-semibold text-co">Show all</span>
          </button>
        )}
        {sections.map((x, i) => {
          const shut = Boolean(x.label) && closed.includes(x.key);
          const rows = onlyNew || shut ? x.channels.filter(fresh) : x.channels;
          if (onlyNew && rows.length === 0) return null;
          return (
            <section key={x.key} aria-label={x.label ?? "Channels"} className={`flex flex-col gap-1 ${i ? "mt-4" : ""}`}>
              {x.label && (
                <div className="flex items-center" onContextMenu={(e) => sectionMenu(e, x)}>
                  <button type="button" aria-expanded={!shut} onClick={() => toggleClosed(x.key)} className="tap flex min-h-[32px] min-w-0 flex-1 items-center gap-1 rounded-lg px-1.5 text-left text-[12px] font-bold uppercase tracking-[0.05em] text-mute hover:text-ink">
                    <Icon name="chevron" size={13} className={`shrink-0 transition-transform ${shut ? "" : "rotate-90"}`} />
                    <span className="truncate">{x.label}</span>
                  </button>
                  {developer && x.cat && (
                    <>
                      <button type="button" onClick={(e) => sectionMenu(e, x)} aria-label={`Menu of ${x.label}`} aria-haspopup="menu" title="Category menu" className={NAV_BUTTON}>
                        <Icon name="more" size={20} />
                      </button>
                      <button type="button" onClick={() => setNewChannel({ category: x.cat!.id })} aria-label={`Make a channel in ${x.label}`} title="Make a channel" className={`${NAV_BUTTON} mr-1.5`}>
                        <Icon name="plus" size={16} />
                      </button>
                    </>
                  )}
                </div>
              )}
              {/* The film about The Dock stands over the rules. It opens over the page, so the channel you are in stays. */}
              {x.key === "news" && !onlyNew && !shut && (
                <FilmRow
                  onOpen={() => {
                    setLeft(false);
                    // The video of a watch room would play under it.
                    if (party) setRoom(null);
                  }}
                />
              )}
              {rows.map((c) => {
                const on = c.id === channel && !room;
                const n = marks[c.id] ?? 0;
                // A muted channel is pale, also when it is open.
                const off = mutes.isMuted(c.id);
                const pale = off ? (on ? "opacity-60" : "opacity-45 group-hover:opacity-80") : "";
                return (
                  <div key={c.id} className="group relative" onContextMenu={(e) => channelMenu(e, c)}>
                    <button
                      type="button"
                      onClick={() => {
                        setRoom(null);
                        setChannel(c.id);
                        setLeft(false);
                      }}
                      aria-current={on ? "page" : undefined}
                      title={off ? "Muted" : undefined}
                      className={`tap flex min-h-[44px] w-full select-none items-center gap-1.5 rounded-xl pl-3 pr-10 text-left text-[15px] [-webkit-touch-callout:none] ${on ? `bg-ink/[0.07] text-ink ${off ? "" : "font-semibold"}` : n > 0 ? "font-semibold text-ink hover:bg-ink/[0.04]" : "text-mute hover:bg-ink/[0.04] hover:text-ink"}`}
                    >
                      <Icon name={c.icon ?? "hash"} size={17} className={`shrink-0 ${pale}`} />
                      <span className={`min-w-0 flex-1 truncate ${pale}`}>{c.name}</span>
                      {off && <span className="sr-only">, muted</span>}
                      {c.kind === "chat" && !c.icon && authKnown && !user && <Icon name="lock" size={14} className="text-mute" />}
                      {n > 0 && <span className="rounded-full bg-co px-1.5 text-[12px] font-semibold tabular-nums text-white">{n > 99 ? "99+" : n}</span>}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => channelMenu(e, c)}
                      aria-label={`Menu of #${c.name}`}
                      aria-haspopup="menu"
                      title="Channel menu"
                      className={`${NAV_BUTTON} absolute right-1.5 top-1/2 -translate-y-1/2 focus-visible:opacity-100 ${on ? "opacity-100" : "opacity-0 group-hover:opacity-100 max-lg:opacity-100"}`}
                    >
                      <Icon name="more" size={20} />
                    </button>
                  </div>
                );
              })}
            </section>
          );
        })}
        {lobbyRow && (
          <PartyNav
            shut={closed.includes(WATCH_KEY)}
            onShut={() => toggleClosed(WATCH_KEY)}
            onMenu={fixedMenu(WATCH_KEY, "WATCH ROOMS")}
            name={lobbyRow.name}
            lobby={lobby && !room}
            parties={parties}
            accounts={accounts}
            open={room}
            guest={authKnown && !user}
            onLobby={() => {
              setRoom(null);
              setChannel(WATCH_CHANNEL);
              setLeft(false);
            }}
            onOpen={openParty}
          />
        )}
        <section aria-label="Voice" className="mt-4 flex flex-col gap-1">
          <CategoryLabel shut={closed.includes(VOICE_KEY)} onShut={() => toggleClosed(VOICE_KEY)} onMenu={fixedMenu(VOICE_KEY, "VOICE")}>
            Voice
          </CategoryLabel>
          {(!closed.includes(VOICE_KEY) || lofi.on) && <VoiceNav on={lofi.on} listeners={listeners} onOpen={openVoice} />}
        </section>
      </nav>
      )}
      {/* Who you are, like the bottom of a chat app's channel list. */}
      <div className="-mx-4 -mb-4 flex shrink-0 items-center gap-1 bg-ink/[0.035] px-2.5 py-2.5">
        {!authKnown ? (
          <span className="flex-1" />
        ) : user ? (
          <button type="button" onClick={() => openMine("me")} aria-haspopup="dialog" title="You in The Dock" className="tap flex min-h-[48px] min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2 text-left hover:bg-ink/[0.05]">
            <span className="relative shrink-0">
              <Framed item={looks[user.id]?.frame} size={34}>
                <UserPicture user={user} size={34} />
              </Framed>
              <span className={`absolute -bottom-0.5 -right-0.5 grid h-[14px] w-[14px] place-items-center rounded-full border-2 border-rail ${quiet ? "bg-co" : "bg-ok"}`} aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-semibold leading-tight">{me}</span>
              <span className="block truncate text-[12.5px] leading-tight text-mute">{lofi.on ? "Listening to lofi" : quiet ? "Quiet hours" : "Online"}</span>
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => openLogin("/announcements")}
            className="tap flex min-h-[48px] flex-1 items-center gap-2 rounded-xl px-2 text-[15px] font-semibold text-co hover:bg-ink/[0.05]"
          >
            <Icon name="user" size={20} />
            Sign in
          </button>
        )}
        {user && (
          <NotesButton
            unread={quiet ? 0 : notes.unread}
            onOpen={() => {
              setLeft(false);
              setNotesOpen(true);
            }}
          />
        )}
        <button type="button" onClick={() => openMine("look")} aria-haspopup="dialog" aria-label="Your Dock settings" title="Your Dock settings" className="tap grid h-11 w-11 md:w-9 shrink-0 place-items-center rounded-xl text-ink hover:bg-ink/[0.05] hover:text-co">
          <Icon name="settings" size={20} />
        </button>
      </div>
    </>
  );

  return (
    <div
      lang="en"
      className="-mx-4 -mb-[calc(2.5rem+env(safe-area-inset-bottom))] -mt-5 flex h-[100dvh] flex-col md:m-0 md:h-[100dvh] md:flex-row"
    >
      {/* The server and its channels, like a chat app, drawn like the rest of MIMO. */}
      <aside aria-label="The Dock" className="hidden w-[264px] shrink-0 flex-col bg-rail px-4 pb-4 md:flex">{column}</aside>

      {shop && user ? (
        <Market
          place={place}
          onPlace={setPlace}
          rules={earn}
          onRules={setEarn}
          onBack={leaveMarket}
          onStock={setStock}
          me={{ key: user.id, name: me, pic: userPicture(user), role: developer ? "developer" : "verified", joined: accounts.find((a) => a.id === user.id)?.joined ?? null, online: true, you: true }}
          roles={rolesOf(user.id)}
          onManage={developer ? () => setSheet({ tab: "market" }) : undefined}
          stale={sheet !== null}
        />
      ) : party && user ? (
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
          onJoined={(id) => void reloadParties().then(() => openParty(id))}
          reload={reloadParties}
        />
      ) : (
      <section aria-label={`#${info.name}`} className="flex min-h-0 min-w-0 flex-1 flex-col bg-paper">
        <header className="relative z-[1] flex h-14 shrink-0 items-center gap-1 bg-paper/95 shadow-[0_1px_0_rgb(var(--ink)/0.06),0_2px_6px_rgb(var(--ink)/0.03)] px-2 pt-[env(safe-area-inset-top)] md:h-[64px] md:gap-2 md:px-6 md:pt-0">
          <button type="button" onClick={() => setLeft(true)} aria-label={!quiet && notes.unread ? `Channels, ${notes.unread} new notifications` : "Channels"} className="tap relative grid h-11 w-11 place-items-center rounded-full hover:bg-soft md:hidden">
            <Icon name="menu" />
            {!quiet && notes.unread > 0 ? (
              <span className="absolute right-0.5 top-1 min-w-[18px] rounded-full bg-co px-1 text-center text-[11px] font-bold leading-[18px] text-white ring-2 ring-paper">{notes.unread > 9 ? "9+" : notes.unread}</span>
            ) : !quiet && (Object.values(unread).some(Boolean) || invited.length > 0) && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-co" aria-hidden="true" />}
          </button>
          <h1 className="flex min-w-0 items-center gap-1 text-[16px] font-bold md:gap-2">
            <Icon name="hash" size={20} className="shrink-0 text-co" />
            <span className="truncate">{info.name}</span>
          </h1>
          {info.topic && <span className="mx-1 hidden h-5 w-[2px] shrink-0 rounded-full bg-line md:block" aria-hidden="true" />}
          <span className="hidden min-w-0 flex-1 truncate text-[14px] text-mute md:inline">{info.topic}</span>
          <span className="ml-auto" />
          {user && chat && (
            <button
              type="button"
              onClick={() => setPinsOpen(true)}
              aria-haspopup="dialog"
              aria-label={pinCount ? `Pinned messages, ${pinCount}` : "Pinned messages"}
              className="tap group relative grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-soft"
            >
              <PinIcon />
              <span aria-hidden="true" className="pointer-events-none absolute right-0 top-full mt-1.5 hidden whitespace-nowrap rounded-xl bg-ink px-3 py-2 text-[14px] font-semibold leading-none text-paper shadow-lg group-focus-visible:block [@media(hover:hover)]:group-hover:block">
                Pinned messages
                {pinCount > 0 && <span className="ml-2 font-medium opacity-70">{pinCount}</span>}
              </span>
            </button>
          )}
          <button type="button" onClick={() => setRight(true)} aria-haspopup="dialog" aria-label="Members" className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-soft lg:hidden">
            <Icon name="users" />
          </button>
        </header>

        {!room && partyNote && (
          <p role="status" className="mx-3 mt-2 shrink-0 rounded-xl bg-soft px-3 py-2 text-[14.5px]">
            {partyNote}
          </p>
        )}
        {!quiet && invited[0] && (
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
        ) : lobby ? (
          <Lobby
            name={info.name}
            topic={info.topic}
            me={user?.id ?? null}
            parties={parties}
            onNew={() => (user ? setMaking(true) : openLogin(`/announcements?c=${WATCH_CHANNEL}`))}
            onCode={() => (user ? setJoinCode("") : openLogin(`/announcements?c=${WATCH_CHANNEL}`))}
            onOpen={openParty}
            recount={recountParties}
          />
        ) : chat ? (
          user ? (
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
              slow={can.moderate ? 0 : chatRow?.slow ?? 0}
              onProfile={showProfile}
              focus={focus}
              onFocused={clearFocus}
              pinsOpen={pinsOpen}
              onPinsClose={closePins}
              onPinCount={setPinCount}
              onGo={goTo}
              showTyping={(community.channels?.find((c) => c.id === channel)?.read_role ?? null) === null}
            />
          ) : authKnown ? (
            <ChatSignIn name={info.name} onSignIn={() => openLogin(`/announcements?c=${channel}`)} />
          ) : (
            <p className="px-6 py-6 text-[15px] text-mute">Loading…</p>
          )
        ) : channel === RULES_CHANNEL.id ? (
          <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 md:px-6">
            <DockRulesText name={me} />
          </div>
        ) : (
        <>
        <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3 md:px-6 md:pb-4">
          {/* The start of the channel. */}
          <div className="flex flex-col items-start gap-1.5 pb-2 pt-5 md:pt-7">
            <Friends scale={3} act="hop" className="-ml-1" />
            <h2 className="headword mt-1 text-[23px] leading-tight md:mt-2 md:text-[28px]">
              Welcome to #{info.name}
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
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <PixelFriend who="snail" scale={5} />
              <p className="text-[16px] text-mute">Nothing here yet. Come back soon!</p>
            </div>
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
                        p.author_kind === "bot" ? <BotAvatar name={p.author_name} /> : <Avatar name={p.author_name} />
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
                              className="w-full rounded-xl border-2 border-line bg-paper px-3 py-2 text-[16px] outline-none focus:border-co"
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
            <p className="flex min-h-[46px] w-full items-center gap-2.5 rounded-xl bg-soft px-4 text-[14px] text-mute">
              <Icon name="lock" size={16} className="shrink-0" />
              {channel === "updates" ? "Only MIMO posts here." : channel === "word-of-the-day" ? "Only LENTO posts here." : "Only Arjen posts here."}
            </p>
          )}
        </div>
        </>
        )}
      </section>
      )}
      {/* Who's here, like a chat app's member list. */}
      <aside className={`hidden w-[280px] shrink-0 flex-col bg-rail px-4 pb-4 ${party || room === MARKET ? "" : "lg:flex"}`}>
        <SidePanel myKey={myKey} onPick={setPicked} onPerson={showProfile} tag={tagOf} onGo={goTo} />
      </aside>
      <Drawer side="left" label="Channels" open={left} onClose={closeLeft}>
        {column}
      </Drawer>
      <Drawer side="right" label="Members" open={right} onClose={closeRight}>
        <SidePanel
          myKey={myKey}
          onPick={setPicked}
          onPerson={showProfile}
          tag={tagOf}
          onGo={(c, id, thread) => {
            closeRight();
            goTo(c, id, thread);
          }}
        />
      </Drawer>
      {notesOpen && (
        <NotesModal
          list={notes.list}
          onRead={notes.readAll}
          onClose={() => setNotesOpen(false)}
          onGo={goTo}
          onTicket={(id) => {
            setRoom(null);
            setChannel("tickets");
            setOpenTicket(id);
          }}
        />
      )}
      {menu && <NavMenu at={menu} onClose={closeMenu} />}
      {developer && newChannel && (
        <NewChannelModal
          categories={community.categories}
          roles={community.roles}
          taken={(community.channels ?? []).map((c) => c.id)}
          category={newChannel.category}
          onClose={() => setNewChannel(null)}
          onMade={(id) => {
            setNewChannel(null);
            setMade(id);
            community.reload();
          }}
        />
      )}
      {developer && naming && (
        <CategoryModal
          category={naming.category}
          onClose={() => setNaming(null)}
          onDone={() => {
            setNaming(null);
            community.reload();
          }}
        />
      )}
      {developer && going && (
        <DeleteModal
          what={going}
          onClose={() => setGoing(null)}
          onDone={() => {
            setGoing(null);
            community.reload();
          }}
        />
      )}
      {mine && (
        <MyDock
          tab={mine.tab}
          list={mine.list}
          me={
            user
              ? {
                  member: { key: user.id, name: me, pic: userPicture(user), role: developer ? "developer" : "verified", joined: accounts.find((a) => a.id === user.id)?.joined ?? null, online: true, you: true },
                  roles: rolesOf(user.id),
                }
              : null
          }
          onlyNew={onlyNew}
          onOnlyNew={toggleOnlyNew}
          muted={stops.filter((c) => mutes.isMuted(c.id))}
          onUnmute={(id) => void mutes.toggle(id)}
          onQuiet={() => setQuietOpen(true)}
          onMarket={openMarket}
          onClose={() => setMine(null)}
        />
      )}
      {quietOpen && <QuietHours onClose={() => setQuietOpen(false)} />}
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
          onClose={() => setMaking(false)}
          onMade={(id) => {
            setMaking(false);
            void reloadParties().then(() => openParty(id));
          }}
        />
      )}
      {sheet && developer && <DockSettings tab={sheet.tab} edit={sheet.edit} onClose={closeSheet} />}
      {picked && (
        <ProfileCard
          m={picked}
          roles={rolesOf(picked.key)}
          look={looks[picked.role === "developer" ? devId : picked.key]}
          onSettings={
            picked.you
              ? () => {
                  setPicked(null);
                  openMine("me");
                }
              : undefined
          }
          manage={developer && picked.role === "verified" && !picked.you && accounts.some((a) => a.id === picked.key) ? <RolePicker user={picked.key} /> : undefined}
          onReport={
            picked.role === "verified" && !picked.you && accounts.some((a) => a.id === picked.key)
              ? () => {
                  setPicked(null);
                  setReported({ id: picked.key, name: picked.name });
                }
              : undefined
          }
          onClose={closePicked}
        />
      )}
      {reported && <ReportMember user={reported.id} name={reported.name} onClose={() => setReported(null)} />}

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
