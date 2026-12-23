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
import { SectionLabel, type Account } from "./Members";
import { Face, WatchRoomView } from "./Watch";

/** The server lets ten people into a room, with its owner. */
const MAX = 10;

async function ask(fn: string, args: Record<string, unknown>): Promise<string | null> {
  const { error } = await createClient().rpc(fn, args);
  return error ? watchError(error.message) : null;
}

const nameIn = (accounts: Account[], id: string | null) => accounts.find((a) => a.id === id)?.name ?? "A member";

/** Private rooms in the channel list: yours, the ones you are in, invitations, and a way to make one. */
export function PartyNav({ parties, me, accounts, open, onOpen, onNew, onCode }: { parties: Party[]; me: string; accounts: Account[]; open: string | null; onOpen: (id: string) => void; onNew: () => void; onCode: () => void }) {
  const own = parties.some((p) => p.owner_id === me);
  return (
    <div className="mt-4 flex flex-col gap-1">
      <SectionLabel>Private watch rooms</SectionLabel>
      {parties.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => onOpen(p.id)}
          aria-current={open === p.id ? "page" : undefined}
          className={`tap flex min-h-[44px] w-full items-center gap-1.5 rounded-xl px-3 text-left text-[15px] ${open === p.id ? "bg-ink/[0.07] font-semibold" : "text-mute hover:bg-ink/[0.04] hover:text-ink"}`}
        >
          <Icon name="lock" size={16} className="shrink-0" />
          <span className="min-w-0 flex-1 truncate">{p.name}</span>
          {p.mine === "invited" ? (
            <span className="shrink-0 rounded-full bg-co px-2 text-[12px] font-semibold leading-[20px] text-white" title={`${nameIn(accounts, p.owner_id)} invites you`}>
              invitation
            </span>
          ) : (
            <span className="shrink-0 text-[12.5px]">{p.members.filter((m) => m.status === "joined").length}</span>
          )}
        </button>
      ))}
      {!own && (
        <button type="button" onClick={onNew} className="tap flex min-h-[44px] w-full items-center gap-1.5 rounded-xl px-3 text-left text-[15px] font-semibold text-co hover:bg-co/[0.06]">
          <Icon name="plus" size={16} className="shrink-0" />
          Make a room
        </button>
      )}
      {!own && (
        <button type="button" onClick={onCode} className="tap flex min-h-[44px] w-full items-center gap-1.5 rounded-xl px-3 text-left text-[15px] text-mute hover:bg-ink/[0.04] hover:text-ink">
          <Icon name="hash" size={16} className="shrink-0" />
          Join with a code
        </button>
      )}
    </div>
  );
}

/** Come in with a code or an invite link. */
export function JoinPartyModal({ code, onClose, onJoined }: { code: string; onClose: () => void; onJoined: (id: string) => void }) {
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
    <Modal onClose={onClose} labelledBy="party-join" width={400}>
      <ModalHead id="party-join" title="Join a private room" onClose={onClose} note="Ask the room admin for the code. The people in the room will see your name." />
      <form onSubmit={(e) => void join(e)} className="flex flex-col gap-3">
        <input
          autoFocus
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
  const [shared, setShared] = useState(true);
  const [picked, setPicked] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function make(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const { data, error } = await createClient().rpc("watch_create", { p_name: name, p_shared: shared });
    if (error || typeof data !== "string") {
      setErr(watchError(error?.message));
      return setBusy(false);
    }
    onMade(data, await inviteAll(data, picked, accounts));
  }
  return (
    <Modal onClose={onClose} labelledBy="party-new" width={460}>
      <ModalHead id="party-new" title="Make a private room" onClose={onClose} note="Only people you invite, or who have the room’s code, can come in." />
      <form onSubmit={(e) => void make(e)} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1">
          <span className="text-[14px] font-semibold">Name of the room</span>
          <input autoFocus required minLength={2} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="Film night" className="min-h-[46px] rounded-xl border-2 border-line bg-paper px-3 text-[16px] outline-none placeholder:text-mute focus:border-co" />
        </label>
        <fieldset>
          <legend className="mb-1 text-[14px] font-semibold">Who do you invite? (You can also share a code later.)</legend>
          <People accounts={accounts.filter((a) => a.id !== me)} picked={picked} room={MAX - 1} onToggle={(id) => setPicked((l) => toggle(l, id))} />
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
          {busy ? "Opening…" : "Open the room"}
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
  const inside = party.members.filter((m) => m.status !== "declined");
  const free = accounts.filter((a) => !party.members.some((m) => m.user_id === a.id));
  return (
    <Modal onClose={onClose} labelledBy="party-people" width={460}>
      <ModalHead id="party-people" title={party.name} onClose={onClose} note="Only these people can see the room." />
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
            <p className="mt-1.5 text-[13.5px] text-mute">Anyone with a MIMO account and this code can come in. When you remove someone, the code changes.</p>
          </div>
          <h3 className="mb-1.5 mt-3 text-[15px] font-bold">Invite more people</h3>
          {inside.length >= MAX ? (
            <p className="text-[14.5px] text-mute">The room is full: ten people.</p>
          ) : (
            <>
              <People accounts={free} picked={picked} room={MAX - inside.length} onToggle={(id) => setPicked((l) => toggle(l, id))} />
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
          Only the people in this room can read this. It is all deleted when the room closes.{" "}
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

/** One private room, in place of a channel. */
export function PartyRoom({ party, me, accounts, notice, onMenu, onLeft, reload }: { party: Party; me: string; accounts: Account[]; notice: string | null; onMenu: () => void; onLeft: () => void; reload: () => Promise<void> }) {
  const [watching, setWatching] = useState(false);
  const [people, setPeople] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const joined = party.mine === "joined";
  const owner = party.owner_id === me;
  const w = useWatch(me, joined, watching, party.id);
  const inside = party.members.filter((m) => m.status === "joined");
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
        <Icon name="lock" size={19} className="shrink-0 text-co" />
        <h1 className="min-w-0 truncate text-[16px] font-bold">{party.name}</h1>
        <span className="ml-auto" />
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
            <strong>Only you are here.</strong> The room is private: others see it when you{" "}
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
        <div className="grid flex-1 place-content-center justify-items-center gap-3 px-6 text-center">
          <Face a={accounts.find((a) => a.id === party.owner_id) ?? { name: "?", avatar: null }} size={64} />
          <h2 className="headword max-w-[480px] text-[26px] leading-tight">{nameIn(accounts, party.owner_id)} invites you to watch together</h2>
          <p className="max-w-[420px] text-[15.5px] leading-relaxed text-mute">“{party.name}” is a private room. If you join, the people in it see your name.</p>
          <div className="mt-1 flex flex-wrap justify-center gap-2">
            <button type="button" disabled={busy} onClick={() => void go("watch_answer", { p_room: party.id, p_yes: true })} className="btn btn-primary press min-h-[50px] px-6">
              Join the room
            </button>
            <button type="button" disabled={busy} onClick={() => void go("watch_answer", { p_room: party.id, p_yes: false }, onLeft)} className="tap min-h-[50px] rounded-2xl bg-soft px-5 font-semibold hover:bg-line">
              No, thanks
            </button>
          </div>
        </div>
      )}
      {people && <PeopleModal party={party} me={me} accounts={accounts} onClose={() => setPeople(false)} reload={reload} />}
      {leaving && (
        <ConfirmModal
          title={owner ? "Close this room?" : "Leave this room?"}
          text={owner ? "You are the room admin. If you leave, the room closes for everyone, and its videos and messages are deleted. They can’t be brought back." : "To come back you need a new invitation."}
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
