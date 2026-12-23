"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { readCode, showCode, watchError } from "@/lib/watch";
import { usePartyChat, type Party, type PartyMessage } from "@/lib/watchParty";
import { useWatch } from "@/lib/watchRoom";
import { Icon } from "../ui/Icon";
import { ConfirmModal, Modal, ModalHead } from "../ui/Modal";
import { REASONS } from "./Chat";
import { DoorArt, TicketArt } from "./Lobby";
import { SectionLabel, type Account } from "./Members";
import { Face, WatchRoomView } from "./Watch";

/** How many people the server lets in, with the room admin. */
const maxIn = (open: boolean) => (open ? 30 : 10);

async function ask(fn: string, args: Record<string, unknown>): Promise<string | null> {
  const { error } = await createClient().rpc(fn, args);
  return error ? watchError(error.message) : null;
}

const nameIn = (accounts: Account[], id: string | null) => accounts.find((a) => a.id === id)?.name ?? "A member";

/** Watch rooms in the channel list: the channel where they are made, then every room. A lock means it needs a code. */
export function PartyNav({ name, lobby, parties, accounts, open, guest, onLobby, onOpen }: { name: string; lobby: boolean; parties: Party[]; accounts: Account[]; open: string | null; guest: boolean; onLobby: () => void; onOpen: (id: string) => void }) {
  const list = [...parties].sort((a, b) => Number(!a.mine) - Number(!b.mine));
  const look = (on: boolean) => `tap flex min-h-[44px] w-full items-center gap-1.5 rounded-xl px-3 text-left text-[15px] ${on ? "bg-ink/[0.07] font-semibold text-ink" : "text-mute hover:bg-ink/[0.04] hover:text-ink"}`;
  return (
    <div className="mt-4 flex flex-col gap-1">
      <SectionLabel>Watch rooms</SectionLabel>
      <button type="button" onClick={onLobby} aria-current={lobby ? "page" : undefined} className={look(lobby)}>
        <Icon name="hash" size={17} className="shrink-0" />
        <span className="min-w-0 flex-1 truncate">{name}</span>
        {guest && <Icon name="lock" size={14} />}
      </button>
      {list.map((p) => (
        <button key={p.id} type="button" onClick={() => onOpen(p.id)} aria-current={open === p.id ? "page" : undefined} className={look(open === p.id)}>
          <Icon name={p.open ? "play" : "lock"} size={16} className="shrink-0" />
          <span className="min-w-0 flex-1 truncate">{p.name}</span>
          {!p.open && <span className="sr-only">locked</span>}
          {p.mine === "invited" ? (
            <span className="shrink-0 rounded-full bg-co px-2 text-[12px] font-semibold leading-[20px] text-white" title={`${nameIn(accounts, p.owner_id)} invites you`}>
              invitation
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center gap-1 text-[12.5px]" aria-label={`${p.people} inside`}>
              <Icon name="users" size={14} />
              {p.people}
            </span>
          )}
        </button>
      ))}
    </div>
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
        className="min-h-[54px] rounded-xl border-2 border-line bg-paper px-3 text-center text-[22px] font-bold uppercase tracking-[0.12em] outline-none placeholder:font-normal placeholder:text-mute focus:border-co"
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
    <Modal onClose={onClose} labelledBy="party-join" width={400}>
      <ModalHead id="party-join" title="Join with a code" onClose={onClose} note="Ask the room admin for the code. The people in the room will see your name." />
      <TicketArt className="mx-auto mb-3 w-[170px]" />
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
  const act = "press tap min-h-[42px] rounded-lg bg-paper px-3 text-[14.5px] font-semibold text-co";
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-hl/60 px-3 py-2">
      <p className="text-[14px] leading-tight">
        Room code
        <strong className="block select-all text-[20px] tracking-[0.08em]">{showCode(code)}</strong>
      </p>
      <span className="ml-auto flex gap-1.5">
        <button type="button" onClick={() => void copy("code")} className={act}>
          {copied === "code" ? "Copied" : "Copy code"}
        </button>
        <button type="button" onClick={() => void copy("link")} className={act}>
          {copied === "link" ? "Copied" : "Copy link"}
        </button>
      </span>
      <p role="status" className="w-full text-[13px] text-mute empty:hidden">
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

export function NewPartyModal({ me, accounts, onClose, onMade }: { me: string; accounts: Account[]; onClose: () => void; onMade: (id: string, note: string | null) => void }) {
  const [name, setName] = useState("");
  const [open, setOpen] = useState(true);
  const [shared, setShared] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function make(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const { data, error } = await createClient().rpc("watch_create", { p_name: name, p_shared: shared, p_open: open });
    if (error || typeof data !== "string") {
      setErr(watchError(error?.message));
      return setBusy(false);
    }
    onMade(data, await inviteAll(data, picked, accounts));
  }
  return (
    <Modal onClose={onClose} labelledBy="party-new" width={460}>
      <ModalHead id="party-new" title="Create a room" onClose={onClose} />
      <form onSubmit={(e) => void make(e)} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1">
          <span className="text-[14px] font-semibold">Name of the room</span>
          <input autoFocus required minLength={2} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="Film night" className="min-h-[46px] rounded-xl border-2 border-line bg-paper px-3 text-[16px] outline-none placeholder:text-mute focus:border-co" />
        </label>
        <fieldset>
          <legend className="mb-1 text-[14px] font-semibold">Who can come in?</legend>
          <div className="grid grid-cols-2 gap-2">
            {[
              { v: true, t: "Open", d: "Every member can come in." },
              { v: false, t: "Locked", d: "You need the code or an invitation." },
            ].map((o) => (
              <label key={o.t} className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 px-2 pb-2.5 pt-2 text-center focus-within:ring-2 focus-within:ring-co/40 ${open === o.v ? "border-co bg-co/[0.05]" : "border-line hover:bg-soft"}`}>
                <input
                  type="radio"
                  name="party-open"
                  checked={open === o.v}
                  onChange={() => {
                    setOpen(o.v);
                    // Friends can share the controls; a room full of strangers better not.
                    setShared(!o.v);
                  }}
                  className="sr-only"
                />
                <DoorArt open={o.v} className="w-[84px]" />
                <span>
                  <span className="block text-[15px] font-semibold">{o.t}</span>
                  <span className="block text-[13px] leading-snug text-mute">{o.d}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-[13.5px] text-mute">Every member sees the name of the room in the list{open ? "" : ", but not who is inside"}.</p>
        </fieldset>
        <fieldset>
          <legend className="mb-1 text-[14px] font-semibold">Who do you invite? (You can also share a code later.)</legend>
          <People accounts={accounts.filter((a) => a.id !== me)} picked={picked} room={maxIn(open) - 1} onToggle={(id) => setPicked((l) => toggle(l, id))} />
        </fieldset>
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-[15px]">
          <input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} className="h-[18px] w-[18px] shrink-0 accent-[rgb(var(--co))]" />
          Everyone in the room can play, pause and choose
        </label>
        <p className="text-[13.5px] leading-relaxed text-mute">When you leave the room, it closes for everyone, and its videos and messages are deleted.</p>
        {err && (
          <p role="alert" className="rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad">
            {err}
          </p>
        )}
        <button type="submit" disabled={busy || name.trim().length < 2} className="press tap min-h-[46px] self-end rounded-xl bg-co px-5 font-semibold text-white disabled:opacity-50">
          {busy ? "Creating…" : "Create the room"}
        </button>
      </form>
    </Modal>
  );
}

/** Who is in the room. The owner invites and removes here. */
function PeopleModal({ party, me, accounts, onClose, reload }: { party: Party; me: string; accounts: Account[]; onClose: () => void; reload: () => Promise<void> }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const owner = party.owner_id === me;
  const inside = party.members.filter((m) => m.status === "joined" || m.status === "invited");
  const free = accounts.filter((a) => !party.members.some((m) => m.user_id === a.id && m.status !== "removed"));
  return (
    <Modal onClose={onClose} labelledBy="party-people" width={460}>
      <ModalHead id="party-people" title={party.name} onClose={onClose} note={party.open ? "This room is open: every member can come in." : "This room is locked: people need the code or an invitation."} />
      <ul>
        {inside.map((m) => {
          const a = accounts.find((x) => x.id === m.user_id);
          return (
            <li key={m.id} className="flex min-h-[48px] items-center gap-2.5 border-b border-line text-[15.5px] last:border-0">
              <Face a={a ?? { name: "?", avatar: null }} />
              <span className="min-w-0 flex-1 truncate">
                {m.user_id === me ? "You" : (a?.name ?? "A member")}
                {(m.user_id === party.owner_id || m.status === "invited") && <span className="text-[13.5px] text-mute"> · {m.status === "invited" ? "invited" : "room admin"}</span>}
              </span>
              {owner && m.user_id !== me && (
                <button type="button" onClick={() => void ask("watch_kick", { p_room: party.id, p_user: m.user_id }).then((e) => (setNote(e), reload()))} className="tap min-h-[40px] rounded-lg px-2 text-[14px] font-semibold text-bad hover:bg-badbg">
                  {m.status === "invited" ? "Take back" : "Remove"}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {owner && (
        <>
          <label className="mt-3 flex min-h-[44px] cursor-pointer items-center gap-2.5 text-[15px]">
            <input type="checkbox" checked={party.shared} onChange={(e) => void ask("watch_share", { p_room: party.id, p_on: e.target.checked }).then((x) => (setNote(x), reload()))} className="h-[18px] w-[18px] shrink-0 accent-[rgb(var(--co))]" />
            Everyone in the room can play, pause and choose
          </label>
          <div className="mt-2">
            <CodeBox party={party} />
            <p className="mt-1.5 text-[13.5px] text-mute">Anyone with a MIMO account and this code can come in. When you remove someone, the code changes{party.open ? ", and they can’t come back unless you invite them" : ""}.</p>
          </div>
          <h3 className="mb-1.5 mt-3 text-[15px] font-bold">Invite more people</h3>
          {inside.length >= maxIn(party.open) ? (
            <p className="text-[14.5px] text-mute">The room is full: {maxIn(party.open)} people.</p>
          ) : (
            <>
              <People accounts={free} picked={picked} room={maxIn(party.open) - inside.length} onToggle={(id) => setPicked((l) => toggle(l, id))} />
              <button
                type="button"
                disabled={!picked.length || busy}
                onClick={async () => {
                  setBusy(true);
                  setNote(await inviteAll(party.id, picked, accounts));
                  setPicked([]);
                  await reload();
                  setBusy(false);
                }}
                className="press tap mt-3 min-h-[46px] w-full rounded-xl bg-co px-5 font-semibold text-white disabled:opacity-40"
              >
                Invite
              </button>
            </>
          )}
        </>
      )}
      {note && (
        <p role="alert" className="mt-3 rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad">
          {note}
        </p>
      )}
    </Modal>
  );
}

function PartyChat({ party, me }: { party: Party; me: string }) {
  const { messages, reload } = usePartyChat(party.id);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  const [reporting, setReporting] = useState<PartyMessage | null>(null);
  const [reason, setReason] = useState<string>(REASONS[0]);
  const list = useRef<HTMLDivElement>(null);
  const last = messages?.at(-1)?.id;
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [last]);
  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    const problem = await ask("watch_say", { p_room: party.id, p_body: body });
    setBusy(false);
    setNote(problem ? { text: problem, bad: true } : null);
    if (!problem) setText("");
    reload();
  }
  const act = "tap min-h-[32px] rounded-lg px-1.5 text-[12.5px] font-semibold text-mute hover:bg-soft hover:text-ink";
  return (
    <>
      <div ref={list} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3" aria-live="polite">
        <p className="mb-3 rounded-xl bg-soft px-3 py-2 text-[13.5px] leading-relaxed text-mute">
          {party.open ? "This room is open: every member can come in and read this." : "Only the people in this room can read this."} It is all deleted when the room closes.{" "}
          <Link href="/rules" className="font-semibold text-co underline underline-offset-2">
            Community rules
          </Link>
        </p>
        {messages?.map((m) =>
          m.author_id === null ? (
            <p key={m.id} className="my-2 text-center text-[13.5px] text-mute">
              {m.body}
            </p>
          ) : (
            <div key={m.id} className="group mb-2">
              <p className="flex items-center gap-2 text-[13px] text-mute">
                <span className="font-semibold text-ink">{m.author_id === me ? "You" : m.author_name}</span>
                {new Date(m.created_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
                <span className="ml-auto flex opacity-0 focus-within:opacity-100 group-hover:opacity-100 max-lg:opacity-100">
                  {m.author_id !== me && (
                    <button type="button" onClick={() => (setReason(REASONS[0]), setReporting(m))} className={act}>
                      Report
                    </button>
                  )}
                  {(m.author_id === me || party.owner_id === me) && (
                    <button
                      type="button"
                      onClick={async () => {
                        const p = await ask("watch_unsay", { p_id: m.id });
                        if (p) setNote({ text: p, bad: true });
                        reload();
                      }}
                      className={act}
                    >
                      Delete
                    </button>
                  )}
                </span>
              </p>
              <p className="whitespace-pre-wrap break-words text-[15.5px] leading-relaxed">{m.body}</p>
            </div>
          ),
        )}
      </div>
      <div className="shrink-0 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        {note && (
          <p role="status" className={`mb-2 rounded-xl px-3 py-2 text-[14px] ${note.bad ? "bg-badbg text-bad" : "bg-okbg text-ok"}`}>
            {note.text}
          </p>
        )}
        <form onSubmit={(e) => void send(e)} className="flex items-center gap-1.5 rounded-xl bg-soft p-1.5 ring-co/40 focus-within:ring-2">
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} autoComplete="off" placeholder="Write in English" aria-label="Message to the room" className="min-h-[42px] min-w-0 flex-1 bg-transparent px-2 text-[16px] outline-none placeholder:text-mute" />
          <button type="submit" disabled={!text.trim() || busy} aria-label="Send" className="press tap grid h-[42px] w-[42px] shrink-0 place-items-center rounded-xl bg-co text-white disabled:opacity-40">
            <Icon name="send" size={18} />
          </button>
        </form>
      </div>
      {reporting && (
        <Modal onClose={() => setReporting(null)} labelledBy="party-report" width={420}>
          <ModalHead id="party-report" title="Report this message" onClose={() => setReporting(null)} note="The developer gets a copy of only this message. It stays after the room closes. The writer isn’t told who reported it." />
          <p className="mb-3 line-clamp-3 rounded-xl bg-soft px-3 py-2 text-[14px]">
            <span className="font-semibold">{reporting.author_name}:</span> {reporting.body}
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

/** One watch room, in place of a channel. */
export function PartyRoom({ party, me, accounts, mod, notice, onMenu, onLeft, onJoined, reload }: { party: Party; me: string; accounts: Account[]; mod: boolean; notice: string | null; onMenu: () => void; onLeft: () => void; /** The code opened this room, or another one. */ onJoined: (id: string) => void; reload: () => Promise<void> }) {
  const [watching, setWatching] = useState(false);
  const [people, setPeople] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [closing, setClosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const joined = party.mine === "joined";
  const owner = party.owner_id === me;
  const w = useWatch(me, joined, watching, party.id);
  const inside = party.members.filter((m) => m.status === "joined");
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
      <header className="relative z-[1] flex h-14 shrink-0 items-center gap-1 bg-paper/95 px-2 pt-[env(safe-area-inset-top)] shadow-[0_1px_0_rgb(var(--ink)/0.06),0_2px_6px_rgb(var(--ink)/0.03)] md:h-[64px] md:gap-2 md:px-6 md:pt-0">
        <button type="button" onClick={onMenu} aria-label="Channels" className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-soft md:hidden">
          <Icon name="menu" />
        </button>
        <Icon name={party.open ? "play" : "lock"} size={19} className="shrink-0 text-co" />
        <h1 className="min-w-0 truncate text-[16px] font-bold">{party.name}</h1>
        {party.open && <span className="shrink-0 rounded-full bg-okbg px-2 py-0.5 text-[12.5px] font-semibold text-ok">open</span>}
        <span className="ml-auto" />
        {mod && !owner && (
          <button type="button" onClick={() => setClosing(true)} className="tap h-11 shrink-0 rounded-full px-3 text-[14.5px] font-semibold text-mute hover:bg-soft hover:text-ink">
            Close room
          </button>
        )}
        {joined && (
          <>
            <button type="button" onClick={() => setPeople(true)} aria-label={`People in the room, ${inside.length}`} className="tap inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-[14.5px] font-semibold hover:bg-soft">
              <Icon name="users" size={19} />
              {inside.length}
              {owner && <span className="hidden sm:inline">· Invite</span>}
            </button>
            <button type="button" onClick={() => setLeaving(true)} className="tap h-11 shrink-0 rounded-full px-3 text-[14.5px] font-semibold text-bad hover:bg-badbg">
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
      {owner && inside.length === 1 && (
        <div className="mx-3 mt-2 shrink-0">
          <p className="mb-1.5 text-[14.5px]">
            <strong>Only you are here.</strong> {party.open ? "Every member can see this room and join. You can also" : "Everyone sees the room, but it is locked. To let people in,"}{" "}
            <button type="button" onClick={() => setPeople(true)} className="font-semibold text-co underline underline-offset-2">
              invite them
            </button>{" "}
            or give them the code.
          </p>
          <CodeBox party={party} />
        </div>
      )}
      {joined ? (
        <WatchRoomView w={w} me={me} host={owner || (w.room?.shared ?? party.shared)} accounts={accounts} watching={watching} setWatching={setWatching} party={party.id}>
          <PartyChat party={party} me={me} />
        </WatchRoomView>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 text-center">
          <div className="mx-auto flex min-h-full max-w-[440px] flex-col items-center justify-center gap-3">
            <DoorArt open={party.open || party.mine === "invited"} className="w-[190px] md:w-[230px]" />
            <h2 className="headword max-w-full break-words text-[27px] leading-tight">{party.name}</h2>
            <p className="inline-flex max-w-full items-center gap-2 rounded-full bg-soft py-1 pl-1.5 pr-3.5 text-[14.5px]">
              <Face a={accounts.find((a) => a.id === party.owner_id) ?? { name: "?", avatar: null }} size={28} />
              <span className="min-w-0 truncate">
                <strong>{nameIn(accounts, party.owner_id)}</strong> · {party.people} {party.people === 1 ? "person" : "people"} inside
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
      {people && <PeopleModal party={party} me={me} accounts={accounts} onClose={() => setPeople(false)} reload={reload} />}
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
