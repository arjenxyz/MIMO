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
import { Closing, DoorArt } from "./Lobby";
import { CategoryLabel, type Account } from "./Members";
import { Face, WatchRoomView } from "./Watch";
import { PondScene } from "../ui/pond/PondScene";

/** How many people the server lets in, with the room admin. */
const maxIn = (open: boolean) => (open ? 30 : 10);

async function ask(fn: string, args: Record<string, unknown>): Promise<string | null> {
  const { error } = await createClient().rpc(fn, args);
  return error ? watchError(error.message) : null;
}

const nameIn = (accounts: Account[], id: string | null) => accounts.find((a) => a.id === id)?.name ?? "A member";

/** Watch rooms in the channel list: the channel where they are made, then every room. A lock means it needs a code. */
/** The category of the watch rooms. When it is closed, only the open place and invitations show, like in the other categories. */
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
function CodeForm({ code = "", focus, onJoined }: { code?: string; focus?: boolean; onJoined: (id: string) => void }) {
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
    <form onSubmit={(e) => void join(e)} className="flex w-full flex-col gap-3">
      <input
        autoFocus={focus}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={200}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder="ABCD-2345"
        aria-label="Room code"
        className="min-h-[54px] rounded-xl border border-line bg-paper px-3 text-center text-[22px] font-bold uppercase tracking-[0.12em] outline-none placeholder:font-normal placeholder:text-mute focus:border-co"
      />
      {err && (
        <p role="alert" className="rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad">
          {err}
        </p>
      )}
      <button type="submit" disabled={busy || !text.trim()} className="press tap min-h-[48px] rounded-xl bg-co px-5 font-semibold text-white disabled:opacity-50">
        {busy ? "Joining…" : "Join the room"}
      </button>
    </form>
  );
}

/** Come in with a code or an invite link. */
export function JoinPartyModal({ code, onClose, onJoined }: { code: string; onClose: () => void; onJoined: (id: string) => void }) {
  return (
    <Modal onClose={onClose} labelledBy="party-join" width={400} top={<PondScene h={118} friends />}>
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
  const act = "press tap inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-soft px-3 text-[15px] font-semibold hover:bg-line";
  return (
    <div>
      <strong className="block select-all rounded-2xl bg-hl/60 py-2.5 text-center text-[25px] leading-none tracking-[0.1em]">{showCode(code)}</strong>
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
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a member" aria-label="Find a member" className="min-h-[44px] rounded-xl border border-line bg-paper px-3 text-[16px] outline-none placeholder:text-mute focus:border-co" />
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
function Doors({ open, onPick }: { open: boolean; onPick: (open: boolean) => void }) {
  return (
    <fieldset>
      <legend className="sr-only">Who can come in?</legend>
      <div className="grid grid-cols-2 gap-2">
        {[
          { v: true, t: "Open", d: "Everyone can come in" },
          { v: false, t: "Locked", d: "Code or invitation" },
        ].map((o) => (
          <label key={o.t} className={`flex cursor-pointer flex-col items-center rounded-2xl border px-2 pb-2.5 pt-2 text-center focus-within:ring-2 focus-within:ring-co/40 ${open === o.v ? "border-co bg-co/[0.05]" : "border-line hover:bg-soft"}`}>
            <input type="radio" name="party-open" checked={open === o.v} onChange={() => onPick(o.v)} className="sr-only" />
            <DoorArt open={o.v} className="w-[84px]" />
            <span className="mt-1 text-[15px] font-semibold leading-tight">{o.t}</span>
            <span className="text-[13px] leading-snug text-mute">{o.d}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const nameField = "min-h-[48px] w-full rounded-xl border border-line bg-paper px-3 text-[16px] outline-none placeholder:text-mute focus:border-co";

function Problem({ text }: { text: string | null }) {
  return text ? (
    <p role="alert" className="rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad">
      {text}
    </p>
  ) : null;
}

/** A name and a door. Everything else can wait until the room is there. */
export function NewPartyModal({ onClose, onMade }: { onClose: () => void; onMade: (id: string) => void }) {
  const [name, setName] = useState("");
  const [open, setOpen] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function make(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    // Friends share the controls; a room full of strangers better not. The settings can change it.
    const { data, error } = await createClient().rpc("watch_create", { p_name: name, p_shared: !open, p_open: open });
    if (!error && typeof data === "string") return onMade(data);
    setErr(watchError(error?.message));
    setBusy(false);
  }
  return (
    <Modal onClose={onClose} labelledBy="party-new" width={400} top={<PondScene h={118} act="hop" friends />}>
      <ModalHead id="party-new" title="Create a room" onClose={onClose} />
      <form onSubmit={(e) => void make(e)} className="flex flex-col gap-3.5">
        <input autoFocus required minLength={2} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="Name of the room" aria-label="Name of the room" className={nameField} />
        <Doors open={open} onPick={setOpen} />
        <p className="text-center text-[13.5px] text-mute">Every member sees the room’s name.</p>
        <Problem text={err} />
        <button type="submit" disabled={busy || name.trim().length < 2} className="btn btn-primary press min-h-[50px] w-full disabled:opacity-50">
          {busy ? "Creating…" : "Create the room"}
        </button>
      </form>
    </Modal>
  );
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

/** Messages of one person within a few minutes stand under one name. */
const follows = (a: PartyMessage | undefined, b: PartyMessage) => Boolean(a && a.author_id && a.author_id === b.author_id && Date.parse(b.created_at) - Date.parse(a.created_at) < 5 * 60_000);
const hour = (m: PartyMessage) => new Date(m.created_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

function PartyChat({ party, me, accounts }: { party: Party; me: string; accounts: Account[] }) {
  const { messages, reload } = usePartyChat(party.id);
  const [text, setText] = useState("");
  const { box, put } = useEmojiInto(text, setText, 500);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  const [reporting, setReporting] = useState<PartyMessage | null>(null);
  const [reason, setReason] = useState<string>(REASONS[0]);
  const [more, setMore] = useState<number | null>(null);
  useEffect(() => {
    if (more === null) return;
    const shut = (e: KeyboardEvent) => e.key === "Escape" && setMore(null);
    window.addEventListener("keydown", shut);
    return () => window.removeEventListener("keydown", shut);
  }, [more]);
  const list = useRef<HTMLDivElement>(null);
  const last = messages?.at(-1)?.id;
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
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
  const act = "tap h-8 rounded-lg px-2.5 text-[13px] font-semibold shadow-[inset_0_0_0_1px_rgb(var(--ink)/0.13)] hover:bg-ink/[0.04] max-md:h-10";
  return (
    <>
      <header className="hidden h-11 shrink-0 items-center justify-between px-4 shadow-[0_1px_0_rgb(var(--ink)/0.08)] lg:flex">
        <h2 className="text-[14px] font-bold">Chat</h2>
        <Link href="/rules" className="tap rounded-md text-[13px] text-mute hover:text-ink">
          Rules
        </Link>
      </header>
      <div ref={list} className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-2 pt-3" aria-live="polite">
        <p className="mb-2 flex items-start gap-2 px-4 text-[12.5px] leading-snug text-mute">
          <Icon name={party.open ? "eye" : "lock"} size={14} className="mt-px shrink-0" />
          <span>
            {party.open ? "Every member can come in and read this." : "Only the people in this room read this."} It is deleted when the room closes.{" "}
            <Link href="/rules" className="underline underline-offset-2 hover:text-ink lg:hidden">
              Rules
            </Link>
          </span>
        </p>
        {messages?.map((m, i) => {
          if (m.author_id === null)
            return (
              <p key={m.id} className="my-3 flex items-center gap-2.5 px-4 text-[12.5px] leading-snug text-mute">
                <span className="h-px min-w-3 flex-1 bg-line" aria-hidden="true" />
                <span className="line-clamp-2 max-w-[80%] text-center [overflow-wrap:anywhere]">{m.body}</span>
                <span className="h-px min-w-3 flex-1 bg-line" aria-hidden="true" />
              </p>
            );
          const next = follows(messages[i - 1], m);
          return (
            <div key={m.id} className={`group relative flex gap-2.5 py-0.5 pl-4 pr-11 hover:bg-ink/[0.03] ${next ? "" : "mt-2.5"}`}>
              {next ? (
                <span className="w-[30px] shrink-0 pt-[3px] text-center text-[10.5px] tabular-nums text-mute opacity-0 group-hover:opacity-100" aria-hidden="true">
                  {hour(m)}
                </span>
              ) : (
                <span className="mt-0.5 shrink-0">
                  <Face a={accounts.find((a) => a.id === m.author_id) ?? { name: m.author_name, avatar: null }} size={30} />
                </span>
              )}
              <div className="min-w-0 flex-1">
                {next ? (
                  <span className="sr-only">{m.author_id === me ? "You" : m.author_name}: </span>
                ) : (
                  <p className="flex items-baseline gap-1.5">
                    <span className="truncate text-[14px] font-semibold leading-snug">{m.author_id === me ? "You" : m.author_name}</span>
                    <span className="shrink-0 text-[12px] tabular-nums text-mute">{hour(m)}</span>
                  </p>
                )}
                <p className="whitespace-pre-wrap text-[14.5px] leading-[1.45] [overflow-wrap:anywhere]">
                  <EmoteText text={m.body} />
                </p>
                {more === m.id && (
                  <span className="mb-1 mt-1.5 flex gap-1.5">
                    {m.author_id !== me && (
                      <button type="button" onClick={() => (setMore(null), setReason(REASONS[0]), setReporting(m))} className={act}>
                        Report
                      </button>
                    )}
                    {(m.author_id === me || party.owner_id === me) && (
                      <button
                        type="button"
                        onClick={async () => {
                          setMore(null);
                          const p = await ask("watch_unsay", { p_id: m.id });
                          if (p) setNote({ text: p, bad: true });
                          reload();
                        }}
                        className={`${act} text-bad`}
                      >
                        Delete
                      </button>
                    )}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setMore((x) => (x === m.id ? null : m.id))}
                aria-expanded={more === m.id}
                aria-label={`More for this message: ${emoteWords(m.body).slice(0, 40)}`}
                className={`tap absolute right-2 top-0 grid h-7 w-8 place-items-center rounded-lg text-mute hover:bg-ink/[0.06] hover:text-ink focus-visible:opacity-100 max-md:h-9 ${more === m.id ? "" : "opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-60"}`}
              >
                <Icon name="more" size={16} />
              </button>
            </div>
          );
        })}
        {messages && !messages.some((m) => m.author_id) && <p className="px-4 pt-3 text-[13.5px] text-mute">No messages yet. Say hello!</p>}
      </div>
      <div className="shrink-0 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        {note && (
          <p role="status" className={`mb-2 rounded-lg px-3 py-1.5 text-[13.5px] ${note.bad ? "bg-badbg text-bad" : "bg-okbg text-ok"}`}>
            {note.text}
          </p>
        )}
        <form onSubmit={(e) => void send(e)} className="relative flex items-end gap-0.5 rounded-xl bg-paper p-1 shadow-[inset_0_0_0_1px_rgb(var(--ink)/0.14)] focus-within:shadow-[inset_0_0_0_2px_rgb(var(--co))]">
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
            className="min-h-[36px] bg-transparent px-2.5 py-[6px] text-[16px] outline-none placeholder:text-mute md:text-[14.5px]"
          />
          <EmojiButton onPick={put} />
          <button type="submit" disabled={!text.trim() || busy} aria-label="Send" className="press tap grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-co text-white disabled:!bg-transparent disabled:!text-mute max-md:h-10 max-md:w-10">
            <Icon name="send" size={17} />
          </button>
        </form>
      </div>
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

/** A quiet button with a thin line around it. */
const thin = "tap inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[13.5px] font-semibold shadow-[inset_0_0_0_1px_rgb(var(--ink)/0.13)] hover:bg-ink/[0.04] max-md:h-10";

/** One watch room, in place of a channel. */
export function PartyRoom({ party, me, accounts, mod, notice, onMenu, onLeft, onJoined, reload }: { party: Party; me: string; accounts: Account[]; mod: boolean; notice: string | null; onMenu: () => void; onLeft: () => void; /** The code opened this room, or another one. */ onJoined: (id: string) => void; reload: () => Promise<void> }) {
  const [watching, setWatching] = useState(false);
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
    <section aria-label={party.name} className="flex min-h-0 min-w-0 flex-1 flex-col bg-paper">
      <header className="relative z-[1] flex h-14 shrink-0 items-center gap-1 bg-paper/95 px-2 pt-[env(safe-area-inset-top)] shadow-[0_1px_0_rgb(var(--ink)/0.08)] md:gap-1.5 md:px-5 md:pt-0">
        <button type="button" onClick={onMenu} aria-label="Channels" className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-soft md:hidden">
          <Icon name="menu" />
        </button>
        <span className="mr-1 hidden h-9 w-9 shrink-0 place-items-center rounded-lg bg-co/[0.09] text-co md:grid">
          <Icon name={party.open ? "play" : "lock"} size={17} />
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <h1 className="truncate text-[15.5px] font-bold">{party.name}</h1>
          <p className="truncate text-[12.5px] text-mute">
            {party.open ? "Open room" : "Locked room"}
            {joined && ` · ${Math.max(1, party.people)} inside`}
          </p>
        </div>
        {mod && !owner && (
          <button type="button" onClick={() => setClosing(true)} className={thin}>
            Close room
          </button>
        )}
        {joined && (
          <>
            <button type="button" onClick={() => setPanel("people")} aria-label={`People in the room, ${inside.length}`} title="People" className={`tap h-10 shrink-0 items-center rounded-full px-1.5 hover:bg-soft ${owner ? "hidden sm:inline-flex" : "inline-flex"}`}>
              <span className="flex -space-x-2" aria-hidden="true">
                {inside.slice(0, 4).map((m) => (
                  <Face key={m.id} a={accounts.find((a) => a.id === m.user_id) ?? { name: "?", avatar: null }} size={28} />
                ))}
              </span>
              {inside.length > 4 && <span className="ml-1.5 text-[13px] font-semibold tabular-nums text-mute">+{inside.length - 4}</span>}
            </button>
            {owner && (
              <>
                <button type="button" onClick={() => setPanel("invite")} aria-label="Invite friends" title="Invite friends" className={`${alone ? "press tap inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-co px-3 text-[13.5px] font-semibold text-white hover:brightness-110 max-md:h-10" : thin}`}>
                  <Icon name="userPlus" size={16} />
                  <span className="max-sm:hidden">Invite</span>
                </button>
                <button type="button" onClick={() => setPanel("settings")} aria-label="Room settings" title="Room settings" className="tap grid h-9 w-9 shrink-0 place-items-center rounded-lg text-mute hover:bg-ink/[0.05] hover:text-ink max-md:h-10 max-md:w-10">
                  <Icon name="settings" size={18} />
                </button>
              </>
            )}
            <button type="button" onClick={() => setLeaving(true)} className="tap inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[13.5px] font-semibold text-mute hover:bg-badbg hover:text-bad max-md:h-10">
              <Icon name="exit" size={16} />
              Leave
            </button>
          </>
        )}
      </header>
      {note && (
        <p role="status" className="mx-3 mt-2 rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad">
          {note}
        </p>
      )}
      {joined ? (
        <WatchRoomView w={w} me={me} host={owner || (w.room?.shared ?? party.shared)} accounts={accounts} watching={watching} setWatching={setWatching} party={party.id}>
          <PartyChat party={party} me={me} accounts={accounts} />
        </WatchRoomView>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 text-center">
          <div className="mx-auto flex min-h-full max-w-[440px] flex-col items-center justify-center gap-3">
            <DoorArt open={party.open || party.mine === "invited"} className="w-[190px] md:w-[230px]" />
            <h2 className="headword max-w-full break-words text-[27px] leading-tight">{party.name}</h2>
            <p className="inline-flex max-w-full items-center gap-2 rounded-full bg-soft py-1 pl-1.5 pr-3.5 text-[14.5px]">
              <Face a={accounts.find((a) => a.id === party.owner_id) ?? { name: "?", avatar: null }} size={28} />
              <span className="min-w-0 truncate">
                <strong>{nameIn(accounts, party.owner_id)}</strong> ·{" "}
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
                  <button type="button" disabled={busy} onClick={() => void go("watch_answer", { p_room: party.id, p_yes: true })} className="btn btn-primary press min-h-[50px] px-6">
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
                <button type="button" disabled={busy} onClick={() => void go("watch_enter", { p_room: party.id })} className="btn btn-primary press mt-1 min-h-[50px] px-6">
                  Join the room
                </button>
              </>
            ) : (
              <>
                <p className="text-[15.5px] leading-relaxed text-mute">
                  {out ? "The room admin took you out. To come back, you need the new code." : "This room is locked. Ask the room admin for the code."} If you join, the people in the room see your name.
                </p>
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
      {closing && (
        <ConfirmModal
          title="Close this room for everyone?"
          text="As a moderator you can close rooms that break the rules. Its videos and messages are deleted."
          confirm="Close and delete"
          busy={busy}
          busyLabel="Closing…"
          onCancel={() => setClosing(false)}
          onConfirm={() => void go("watch_close", { p_room: party.id }, onLeft).then(() => setClosing(false))}
        />
      )}
      {leaving && (
        <ConfirmModal
          title={owner ? "Close this room?" : "Leave this room?"}
          text={owner ? "You are the room admin. If you leave, the room closes for everyone, and its videos and messages are deleted. They can’t be brought back." : party.open ? "You can come back while the room is open." : "To come back you need a new invitation or the code."}
          confirm={owner ? "Close and delete" : "Leave"}
          busy={busy}
          busyLabel={owner ? "Closing…" : "Leaving…"}
          onCancel={() => setLeaving(false)}
          onConfirm={() => void go("watch_leave", { p_room: party.id }, onLeft).then(() => setLeaving(false))}
        />
      )}
    </section>
  );
}
