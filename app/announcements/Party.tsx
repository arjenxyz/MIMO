"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { readCode, showCode, watchError } from "@/lib/watch";
import { useInside, usePartyChat, type Party, type PartyMessage } from "@/lib/watchParty";
import { useWatch } from "@/lib/watchRoom";
import { emoteWords, fromBox } from "@/lib/emoteNames";
import { EmojiButton, useEmojiInto } from "./EmojiButton";
import { EmoteText } from "./Emote";
import { EmoteBox } from "./EmoteBox";
import { Icon } from "../ui/Icon";
import { ConfirmModal, Modal, ModalHead } from "../ui/Modal";
import { REASONS } from "./Chat";
import { Cinema, CinemaRoom, Closing, GoldButton, Lamp, PixelDoor, QuietRoom, Rod, SendKey, Stub } from "./Cinema";
import type { useLooks } from "@/lib/dockLooks";
import type { Role } from "@/lib/chat";
import { CategoryLabel, roleColor, type Account } from "./Members";
import { Framed } from "./Wear";
import { Face, WatchRoomView } from "./Watch";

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
        <button type="submit" disabled={busy || !text.trim()} className="press tap min-h-[44px] shrink-0 rounded-xl bg-[#ffcf6e] px-5 text-[15px] font-bold text-[#3a1a12] hover:bg-[#ffe08a] disabled:opacity-50">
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

/** The two kinds of room, as two doors. */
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
            <PixelDoor open={o.v} size={34} />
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

/** The same person writes on, soon after: no second picture and name. */
const follows = (a: PartyMessage | undefined, b: PartyMessage) => a !== undefined && a.author_id === b.author_id && Date.parse(b.created_at) - Date.parse(a.created_at) < 300_000;

function PartyChat({ party, me, accounts, looks, roleOf, onLast }: { party: Party; me: string; accounts: Account[]; onLast: (id: number) => void } & Dressed) {
  const { messages, reload } = usePartyChat(party.id);
  const [text, setText] = useState("");
  const { box, put } = useEmojiInto(text, setText, 500);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  const [reporting, setReporting] = useState<PartyMessage | null>(null);
  const [reason, setReason] = useState<string>(REASONS[0]);
  const [more, setMore] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<PartyMessage | null>(null);
  useEffect(() => {
    if (more === null) return;
    const shut = (e: KeyboardEvent) => e.key === "Escape" && setMore(null);
    window.addEventListener("keydown", shut);
    return () => window.removeEventListener("keydown", shut);
  }, [more]);
  const list = useRef<HTMLDivElement>(null);
  const last = messages?.at(-1)?.id;
  useEffect(() => {
    if (last !== undefined) onLast(last);
  }, [last, onLast]);
  /** The newest message is in view. It stays there when the video opens and the chat gets less room. */
  const low = useRef(true);
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const down = () => el.scrollTo({ top: el.scrollHeight });
    low.current = true;
    down();
    const size = new ResizeObserver(() => low.current && down());
    size.observe(el);
    return () => size.disconnect();
  }, [last]);
  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = fromBox(text).trim();
    if (!body || busy) return;
    setBusy(true);
    const problem = await ask("watch_say", { p_room: party.id, p_body: body });
    setBusy(false);
    setNote(problem ? { text: problem, bad: true } : null);
    if (!problem) setText("");
    reload();
  }
  const act = "tap min-h-[36px] rounded-lg bg-soft px-3 text-[13.5px] font-semibold hover:bg-line";
  return (
    <>
      <div
        ref={list}
        onScroll={(e) => {
          const el = e.currentTarget;
          if (el.clientHeight) low.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        }}
        className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-2 py-2 lg:py-3"
        aria-live="polite"
      >
        <div className="mb-1 flex items-center gap-1 px-1">
          <Lamp />
          <p className="min-w-0 flex-1 text-center text-[12.5px] lg:text-[13px] leading-snug text-mute">
            {party.open ? "Every member can come in and read this." : "Only the people in this room read this."} It is deleted when the room closes.{" "}
            <Link href="/rules" className="underline underline-offset-2 hover:text-ink">
              Rules
            </Link>
          </p>
          <Lamp />
        </div>
        {messages?.map((m, n) => {
          if (m.author_id === null) {
            if (m.body.startsWith("Now playing: ")) return <Stub key={m.id} label="Now playing" title={m.body.slice(13)} />;
            return (
              <p key={m.id} className="mt-2 flex items-center gap-3 px-2 py-1 text-[14px] leading-5 text-mute">
                <span className="grid w-[38px] shrink-0 place-items-center">
                  <PixelDoor open size={18} />
                </span>
                <span className="min-w-0 break-words">{m.body}</span>
              </p>
            );
          }
          const role = roleOf(m.author_id);
          const grouped = follows(messages[n - 1], m);
          const at = new Date(m.created_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
          const mine = m.author_id === me;
          const says = emoteWords(m.body).slice(0, 40);
          const report = () => {
            setMore(null);
            setReason(REASONS[0]);
            setReporting(m);
          };
          const remove = () => {
            setMore(null);
            setDeleting(m);
          };
          const canDelete = mine || party.owner_id === me;
          return (
            // The same lines as in a channel of The Dock.
            <article key={m.id} className={`group relative rounded-md px-2 py-0.5 hover:bg-ink/[0.04] lg:py-1 ${grouped ? "" : "mt-1.5 lg:mt-2"}`}>
              <div className="flex gap-3">
                {grouped ? (
                  <span className="w-[38px] shrink-0 pt-1 text-right text-[11px] tabular-nums text-mute opacity-0 group-hover:opacity-100">{at}</span>
                ) : (
                  <Framed item={looks[m.author_id]?.frame} size={38}>
                    <Face a={accounts.find((a) => a.id === m.author_id) ?? { name: m.author_name, avatar: null }} size={38} />
                  </Framed>
                )}
                <div className="min-w-0 flex-1">
                  {!grouped && (
                    <p className="flex items-center gap-x-2 leading-tight">
                      <span className={`truncate font-semibold ${role ? "role-name" : ""}`} style={roleColor(role)}>
                        {m.author_name}
                      </span>
                      {m.author_id === party.owner_id && <span className="shrink-0 bg-[#ffcf6e] px-1.5 text-[11px] font-bold leading-[17px] text-[#3a1a12]">room admin</span>}
                      <time dateTime={m.created_at} className="shrink-0 text-[12.5px] text-mute">
                        {at}
                      </time>
                    </p>
                  )}
                  <p className="whitespace-pre-wrap break-words text-[15.5px] leading-normal lg:text-[16px] lg:leading-relaxed">
                    <EmoteText text={m.body} />
                  </p>
                  {more === m.id && (
                    <span className="mt-1 flex gap-1.5 md:hidden">
                      {!mine && (
                        <button type="button" onClick={report} className={act}>
                          Report
                        </button>
                      )}
                      {canDelete && (
                        <button type="button" onClick={remove} className={`${act} text-bad`}>
                          Delete
                        </button>
                      )}
                    </span>
                  )}
                </div>
                {/* A phone has no hover, so its menu button is always there. */}
                <button type="button" onClick={() => setMore((x) => (x === m.id ? null : m.id))} aria-expanded={more === m.id} aria-label={`More for this message: ${says}`} className="tap -mr-1 grid h-7 w-9 shrink-0 place-items-center rounded-full text-mute hover:bg-soft md:hidden">
                  <Icon name="more" size={22} />
                </button>
              </div>
              <div className="absolute -top-3.5 right-2 hidden gap-0.5 rounded-lg bg-soft p-0.5 shadow-[0_2px_10px_rgb(0_0_0/0.35)] md:group-focus-within:flex md:group-hover:flex">
                {!mine && (
                  <button type="button" onClick={report} aria-label={`Report: ${says}`} title="Report" className="tap grid h-8 w-8 place-items-center rounded-lg hover:bg-line">
                    <Icon name="flag" size={16} />
                  </button>
                )}
                {canDelete && (
                  <button type="button" onClick={remove} aria-label={`Delete: ${says}`} title="Delete" className="tap grid h-8 w-8 place-items-center rounded-lg text-bad hover:bg-line">
                    <Icon name="trash" size={16} />
                  </button>
                )}
              </div>
            </article>
          );
        })}
        {messages && !messages.some((m) => m.author_id) && <QuietRoom onPick={put} />}
      </div>
      <div className="shrink-0 border-t-4 border-[#8a5641] bg-[#4a2a26] px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-2.5 shadow-[inset_0_4px_0_#5f3830] max-lg:px-2 max-lg:pb-[calc(0.4rem+env(safe-area-inset-bottom))] max-lg:pt-2.5">
        {note && (
          <p role="status" className={`mb-2 rounded-xl px-3 py-2 text-[14px] ${note.bad ? "bg-badbg text-bad" : "bg-okbg text-ok"}`}>
            {note.text}
          </p>
        )}
        <form onSubmit={(e) => void send(e)} className="relative flex items-end gap-1 rounded-md bg-[#1a111e] p-1.5 ring-co/60 focus-within:ring-2">
          <EmoteBox
            ref={box}
            value={text}
            // One message is one paragraph here, so a new line becomes a space.
            onText={(t) => setText(t.replace(/\n/g, " "))}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }}
            rows={1}
            max={500}
            grow={112}
            wrap="min-w-0 flex-1"
            enterKeyHint="send"
            autoComplete="off"
            placeholder="Write in English"
            aria-label="Message to the room"
            className="min-h-[40px] bg-transparent px-2 py-1.5 text-[16px] outline-none placeholder:text-mute"
          />
          <EmojiButton onPick={put} />
          <SendKey disabled={!text.trim() || busy} />
        </form>
      </div>
      {deleting && (
        <ConfirmModal
          title="Delete this message?"
          text={emoteWords(deleting.body).slice(0, 140)}
          confirm="Delete"
          onCancel={() => setDeleting(null)}
          onConfirm={async () => {
            const id = deleting.id;
            setDeleting(null);
            const p = await ask("watch_unsay", { p_id: id });
            if (p) setNote({ text: p, bad: true });
            reload();
          }}
        />
      )}
      {reporting && (
        <Modal onClose={() => setReporting(null)} labelledBy="party-report" width={420}>
          <ModalHead id="party-report" title="Report this message" onClose={() => setReporting(null)} note="The developer gets a copy of only this message. It stays after the room closes. The writer isn’t told who reported it." />
          <p className="mb-3 line-clamp-3 rounded-xl bg-soft px-3 py-2 text-[14px]">
            <span className="font-semibold">{reporting.author_name}:</span> <EmoteText text={reporting.body} line />
          </p>
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 text-[14px] font-semibold">What’s wrong?</legend>
            {REASONS.map((r) => (
              <label key={r} className="flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-lg px-2 text-[15px] hover:bg-soft">
                <input type="radio" name="party-reason" checked={reason === r} onChange={() => setReason(r)} className="h-4 w-4 accent-[rgb(var(--co))]" />
                {r}
              </label>
            ))}
          </fieldset>
          <button
            type="button"
            onClick={async () => {
              const m = reporting;
              setReporting(null);
              const p = await ask("watch_report", { p_id: m.id, p_reason: reason });
              setNote({ text: p ?? "Thanks. The developer will look at it.", bad: Boolean(p) });
            }}
            className="press tap mt-4 min-h-[46px] w-full rounded-xl bg-co font-semibold text-white"
          >
            Send report
          </button>
        </Modal>
      )}
    </>
  );
}

/** What members wear, and their roles: the same as in the channels. */
type Dressed = { looks: ReturnType<typeof useLooks>; roleOf: (id: string) => Role | null };

/** One watch room, in place of a channel. */
export function PartyRoom({ party, me, accounts, looks, roleOf, mod, notice, onMenu, onLeft, onJoined, reload }: { party: Party; me: string; accounts: Account[]; mod: boolean; notice: string | null; onMenu: () => void; onLeft: () => void; /** The code opened this room, or another one. */ onJoined: (id: string) => void; reload: () => Promise<void> } & Dressed) {
  const [watching, setWatching] = useState(false);
  const [last, setLast] = useState<number | null>(null);
  const [full, setFull] = useState(false);
  const [panel, setPanel] = useState<"people" | "invite" | "settings" | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [closing, setClosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const joined = party.mine === "joined";
  const owner = party.owner_id === me;
  const w = useWatch(me, joined, watching, party.id);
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
    <CinemaRoom label={party.name}>
      <header className={`${joined && full ? "hidden md:flex" : "flex"} relative z-[1] h-14 shrink-0 items-center gap-1 px-2 pt-[env(safe-area-inset-top)] md:h-[64px] md:gap-2 md:px-6 md:pt-0`}>
        <button type="button" onClick={onMenu} aria-label="Channels" className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-soft md:hidden">
          <Icon name="menu" />
        </button>
        <PixelDoor open={party.open} size={26} />
        <span className="sr-only">{party.open ? "Open room" : "Locked room"}</span>
        <h1 className="min-w-0 truncate text-[16px] font-bold">{party.name}</h1>
        <span className="ml-auto" />
        {mod && !owner && (
          <button type="button" onClick={() => setClosing(true)} className="tap h-11 shrink-0 rounded-full px-3 text-[14.5px] font-semibold text-mute hover:bg-soft hover:text-ink">
            Close room
          </button>
        )}
        {joined && (
          <>
            {owner ? (
              <>
                <button type="button" onClick={() => setPanel("invite")} aria-label="Invite friends" title="Invite friends" className={`tap grid h-10 w-10 shrink-0 place-items-center rounded-full ${alone ? "bg-[#ffcf6e] text-[#3a1a12]" : "hover:bg-soft"}`}>
                  <Icon name="userPlus" size={20} />
                </button>
                <button type="button" onClick={() => setPanel("settings")} aria-label="Room settings" title="Room settings" className="tap grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-soft">
                  <Icon name="settings" size={20} />
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setPanel("people")} aria-label={`People in the room, ${inside.length}`} className="tap inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-[14.5px] font-semibold hover:bg-soft">
                <Icon name="users" size={19} />
                {inside.length}
              </button>
            )}
            <button type="button" onClick={() => setLeaving(true)} className="tap h-11 shrink-0 rounded-full px-3 text-[14.5px] font-semibold text-bad hover:bg-badbg">
              Leave
            </button>
          </>
        )}
      </header>
      <Rod className={joined && full ? "max-md:hidden" : ""} />
      {note && (
        <p role="status" className="mx-3 mt-2 rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad">
          {note}
        </p>
      )}
      {joined ? (
        <WatchRoomView w={w} me={me} host={owner || (w.room?.shared ?? party.shared)} accounts={accounts} watching={watching} setWatching={setWatching} party={party.id} last={last} onFull={setFull}>
          <PartyChat party={party} me={me} accounts={accounts} looks={looks} roleOf={roleOf} onLast={setLast} />
        </WatchRoomView>
      ) : (
        <Cinema curtains className="flex min-h-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1 overflow-y-auto px-12 py-14 text-center">
            <div className="mx-auto flex min-h-full max-w-[400px] flex-col items-center justify-center gap-3">
              <PixelDoor open={party.open || party.mine === "invited"} size={112} />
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
                    <GoldButton type="button" disabled={busy} onClick={() => void go("watch_answer", { p_room: party.id, p_yes: true })}>
                      Join the room
                    </GoldButton>
                    <button type="button" disabled={busy} onClick={() => void go("watch_answer", { p_room: party.id, p_yes: false }, onLeft)} className="tap min-h-[50px] rounded-2xl bg-soft px-5 font-semibold hover:bg-line">
                      No, thanks
                    </button>
                  </div>
                </>
              ) : party.open && !out ? (
                <>
                  <p className="text-[15.5px] leading-relaxed text-mute">This room is open. If you join, the people in the room see your name.</p>
                  <GoldButton type="button" disabled={busy} onClick={() => void go("watch_enter", { p_room: party.id })} className="mt-1">
                    Join the room
                  </GoldButton>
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
        </Cinema>
      )}
      {panel === "people" && <PeopleModal party={party} me={me} accounts={accounts} onClose={() => setPanel(null)} reload={reload} />}
      {panel === "invite" && <InviteModal party={party} accounts={accounts} onClose={() => setPanel(null)} reload={reload} />}
      {panel === "settings" && <SettingsModal party={party} me={me} accounts={accounts} onClose={() => setPanel(null)} reload={reload} />}
      {closing && <ConfirmModal title="Close this room for everyone?" text="As a moderator you can close rooms that break the rules. Its videos and messages are deleted." confirm="Close and delete" busy={busy} busyLabel="Closing…" onCancel={() => setClosing(false)} onConfirm={() => void go("watch_close", { p_room: party.id }, onLeft).then(() => setClosing(false))} />}
      {leaving && <ConfirmModal title={owner ? "Close this room?" : "Leave this room?"} text={owner ? "You are the room admin. If you leave, the room closes for everyone, and its videos and messages are deleted. They can’t be brought back." : party.open ? "You can come back while the room is open." : "To come back you need a new invitation or the code."} confirm={owner ? "Close and delete" : "Leave"} busy={busy} busyLabel={owner ? "Closing…" : "Leaving…"} onCancel={() => setLeaving(false)} onConfirm={() => void go("watch_leave", { p_room: party.id }, onLeft).then(() => setLeaving(false))} />}
    </CinemaRoom>
  );
}
