"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { clock, readCode, showCode, watchError, type WatchItem } from "@/lib/watch";
import { useInside, usePartyChat, type Party } from "@/lib/watchParty";
import { useWatch } from "@/lib/watchRoom";
import { useTyping } from "@/lib/chatTyping";
import { withoutEmotes } from "@/lib/emoteNames";
import { EmojiPicker } from "./EmojiPicker";
import { Icon } from "../ui/Icon";
import { ConfirmModal, Modal, ModalHead } from "../ui/Modal";
import { Friends } from "../ui/pond/PixelFriend";
import { Composer, Line, MessageMenu, ReactorsModal, ReportModal, TypingLine, type Actions } from "./Chat";
import { WordPicker, WordSheet } from "./WordSheet";
import type { useLooks } from "@/lib/dockLooks";
import { countReactions, type ChatMessage, type Role } from "@/lib/chat";
import { CategoryLabel, type Account } from "./Members";
import { Face, useDesk, WatchRoomView } from "./Watch";

/** How many people the server lets in, with the room admin. */
const maxIn = (open: boolean) => (open ? 30 : 10);

async function ask(fn: string, args: Record<string, unknown>): Promise<string | null> {
  const { error } = await createClient().rpc(fn, args);
  return error ? watchError(error.message) : null;
}

const nameIn = (accounts: Account[], id: string | null) => accounts.find((a) => a.id === id)?.name ?? "A member";

/** The category of the watch rooms: the channel where they are made, then every room. A lock means it needs a code. When it is closed, only the open place and invitations show, like in the other categories. */
export function PartyNav({ shut, onShut, onMenu, name, lobby, parties, accounts, open, guest, onLobby, onOpen }: { shut: boolean; onShut: () => void; onMenu: (e: React.MouseEvent) => void; name: string; lobby: boolean; parties: Party[]; accounts: Account[]; open: string | null; guest: boolean; onLobby: () => void; onOpen: (id: string) => void }) {
  const list = parties.filter((p) => !shut || p.id === open || p.mine === "invited").sort((a, b) => Number(!a.mine) - Number(!b.mine));
  const look = (on: boolean) => `tap flex min-h-[44px] w-full items-center gap-1.5 rounded-xl px-3 text-left text-[15px] ${on ? "bg-ink/[0.07] font-semibold text-ink" : "text-mute hover:bg-ink/[0.04] hover:text-ink"}`;
  return (
    <section aria-label="Watch rooms" className="mt-4 flex flex-col gap-1">
      <CategoryLabel shut={shut} onShut={onShut} onMenu={onMenu}>
        Watch rooms
      </CategoryLabel>
      {(!shut || lobby) && (
        <button type="button" onClick={onLobby} aria-current={lobby ? "page" : undefined} className={look(lobby)}>
          <Icon name="hash" size={17} className="shrink-0" />
          <span className="min-w-0 flex-1 truncate">{name}</span>
          {guest && <Icon name="lock" size={14} />}
        </button>
      )}
      {list.map((p) => (
        <button key={p.id} type="button" onClick={() => onOpen(p.id)} aria-current={open === p.id ? "page" : undefined} className={look(open === p.id)}>
          <Icon name={p.open ? "play" : "lock"} size={16} className="shrink-0" />
          <span className="min-w-0 flex-1 truncate">{p.name}</span>
          {!p.open && <span className="sr-only">locked</span>}
          {p.mine === "invited" ? (
            <span className="shrink-0 rounded-full bg-co px-2 text-[12px] font-semibold leading-[20px] text-white" title={`${nameIn(accounts, p.owner_id)} invites you`}>
              invitation
            </span>
          ) : p.closesAt !== null ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-badbg px-2 text-[12px] font-semibold leading-[20px] text-bad" title="Nobody is inside. The room closes when the time is over.">
              <Icon name="timer" size={13} />
              <Closing at={p.closesAt} />
              <span className="sr-only">Nobody is inside, the room closes soon</span>
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center gap-1 text-[12.5px]" aria-label={`${p.people} inside`}>
              <Icon name="users" size={14} />
              {p.people}
            </span>
          )}
        </button>
      ))}
    </section>
  );
}

/** Nobody is inside: the time until the room closes. */
export function Closing({ at }: { at: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(t);
  }, []);
  return (
    <span className="tabular-nums" aria-hidden="true">
      {clock(Math.max(0, Math.ceil((at - now) / 1000)))}
    </span>
  );
}

/** The box for a room code. An invite link works too. */
export function CodeForm({ code = "", focus, onJoined }: { code?: string; focus?: boolean; onJoined: (id: string) => void }) {
  const [text, setText] = useState(code);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function join(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const c = readCode(text);
    if (!c) return setErr("A room code has 8 letters and numbers, like ABCD-2345.");
    setBusy(true);
    const { data, error } = await createClient().rpc("watch_join", { p_code: c });
    if (!error && typeof data === "string") return onJoined(data);
    setErr(watchError(error?.message));
    setBusy(false);
  }
  return (
    <form onSubmit={(e) => void join(e)} className="flex w-full flex-col gap-2 text-left">
      <span className="flex items-center gap-1.5 rounded-2xl bg-soft p-1.5 ring-co/50 focus-within:ring-2">
        <input autoFocus={focus} value={text} onChange={(e) => setText(e.target.value)} maxLength={200} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="ABCD-2345" aria-label="Room code" className="min-h-[44px] min-w-0 flex-1 bg-transparent pl-2.5 text-[17px] font-bold uppercase tracking-[0.08em] outline-none placeholder:font-normal placeholder:text-mute" />
        <button type="submit" disabled={busy || !text.trim()} className="press tap min-h-[44px] shrink-0 rounded-xl bg-co px-5 text-[15px] font-semibold text-white disabled:opacity-50">
          {busy ? "…" : "Join"}
        </button>
      </span>
      <Problem text={err} />
    </form>
  );
}

/** Come in with a code or an invite link. */
export function JoinPartyModal({ code, onClose, onJoined }: { code: string; onClose: () => void; onJoined: (id: string) => void }) {
  return (
    <Modal onClose={onClose} labelledBy="party-join" width={400}>
      <ModalHead id="party-join" title="Join with a code" onClose={onClose} note="Ask the room admin for the code. The people in the room will see your name." />
      <CodeForm code={code} focus onJoined={onJoined} />
    </Modal>
  );
}

/** The code of your own room, to give to friends. Taking someone out changes it, so it is asked for again then. */
function CodeBox({ party }: { party: Party }) {
  const [code, setCode] = useState<string | null>(null);
  const [copied, setCopied] = useState<"code" | "link" | "no" | null>(null);
  const inside = party.members.length;
  useEffect(() => {
    let stop = false;
    void createClient()
      .rpc("watch_code", { p_room: party.id })
      .then(({ data }) => !stop && typeof data === "string" && setCode(data));
    return () => {
      stop = true;
    };
  }, [party.id, inside]);
  if (!code) return null;
  const copy = async (what: "code" | "link") => {
    try {
      await navigator.clipboard.writeText(what === "code" ? showCode(code) : `${window.location.origin}/announcements?room=${code}`);
      setCopied(what);
    } catch {
      setCopied("no");
    }
  };
  const act = "press tap inline-flex min-h-[46px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-soft px-2 text-[15px] font-semibold hover:bg-line";
  return (
    <div>
      <strong className="block select-all rounded-2xl bg-hl/60 py-3 text-center text-[28px] leading-none tracking-[0.1em]">{showCode(code)}</strong>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => void copy("code")} className={act}>
          <Icon name={copied === "code" ? "check" : "copy"} size={17} />
          {copied === "code" ? "Copied" : "Copy code"}
        </button>
        <button type="button" onClick={() => void copy("link")} className={act}>
          <Icon name={copied === "link" ? "check" : "link"} size={17} />
          {copied === "link" ? "Copied" : "Copy link"}
        </button>
      </div>
      <p role="status" className="mt-1.5 text-[13px] text-mute empty:hidden">
        {copied === "no" ? "Copying didn’t work. Select the code and copy it yourself." : ""}
      </p>
    </div>
  );
}

/** Pick people from the member list. */
function People({ accounts, picked, room, onToggle }: { accounts: Account[]; picked: string[]; room: number; onToggle: (id: string) => void }) {
  const [q, setQ] = useState("");
  const list = accounts.filter((a) => a.name.toLocaleLowerCase("tr").includes(q.trim().toLocaleLowerCase("tr"))).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="flex flex-col gap-2">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a member" aria-label="Find a member" className="min-h-[44px] rounded-xl border-2 border-line bg-paper px-3 text-[16px] outline-none placeholder:text-mute focus:border-co" />
      <ul className="max-h-[230px] overflow-y-auto overscroll-contain">
        {list.slice(0, 60).map((a) => {
          const on = picked.includes(a.id);
          return (
            <li key={a.id}>
              <label className={`flex min-h-[46px] cursor-pointer items-center gap-2.5 rounded-xl px-2 text-[15.5px] ${on ? "bg-co/[0.08]" : "hover:bg-soft"}`}>
                <input type="checkbox" checked={on} disabled={!on && picked.length >= room} onChange={() => onToggle(a.id)} className="h-[18px] w-[18px] shrink-0 accent-[rgb(var(--co))]" />
                <Face a={a} />
                <span className="min-w-0 truncate">{a.name}</span>
              </label>
            </li>
          );
        })}
        {list.length === 0 && <li className="px-2 py-3 text-[14.5px] text-mute">Nobody with this name.</li>}
      </ul>
    </div>
  );
}

/** Ask the chosen people one by one; says who can't be asked. */
async function inviteAll(room: string, ids: string[], accounts: Account[]): Promise<string | null> {
  const failed = (await Promise.all(ids.map(async (id) => ((await ask("watch_invite", { p_room: room, p_user: id })) ? id : null)))).filter((x): x is string => x !== null);
  return failed.length ? `${failed.map((id) => nameIn(accounts, id)).join(", ")} can’t be invited right now.` : null;
}

const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

/** The two kinds of room. */
export function Doors({ open, onPick }: { open: boolean; onPick: (open: boolean) => void }) {
  return (
    <fieldset>
      <legend className="sr-only">Who can come in?</legend>
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-soft p-1">
        {[
          { v: true, t: "Open", d: "For everyone" },
          { v: false, t: "Locked", d: "With a code" },
        ].map((o) => (
          <label key={o.t} className={`relative flex cursor-pointer items-center justify-center gap-2 rounded-xl px-1 py-2 text-left focus-within:ring-2 focus-within:ring-co/60 ${open === o.v ? "bg-paper shadow-[0_1px_4px_rgb(0_0_0/0.18)]" : "opacity-60 hover:opacity-100"}`}>
            <input type="radio" name="party-open" checked={open === o.v} onChange={() => onPick(o.v)} className="sr-only" />
            <Icon name={o.v ? "users" : "lock"} size={20} className="shrink-0 text-co" />
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold leading-tight">{o.t}</span>
              <span className="block text-[12.5px] leading-tight text-mute">{o.d}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export const nameField = "min-h-[50px] w-full rounded-2xl bg-soft px-4 text-[16px] outline-none ring-co/50 placeholder:text-mute focus:ring-2";

export function Problem({ text }: { text: string | null }) {
  return text ? (
    <p role="alert" className="rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad">
      {text}
    </p>
  ) : null;
}

/** The code, and the member list to invite from. */
function InviteModal({ party, accounts, onClose, reload }: { party: Party; accounts: Account[]; onClose: () => void; reload: () => Promise<void> }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const taken = party.members.filter((m) => m.status === "joined" || m.status === "invited").length;
  const free = accounts.filter((a) => a.id !== party.owner_id && !party.members.some((m) => m.user_id === a.id && m.status !== "removed"));
  const max = maxIn(party.open);
  return (
    <Modal onClose={onClose} labelledBy="party-invite" width={420}>
      <ModalHead id="party-invite" title="Invite friends" onClose={onClose} note="Send them the code or the link." />
      <CodeBox party={party} />
      <h3 className="mb-1.5 mt-5 text-[15px] font-bold">Or pick a member</h3>
      {taken >= max ? (
        <p className="text-[14.5px] text-mute">The room is full: {max} people.</p>
      ) : (
        <>
          <People accounts={free} picked={picked} room={max - taken} onToggle={(id) => setPicked((l) => toggle(l, id))} />
          {picked.length > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const problem = await inviteAll(party.id, picked, accounts);
                setPicked([]);
                await reload();
                setBusy(false);
                setNote(problem);
                if (!problem) onClose();
              }}
              className="btn btn-primary press mt-3 min-h-[50px] w-full disabled:opacity-50"
            >
              {busy ? "Inviting…" : `Invite ${picked.length}`}
            </button>
          )}
        </>
      )}
      <div className="mt-3 empty:hidden">
        <Problem text={note} />
      </div>
    </Modal>
  );
}

/** Who is in the room. The admin can take people out. */
function PeopleList({ party, me, accounts, reload }: { party: Party; me: string; accounts: Account[]; reload: () => Promise<void> }) {
  const [note, setNote] = useState<string | null>(null);
  return (
    <>
      <ul>
        {party.members
          .filter((m) => m.status === "joined" || m.status === "invited")
          .map((m) => {
            const a = accounts.find((x) => x.id === m.user_id);
            return (
              <li key={m.id} className="flex min-h-[48px] items-center gap-2.5 text-[15.5px]">
                <Face a={a ?? { name: "?", avatar: null }} />
                <span className="min-w-0 flex-1 truncate">
                  {m.user_id === me ? "You" : (a?.name ?? "A member")}
                  {(m.user_id === party.owner_id || m.status === "invited") && <span className="text-[13.5px] text-mute"> · {m.status === "invited" ? "invited" : "room admin"}</span>}
                </span>
                {party.owner_id === me && m.user_id !== me && (
                  <button type="button" onClick={() => void ask("watch_kick", { p_room: party.id, p_user: m.user_id }).then((e) => (setNote(e), reload()))} className="tap min-h-[40px] rounded-lg px-2 text-[14px] font-semibold text-bad hover:bg-badbg">
                    {m.status === "invited" ? "Take back" : "Remove"}
                  </button>
                )}
              </li>
            );
          })}
      </ul>
      <Problem text={note} />
    </>
  );
}

function PeopleModal(p: { party: Party; me: string; accounts: Account[]; onClose: () => void; reload: () => Promise<void> }) {
  return (
    <Modal onClose={p.onClose} labelledBy="party-people" width={400}>
      <ModalHead id="party-people" title="In this room" onClose={p.onClose} />
      <PeopleList {...p} />
    </Modal>
  );
}

/** For the room admin: the name, the door, the controls, the people. */
function SettingsModal({ party, me, accounts, onClose, reload }: { party: Party; me: string; accounts: Account[]; onClose: () => void; reload: () => Promise<void> }) {
  const [name, setName] = useState(party.name);
  const [open, setOpen] = useState(party.open);
  const [shared, setShared] = useState(party.shared);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const changed = name.trim() !== party.name || open !== party.open || shared !== party.shared;
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const problem = await ask("watch_settings", { p_room: party.id, p_name: name, p_open: open, p_shared: shared });
    await reload();
    setBusy(false);
    setErr(problem);
    if (!problem) onClose();
  }
  return (
    <Modal onClose={onClose} labelledBy="party-settings" width={420}>
      <ModalHead id="party-settings" title="Room settings" onClose={onClose} />
      <form onSubmit={(e) => void save(e)} className="flex flex-col gap-3.5">
        <input required minLength={2} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} aria-label="Name of the room" className={nameField} />
        <Doors open={open} onPick={setOpen} />
        {open && !party.open && <p className="text-[13.5px] text-mute">Everyone who comes in can read the old messages too.</p>}
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-[15px]">
          <input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} className="h-[18px] w-[18px] shrink-0 accent-[rgb(var(--co))]" />
          Everyone can play, pause and choose
        </label>
        <Problem text={err} />
        {changed && (
          <button type="submit" disabled={busy || name.trim().length < 2} className="btn btn-primary press min-h-[50px] w-full disabled:opacity-50">
            {busy ? "Saving…" : "Save"}
          </button>
        )}
      </form>
      <h3 className="mb-1 mt-4 border-t border-line pt-4 text-[15px] font-bold">People</h3>
      <PeopleList party={party} me={me} accounts={accounts} reload={reload} />
    </Modal>
  );
}

/** The chat of the room, made of the same lines, menu and message box as #general. */
function PartyChat({ items, current, pictures, duck, party, me, accounts, looks, roleOf, onProfile, onLast }: { /** The duck has no dock on this page: it comes to visit from outside. */ duck: boolean; items: WatchItem[]; /** The video on the screen. */ current: WatchItem | null; /** This page already asks YouTube for things. */ pictures: boolean; party: Party; me: string; accounts: Account[]; onLast: (id: number) => void } & Dressed) {
  const { messages, reactions, mark, reload } = usePartyChat(party.id);
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [menuFor, setMenuFor] = useState<ChatMessage | null>(null);
  const [emojiFor, setEmojiFor] = useState<ChatMessage | null>(null);
  const [reactorsOf, setReactorsOf] = useState<ChatMessage | null>(null);
  const [reporting, setReporting] = useState<ChatMessage | null>(null);
  const [deleting, setDeleting] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<{ id: number; body: string } | null>(null);
  const [picking, setPicking] = useState<ChatMessage | null>(null);
  const [word, setWord] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  const [showBlocked, setShowBlocked] = useState<Set<number>>(new Set());
  // Who types goes out over a live line that every page can hear, so a locked room doesn't use it.
  const { typing, tell } = useTyping(`room-${party.id}`, me, party.open);
  useEffect(() => {
    let stop = false;
    void createClient()
      .from("chat_blocks")
      .select("blocked_id")
      .then(({ data }) => !stop && setBlocked(new Set(((data as { blocked_id: string }[] | null) ?? []).map((b) => b.blocked_id))));
    return () => {
      stop = true;
    };
  }, []);
  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(null), 6000);
    return () => window.clearTimeout(t);
  }, [note]);

  const list = useRef<HTMLDivElement>(null);
  const last = messages?.at(-1)?.id;
  useEffect(() => {
    if (last !== undefined) onLast(last);
  }, [last, onLast]);
  /** The newest message is in view, also when the video opens and the chat gets less room. Who reads older ones stays there. */
  const low = useRef(true);
  const inside = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const down = () => low.current && el.scrollTo({ top: el.scrollHeight });
    const size = new ResizeObserver(down);
    size.observe(el);
    if (inside.current) size.observe(inside.current);
    return () => size.disconnect();
  }, []);

  const lines = useMemo<ChatMessage[]>(() => (messages ?? []).map((m) => ({ ...m, channel: party.id, author_avatar: null, thread_root: null, pinned: false })), [messages, party.id]);
  const byId = useMemo(() => new Map(lines.map((m) => [m.id, m])), [lines]);
  const counted = useMemo(() => countReactions(reactions, me), [reactions, me]);
  const people = useMemo(() => accounts.filter((a) => party.members.some((m) => m.user_id === a.id && m.status === "joined")), [accounts, party.members]);
  const devIds = useMemo(() => new Set(accounts.filter((a) => a.developer).map((a) => a.id)), [accounts]);
  const myTag = useMemo(() => {
    const n = accounts.find((a) => a.id === me)?.name;
    return n ? `@${n.replace(/\s+/g, "")}`.toLowerCase() : null;
  }, [accounts, me]);
  const who = (id: number, emoji: string) =>
    reactions
      .filter((r) => r.message_id === id && r.emoji === emoji)
      .map((r) => (r.user_id === me ? "You" : nameIn(accounts, r.user_id)))
      .join(", ");
  const say = (problem: string | null) => setNote(problem ? { text: problem, bad: true } : null);

  async function react(m: ChatMessage, emoji: string) {
    setMenuFor(null);
    setEmojiFor(null);
    const mine = { message_id: m.id, user_id: me, emoji };
    mark(mine, !reactions.some((r) => r.message_id === m.id && r.user_id === me && r.emoji === emoji));
    const problem = await ask("watch_react", { p_id: m.id, p_emoji: emoji });
    if (!problem) return;
    say(problem);
    reload();
  }
  async function saveEdit() {
    if (!editing) return;
    const problem = await ask("watch_edit", { p_id: editing.id, p_body: editing.body });
    say(problem);
    if (problem) return;
    setEditing(null);
    reload();
  }
  async function block(m: ChatMessage) {
    const id = m.author_id!;
    const on = !blocked.has(id);
    setMenuFor(null);
    const problem = await ask("chat_block", { p_user: id, p_on: on });
    if (problem) return say(problem);
    setBlocked((b) => new Set(on ? [...b, id] : [...b].filter((x) => x !== id)));
    setNote({ text: on ? `You won’t see ${m.author_name}’s messages. Unblock any time from the same menu.` : `${m.author_name} is unblocked.`, bad: false });
  }
  async function copy(m: ChatMessage) {
    setMenuFor(null);
    try {
      await navigator.clipboard.writeText(m.body);
      setNote({ text: "Copied.", bad: false });
    } catch {
      setNote({ text: "Your browser didn’t allow copying.", bad: true });
    }
  }

  const titleOf = (m: ChatMessage) => (m.author_id === null ? /^Now playing: (.+)$/s.exec(m.body)?.[1] : undefined);
  const newest = lines.findLast((m) => titleOf(m))?.id;
  const actions: Actions = {
    me,
    roleOf,
    devIds,
    blocked,
    reactions: counted,
    whoReacted: who,
    votes: new Map(),
    vote: () => {},
    endPoll: () => {},
    nameOf: (id) => nameIn(accounts, id),
    canModerate: false,
    threadCount: new Map(),
    byId,
    react: (m, e) => void react(m, e),
    reply: setReplyTo,
    openThread: () => {},
    menu: setMenuFor,
    profile: onProfile,
    showBlocked,
    reveal: (id) => setShowBlocked((x) => new Set(x).add(id)),
    editing,
    setEditing,
    saveEdit: () => void saveEdit(),
    highlight: null,
    word: setWord,
    thank: () => {},
    corrected: new Set(),
    forMe: (m) =>
      m.author_id === null || m.author_id === me
        ? null
        : m.reply_to && byId.get(m.reply_to)?.author_id === me
          ? "reply"
          : myTag &&
              m.body
                .toLowerCase()
                .split(/[^\p{L}\p{N}_@]+/u)
                .includes(myTag)
            ? "mention"
            : null,
    picOf: (m) => accounts.find((a) => a.id === m.author_id)?.avatar ?? null,
    frameOf: (m) => looks[m.author_id ?? ""]?.frame,
    filmOf: (m) => {
      const title = titleOf(m);
      if (!title) return null;
      const on = m.id === newest && current?.title.startsWith(title);
      const i = on ? current : items.find((x) => x.title.startsWith(title));
      return { title, words: [], author: i?.author, length: i?.duration ? clock(i.duration) : null, src: pictures && i ? `https://i.ytimg.com/vi/${i.yt_id}/mqdefault.jpg` : null, over: !on };
    },
    tagOf: (id) => (id === party.owner_id ? "room admin" : null),
  };
  const mineIs = (m: ChatMessage) => m.author_id === me;
  return (
    <>
      <div
        ref={list}
        onScroll={(e) => {
          const el = e.currentTarget;
          if (el.clientHeight) low.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
        }}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3"
        aria-live="polite"
      >
        <div ref={inside}>
          <div className="flex flex-col items-start gap-1 pb-2 pt-5 flat:pt-3">
            <Friends scale={3} className="-ml-1" />
            <h2 className="headword mt-2 max-w-full break-words text-[23px] leading-tight">Welcome to {party.name}</h2>
          </div>
          {messages === null ? (
            <p className="py-6 text-[15px] text-mute">Loading…</p>
          ) : (
            <ol className="flex flex-col">
              {lines.map((m, i) => (
                <Line key={m.id} m={m} prev={lines[i - 1]} a={actions} inThread />
              ))}
            </ol>
          )}
        </div>
      </div>
      <div className="shrink-0 bg-paper px-3 pb-[calc(0.6rem+env(safe-area-inset-bottom))] pt-1 flat:pb-[calc(0.35rem+env(safe-area-inset-bottom))]">
        <TypingLine
          names={typing
            .filter((t) => !blocked.has(t.user))
            .map((t) => people.find((a) => a.id === t.user)?.name)
            .filter((n): n is string => Boolean(n))}
        />
        {note && (
          <p role="status" className={`mb-2 rounded-xl px-3 py-2 text-[14px] ${note.bad ? "bg-badbg text-bad" : "bg-okbg text-ok"}`}>
            {note.text}
          </p>
        )}
        <Composer
          draftId={`${me}.room-${party.id}`}
          placeholder="Write a message"
          pal={duck ? "duck" : true}
          accounts={people}
          me={me}
          replyTo={replyTo}
          onCancelReply={() => setReplyTo(null)}
          onTyping={(on) => tell(on, null)}
          onEditLast={() => {
            const m = [...lines].reverse().find(mineIs);
            if (m) setEditing({ id: m.id, body: m.body });
          }}
          onSend={async (body) => {
            const problem = await ask("watch_say", { p_room: party.id, p_body: body, p_reply: replyTo?.id ?? null });
            say(problem);
            low.current = low.current || !problem;
            reload();
            if (!problem) setReplyTo(null);
            return !problem;
          }}
        />
      </div>

      {menuFor && (
        <MessageMenu
          onClose={() => setMenuFor(null)}
          onReact={(e) => void react(menuFor, e)}
          onMoreEmoji={() => (setMenuFor(null), setEmojiFor(menuFor))}
          items={[
            { icon: "reply", label: "Reply", on: true, run: () => (setMenuFor(null), setReplyTo(menuFor)) },
            { icon: "search", label: "Look up a word", on: true, run: () => (setMenuFor(null), setPicking(menuFor)) },
            { icon: "smile", label: "See reactions", on: Boolean(counted.get(menuFor.id)?.length), run: () => (setMenuFor(null), setReactorsOf(menuFor)) },
            { icon: "copy", label: "Copy text", on: true, run: () => void copy(menuFor) },
            { icon: "edit", label: "Edit", on: mineIs(menuFor), run: () => (setMenuFor(null), setEditing({ id: menuFor.id, body: menuFor.body })) },
            { icon: "flag", label: "Report", on: menuFor.author_id !== null && !mineIs(menuFor), run: () => (setMenuFor(null), setReporting(menuFor)) },
            {
              icon: "block",
              label: `${blocked.has(menuFor.author_id ?? "") ? "Unblock" : "Block"} ${menuFor.author_name}`,
              on: menuFor.author_id !== null && !mineIs(menuFor) && !devIds.has(menuFor.author_id),
              run: () => void block(menuFor),
            },
            { icon: "trash", label: "Delete", on: mineIs(menuFor) || party.owner_id === me, run: () => (setMenuFor(null), setDeleting(menuFor)), danger: true },
          ]}
        />
      )}
      {emojiFor && (
        <Modal onClose={() => setEmojiFor(null)} labelledBy="react-title" width={400}>
          <ModalHead id="react-title" title="Pick a reaction" onClose={() => setEmojiFor(null)} />
          <EmojiPicker onPick={(e) => void react(emojiFor, e)} />
        </Modal>
      )}
      {reactorsOf && <ReactorsModal list={counted.get(reactorsOf.id) ?? []} who={(e) => who(reactorsOf.id, e)} onClose={() => setReactorsOf(null)} />}
      {picking && (
        <WordPicker
          text={withoutEmotes(picking.body)}
          onClose={() => setPicking(null)}
          onPick={(w) => {
            setPicking(null);
            setWord(w);
          }}
        />
      )}
      {word && <WordSheet key={word} word={word} onClose={() => setWord(null)} />}
      {deleting && (
        <ConfirmModal
          title="Delete this message?"
          text="It goes away for everyone."
          confirm="Delete"
          onCancel={() => setDeleting(null)}
          onConfirm={async () => {
            const id = deleting.id;
            setDeleting(null);
            say(await ask("watch_unsay", { p_id: id }));
            reload();
          }}
        />
      )}
      {reporting && (
        <ReportModal
          m={reporting}
          note="The developer gets a copy of only this message. It stays after the room closes. The writer isn’t told who reported it."
          onClose={() => setReporting(null)}
          onSend={async (reason) => {
            const id = reporting.id;
            setReporting(null);
            const p = await ask("watch_report", { p_id: id, p_reason: reason });
            setNote({ text: p ?? "Thanks. The developer will look at it.", bad: Boolean(p) });
          }}
        />
      )}
    </>
  );
}

/** What members wear, and their roles: the same as in the channels. */
type Dressed = { onProfile: (id: string) => void; looks: ReturnType<typeof useLooks>; roleOf: (id: string) => Role | null };

/** A round button in the pill at the top of a room. */
const KEY = "tap inline-flex h-10 min-w-[40px] shrink-0 items-center justify-center gap-1.5 rounded-full text-[14.5px] font-semibold flat:h-9";

/** One watch room, in place of a channel. */
export function PartyRoom({ party, me, accounts, looks, roleOf, onProfile, mod, notice, onMenu, onLeft, onJoined, reload }: { party: Party; me: string; accounts: Account[]; mod: boolean; notice: string | null; onMenu: () => void; onLeft: () => void; /** The code opened this room, or another one. */ onJoined: (id: string) => void; reload: () => Promise<void> } & Dressed) {
  const [watching, setWatching] = useState(false);
  const [last, setLast] = useState<number | null>(null);
  const [panel, setPanel] = useState<"people" | "invite" | "settings" | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [closing, setClosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const joined = party.mine === "joined";
  const owner = party.owner_id === me;
  const w = useWatch(me, joined, watching, party.id);
  const desk = useDesk();
  const host = owner || (w.room?.shared ?? party.shared);
  useInside(joined ? party.id : null, () => void reload());
  const inside = party.members.filter((m) => m.status === "joined");
  const alone = owner && inside.length === 1;
  // The admin changed the name or the lock: the list of rooms has to know too.
  const now = w.room ? `${w.room.name}|${w.room.open}|${w.room.shared}` : null;
  const listed = `${party.name}|${party.open}|${party.shared}`;
  const told = useRef<string | null>(null);
  useEffect(() => {
    if (!now || now === listed || told.current === now) return;
    told.current = now;
    void reload();
  }, [now, listed, reload]);
  const out = party.members.some((m) => m.user_id === me && m.status === "removed");
  const go = async (fn: string, args: Record<string, unknown>, after?: () => void) => {
    setBusy(true);
    const p = await ask(fn, args);
    setErr(p);
    if (!p) after?.();
    await reload();
    setBusy(false);
  };
  const note = err ?? notice;
  return (
    <section aria-label={party.name} className="flex min-h-0 min-w-0 flex-1 flex-col bg-paper flat:pl-[env(safe-area-inset-left)] flat:pr-[env(safe-area-inset-right)]">
      <header className="relative z-[1] flex h-14 shrink-0 items-center gap-1 bg-paper/95 px-2 shadow-[0_1px_0_rgb(var(--ink)/0.06),0_2px_6px_rgb(var(--ink)/0.03)] pt-[env(safe-area-inset-top)] md:h-[64px] md:gap-2 md:px-6 md:pt-0 flat:!h-11 flat:!px-2 flat:!pt-0">
        <button type="button" onClick={onMenu} aria-label="Channels" className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-soft md:hidden flat:!grid">
          <Icon name="menu" />
        </button>
        <span aria-hidden="true" className="hidden h-11 w-11 shrink-0 place-items-center rounded-full bg-soft text-co md:grid flat:!hidden">
          <Icon name={party.open ? "play" : "lock"} size={20} />
        </span>
        <div className="min-w-0 flex-1 pl-0.5 leading-tight md:pl-1">
          <h1 className="truncate text-[16px] font-bold md:text-[17px]">{party.name}</h1>
          <p className="flex min-w-0 items-center gap-1 text-[13px] text-mute flat:sr-only">
            <Icon name={party.open ? "play" : "lock"} size={13} className="shrink-0 text-co md:hidden" />
            <span className="truncate">
              {party.open ? "Open room" : "Locked room"}
              {joined && inside.length > 0 && <span className="max-sm:hidden"> · {inside.length === 1 ? "only you here" : `${inside.length} people here`}</span>}
            </span>
          </p>
        </div>
        {mod && !owner && (
          <button type="button" onClick={() => setClosing(true)} className="tap h-11 shrink-0 rounded-full px-3 text-[14.5px] font-semibold text-mute hover:bg-soft hover:text-ink">
            Close room
          </button>
        )}
        {joined && (
          // One soft pill, like the one under the video.
          <div className="flex shrink-0 items-center gap-0.5 rounded-full bg-soft p-1 flat:p-0.5">
            {owner ? (
              <>
                <button type="button" onClick={() => setPanel("invite")} aria-label="Invite friends" title="Invite friends" className={`${KEY} ${alone ? "bg-co text-white hover:brightness-110 md:px-4" : "hover:bg-paper"}`}>
                  <Icon name="userPlus" size={19} />
                  {alone && <span className="hidden md:inline">Invite friends</span>}
                </button>
                <button type="button" onClick={() => setPanel("settings")} aria-label="Room settings" title="Room settings" className={`${KEY} hover:bg-paper`}>
                  <Icon name="settings" size={19} />
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setPanel("people")} aria-label={`People in the room, ${inside.length}`} title="People in the room" className={`${KEY} px-3 tabular-nums hover:bg-paper`}>
                <Icon name="users" size={19} />
                {inside.length}
              </button>
            )}
            <button type="button" onClick={() => setLeaving(true)} className={`${KEY} bg-paper px-3 text-bad hover:bg-badbg sm:px-4`}>
              Leave
            </button>
          </div>
        )}
      </header>
      {note && (
        <p role="status" className="mx-3 mt-2 rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad">
          {note}
        </p>
      )}
      {joined ? (
        <WatchRoomView w={w} me={me} host={host} accounts={accounts} watching={watching} setWatching={setWatching} party={party.id} last={last}>
          <PartyChat items={w.items} current={w.current} pictures={watching} duck={!(desk && host && watching && w.room?.item_id != null)} party={party} me={me} accounts={accounts} looks={looks} roleOf={roleOf} onProfile={onProfile} onLast={setLast} />
        </WatchRoomView>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-8 text-center">
          <div className="mx-auto flex min-h-full max-w-[400px] flex-col items-center justify-center gap-3">
            <Friends scale={4} act="hop" />
            <h2 className="headword mt-1 max-w-full break-words text-[27px] leading-tight md:text-[32px]">{party.name}</h2>
            <p className="inline-flex max-w-full items-center gap-2 text-[14.5px] text-mute">
              <Face a={accounts.find((a) => a.id === party.owner_id) ?? { name: "?", avatar: null }} size={26} />
              <span className="min-w-0 truncate">
                <strong className="text-ink">{nameIn(accounts, party.owner_id)}</strong> ·{" "}
                {party.closesAt !== null ? (
                  <>
                    nobody inside, closes in <Closing at={party.closesAt} />
                  </>
                ) : (
                  `${party.people} ${party.people === 1 ? "person" : "people"} inside`
                )}
              </span>
            </p>
            {party.mine === "invited" ? (
              <>
                <p className="text-[15.5px] leading-relaxed text-mute">{nameIn(accounts, party.owner_id)} invites you to watch together. If you join, the people in the room see your name.</p>
                <div className="mt-1 flex flex-wrap justify-center gap-2">
                  <button type="button" className="btn btn-primary press mt-1 min-h-[50px] px-7 disabled:opacity-50" disabled={busy} onClick={() => void go("watch_answer", { p_room: party.id, p_yes: true })}>
                    Join the room
                  </button>
                  <button type="button" disabled={busy} onClick={() => void go("watch_answer", { p_room: party.id, p_yes: false }, onLeft)} className="tap min-h-[50px] rounded-2xl bg-soft px-5 font-semibold hover:bg-line">
                    No, thanks
                  </button>
                </div>
              </>
            ) : party.open && !out ? (
              <>
                <p className="text-[15.5px] leading-relaxed text-mute">This room is open. If you join, the people in the room see your name.</p>
                <button type="button" className="btn btn-primary press mt-1 min-h-[50px] px-7 disabled:opacity-50" disabled={busy} onClick={() => void go("watch_enter", { p_room: party.id })}>
                  Join the room
                </button>
              </>
            ) : (
              <>
                <p className="text-[15.5px] leading-relaxed text-mute">{out ? "The room admin took you out. To come back, you need the new code." : "This room is locked. Ask the room admin for the code."} If you join, the people in the room see your name.</p>
                <div className="mt-1 w-full max-w-[320px]">
                  <CodeForm onJoined={onJoined} />
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {panel === "people" && <PeopleModal party={party} me={me} accounts={accounts} onClose={() => setPanel(null)} reload={reload} />}
      {panel === "invite" && <InviteModal party={party} accounts={accounts} onClose={() => setPanel(null)} reload={reload} />}
      {panel === "settings" && <SettingsModal party={party} me={me} accounts={accounts} onClose={() => setPanel(null)} reload={reload} />}
      {closing && <ConfirmModal title="Close this room for everyone?" text="As a moderator you can close rooms that break the rules. Its videos and messages are deleted." confirm="Close and delete" busy={busy} busyLabel="Closing…" onCancel={() => setClosing(false)} onConfirm={() => void go("watch_close", { p_room: party.id }, onLeft).then(() => setClosing(false))} />}
      {leaving && <ConfirmModal title={owner ? "Close this room?" : "Leave this room?"} text={owner ? "You are the room admin. If you leave, the room closes for everyone, and its videos and messages are deleted. They can’t be brought back." : party.open ? "You can come back while the room is open." : "To come back you need a new invitation or the code."} confirm={owner ? "Close and delete" : "Leave"} busy={busy} busyLabel={owner ? "Closing…" : "Leaving…"} onCancel={() => setLeaving(false)} onConfirm={() => void go("watch_leave", { p_room: party.id }, onLeft).then(() => setLeaving(false))} />}
    </section>
  );
}
