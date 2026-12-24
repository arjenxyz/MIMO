"use client";

import { useState } from "react";
import { readCode } from "@/lib/watch";
import { VOICE_MAX, clearVoiceNote, hearVoice, holdToTalk, joinVoice, leaveVoice, setVolume, toggleDeaf, toggleMute, useVoice, voiceError, voiceRpc, type VoicePerson, type VoiceRoom as Room } from "@/lib/voice/call";
import { keyName, saveVoicePrefs, useVoicePrefs } from "@/lib/voice/prefs";
import { createClient } from "@/lib/supabase/client";
import { Icon } from "../ui/Icon";
import { ConfirmModal, Modal, ModalHead } from "../ui/Modal";
import { PondScene } from "../ui/pond/PondScene";
import { REASONS } from "./Chat";
import type { Account } from "./Members";
import { CodeBox, Doors, PartyChat, Problem, nameField } from "./Party";
import { Face } from "./Watch";

const faceOf = (accounts: Account[], p: VoicePerson) => accounts.find((a) => a.id === p.user) ?? { name: p.name, avatar: null };

/** What the small sign beside a name says. */
function Signs({ p, size = 14 }: { p: VoicePerson; size?: number }) {
  if (!p.muted && !p.deaf && !p.silenced) return null;
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 ${p.silenced ? "text-bad" : "text-mute"}`}>
      {(p.muted || p.silenced) && <Icon name="micOff" size={size} />}
      {p.deaf && <Icon name="deaf" size={size} />}
      <span className="sr-only">{p.silenced ? "muted by the room admin" : p.deaf ? "doesn’t hear" : "muted"}</span>
    </span>
  );
}

/** The voice rooms in the channel list, each with the people inside. */
export function VoiceRooms({ rooms, accounts, shut, view, guest, onNew, onRoom }: { rooms: Room[]; accounts: Account[]; shut: boolean; view: boolean; guest: boolean; onNew: () => void; onRoom: (r: Room) => void }) {
  const { call } = useVoice();
  const list = rooms.filter((r) => !shut || r.id === call?.room);
  return (
    <>
      {list.map((r) => {
        const here = call?.room === r.id;
        return (
          <div key={r.id}>
            <button
              type="button"
              onClick={() => onRoom(r)}
              aria-current={here && view ? "page" : undefined}
              title={here ? "Open the room" : r.open || r.pass ? "Join the voice room" : "You need the code"}
              className={`tap flex min-h-[44px] w-full items-center gap-1.5 rounded-xl px-3 text-left text-[15px] ${here && view ? "bg-ink/[0.07] font-semibold text-ink" : here ? "font-semibold text-ink hover:bg-ink/[0.04]" : "text-mute hover:bg-ink/[0.04] hover:text-ink"}`}
            >
              <Icon name={r.open ? "sound" : "lock"} size={17} className="shrink-0" />
              <span className="min-w-0 flex-1 truncate">{r.name}</span>
              {!r.open && <span className="sr-only">locked</span>}
              <span className="shrink-0 text-[12.5px] font-semibold tabular-nums" aria-label={`${r.people} of ${VOICE_MAX} inside`}>
                {r.people}/{VOICE_MAX}
              </span>
            </button>
            {r.members && r.members.length > 0 && (
              <ul className="mb-1 ml-7 mt-0.5 grid gap-0.5 text-[13.5px]" aria-label={`In ${r.name}`}>
                {r.members.map((p) => {
                  const talks = here && call.talking.has(p.id);
                  return (
                    <li key={p.id} className="flex min-h-[30px] items-center gap-2 px-1.5">
                      <span className={`shrink-0 rounded-full ${talks ? "ring-2 ring-ok" : ""}`}>
                        <Face a={faceOf(accounts, p)} size={22} />
                      </span>
                      <span className={`min-w-0 flex-1 truncate ${talks ? "font-semibold text-ink" : "text-mute"}`}>{p.name}</span>
                      <Signs p={p} size={13} />
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
      {!shut && (
        <button type="button" onClick={onNew} className="tap flex min-h-[44px] w-full items-center gap-1.5 rounded-xl px-3 text-left text-[15px] text-mute hover:bg-ink/[0.04] hover:text-ink">
          <Icon name="plus" size={17} className="shrink-0" />
          <span className="min-w-0 flex-1 truncate">Make a voice room</span>
          {guest && <Icon name="lock" size={14} />}
        </button>
      )}
    </>
  );
}

const ROUND = "press tap grid shrink-0 place-items-center rounded-full";

/** Microphone, sound, and the way out. */
export function VoiceButtons({ big = false }: { big?: boolean }) {
  const { call, rooms } = useVoice();
  if (!call) return null;
  const me = rooms.find((r) => r.id === call.room)?.members?.find((m) => m.id === call.member);
  const off = call.muted || call.deaf || Boolean(me?.silenced);
  const size = big ? "h-[54px] w-[54px]" : "h-10 w-10";
  const look = (red: boolean) => (red ? "bg-badbg text-bad" : big ? "bg-soft text-ink hover:bg-line" : "text-ink hover:bg-soft");
  const mute = me?.silenced ? "The room admin muted you" : call.noMic ? "Turn on the microphone" : off ? "Unmute" : "Mute";
  return (
    <>
      <button type="button" onClick={() => void toggleMute()} disabled={me?.silenced} aria-pressed={off} aria-label={mute} title={mute} className={`${ROUND} ${size} ${look(off)}`}>
        <Icon name={off ? "micOff" : "mic"} size={big ? 24 : 19} />
      </button>
      <button type="button" onClick={toggleDeaf} aria-pressed={call.deaf} aria-label={call.deaf ? "Hear again" : "Hear nobody"} title={call.deaf ? "Hear again" : "Hear nobody"} className={`${ROUND} ${size} ${look(call.deaf)}`}>
        <Icon name={call.deaf ? "deaf" : "headphones"} size={big ? 24 : 19} />
      </button>
      <button type="button" onClick={leaveVoice} aria-label="Leave the voice room" title="Leave" className={`${ROUND} ${size} ${big ? "bg-bad text-paper hover:brightness-95" : "text-bad hover:bg-badbg"}`}>
        <Icon name="phoneOff" size={big ? 26 : 20} />
      </button>
    </>
  );
}

/** One short line about the connection. */
export function useVoiceLine(): { text: string; good: boolean } | null {
  const { call, joining } = useVoice();
  if (joining) return { text: "Connecting…", good: false };
  if (!call) return null;
  const lines = [...call.lines.values()];
  // Others may be fine; this says that somebody can't be heard.
  if (lines.includes("failed")) return { text: lines.includes("on") ? "Someone can’t connect" : "Can’t connect", good: false };
  if (lines.includes("connecting")) return { text: "Connecting…", good: false };
  if (lines.length === 0) return { text: "Waiting for others", good: true };
  return { text: "Voice connected", good: true };
}

/** In the channel list, above your name, while you are in a room. */
export function VoiceRoomBar({ onOpen, name }: { onOpen: () => void; name: string }) {
  const { call, note } = useVoice();
  const line = useVoiceLine();
  if (!line)
    return note ? (
      <p role="status" className="-mx-4 flex shrink-0 items-center gap-2 border-t border-line bg-paper py-1.5 pl-4 pr-2 text-[13.5px]">
        <span className="min-w-0 flex-1">{note}</span>
        <button type="button" onClick={clearVoiceNote} aria-label="Close" className="tap grid h-9 w-9 shrink-0 place-items-center rounded-full text-mute hover:bg-soft">
          <Icon name="close" size={16} />
        </button>
      </p>
    ) : null;
  return (
    <div className="-mx-4 flex shrink-0 items-center gap-0.5 border-t border-line bg-paper py-2 pl-4 pr-2.5">
      <button type="button" onClick={onOpen} disabled={!call} className="tap min-w-0 flex-1 rounded-lg text-left">
        <span role="status" className={`block truncate text-[13px] font-bold ${line.good ? "text-ok" : "text-warn"}`}>
          {line.text}
        </span>
        <span className="block truncate text-[12.5px] text-mute">{name}</span>
      </button>
      <VoiceButtons />
    </div>
  );
}

/** Everything about one person: how loud, and for the admin more. */
function PersonModal({ p, mine, manage, accounts, onClose }: { p: VoicePerson; mine: string; manage: boolean; accounts: Account[]; onClose: () => void }) {
  const prefs = useVoicePrefs();
  const v = prefs.volumes[p.user] ?? 1;
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  const [report, setReport] = useState(false);
  const [reason, setReason] = useState<string>(REASONS[0]);
  const act = "tap flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 text-left text-[15.5px] font-medium hover:bg-soft";
  const run = async (fn: string, args: Record<string, unknown>, done?: string) => {
    const bad = await voiceRpc(fn, args);
    if (bad) setNote({ text: bad, bad: true });
    else if (done) setNote({ text: done, bad: false });
    else onClose();
  };
  return (
    <Modal onClose={onClose} label={p.name} width={380}>
      <div className="flex items-center gap-3">
        <Face a={faceOf(accounts, p)} size={52} />
        <h2 className="headword min-w-0 flex-1 truncate text-[23px]">{p.name}</h2>
      </div>
      {p.user !== mine && (
        <>
          <label className="mt-4 block rounded-2xl bg-soft px-4 py-3">
            <span className="flex justify-between text-[14.5px] font-semibold">
              Volume for you <span className="tabular-nums text-mute">{Math.round(v * 100)}%</span>
            </span>
            <input type="range" min={0} max={100} step={5} value={Math.round(v * 100)} onChange={(e) => setVolume(p.user, Number(e.target.value) / 100)} className="mt-1 h-9 w-full accent-[rgb(var(--co))]" />
          </label>
          <div className="mt-2">
            <button type="button" onClick={() => setVolume(p.user, v === 0 ? 1 : 0)} className={act}>
              <Icon name={v === 0 ? "sound" : "soundOff"} size={19} className="text-co" />
              {v === 0 ? "Hear them again" : "Mute for me"}
            </button>
            {manage && (
              <>
                <button type="button" onClick={() => void run("voice_silence", { p_member: p.id, p_on: !p.silenced })} className={act}>
                  <Icon name={p.silenced ? "mic" : "micOff"} size={19} className="text-co" />
                  {p.silenced ? "Let them talk again" : "Mute for everyone"}
                </button>
                <button type="button" onClick={() => void run("voice_kick", { p_member: p.id })} className={`${act} text-bad`}>
                  <Icon name="close" size={19} />
                  Take out of the room
                </button>
              </>
            )}
            <button type="button" aria-expanded={report} onClick={() => setReport(!report)} className={act}>
              <Icon name="flag" size={19} className="text-co" />
              Report
            </button>
          </div>
          {report && (
            <fieldset className="mt-1 rounded-2xl bg-soft p-3">
              <legend className="sr-only">What’s wrong?</legend>
              <p className="mb-1 px-2 text-[13.5px] text-mute">The developer gets the name, the room and your reason. MIMO records no sound.</p>
              {REASONS.map((r) => (
                <label key={r} className="flex min-h-[38px] cursor-pointer items-center gap-2.5 rounded-lg px-2 text-[15px]">
                  <input type="radio" name="voice-reason" checked={reason === r} onChange={() => setReason(r)} className="h-4 w-4 accent-[rgb(var(--co))]" />
                  {r}
                </label>
              ))}
              <button type="button" onClick={() => void run("voice_report", { p_message: null, p_member: p.id, p_reason: reason }, "Thanks. The developer will look at it.").then(() => setReport(false))} className="press tap mt-2 min-h-[44px] w-full rounded-xl bg-co font-semibold text-white">
                Send report
              </button>
            </fieldset>
          )}
        </>
      )}
      {note && (
        <p role="status" className={`mt-3 rounded-xl px-3 py-2 text-[14px] ${note.bad ? "bg-badbg text-bad" : "bg-okbg text-ok"}`}>
          {note.text}
        </p>
      )}
    </Modal>
  );
}

function RoomSettings({ room, onClose }: { room: Room; onClose: () => void }) {
  const [name, setName] = useState(room.name);
  const [open, setOpen] = useState(room.open);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Modal onClose={onClose} labelledBy="voice-settings" width={400}>
      <ModalHead id="voice-settings" title="Room settings" onClose={onClose} />
      <form
        className="flex flex-col gap-3.5"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const bad = await voiceRpc("voice_settings", { p_room: room.id, p_name: name, p_open: open });
          setBusy(false);
          setErr(bad);
          if (!bad) onClose();
        }}
      >
        <input required minLength={2} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} aria-label="Name of the room" className={nameField} />
        <Doors open={open} onPick={setOpen} />
        {open && !room.open && <p className="text-[13.5px] text-mute">Everyone who comes in can read the old messages too.</p>}
        <Problem text={err} />
        <button type="submit" disabled={busy || name.trim().length < 2} className="btn btn-primary press min-h-[50px] w-full disabled:opacity-50">
          {busy ? "Saving…" : "Save"}
        </button>
      </form>
    </Modal>
  );
}

/** The room you are in, in place of a channel. */
export function VoiceRoomView({ me, mod, accounts, onMenu, onDevices }: { me: string; mod: boolean; accounts: Account[]; onMenu: () => void; onDevices: () => void }) {
  const { call, rooms, note } = useVoice();
  const line = useVoiceLine();
  const prefs = useVoicePrefs();
  const [who, setWho] = useState<number | null>(null);
  const [panel, setPanel] = useState<"invite" | "settings" | "close" | null>(null);
  const [chat, setChat] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const room = rooms.find((r) => r.id === call?.room);
  if (!call || !room) return <section aria-label="Voice room" className="min-w-0 flex-1 bg-paper" />;
  const people = room.members ?? [];
  const owner = room.owner === me;
  const picked = people.find((p) => p.id === who);
  const top = "tap grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-soft";
  const lost = [...call.lines].filter(([, l]) => l === "failed").map(([id]) => people.find((p) => p.id === id)?.name).filter(Boolean);
  const myself = people.find((p) => p.id === call.member);
  return (
    <section aria-label={room.name} className="flex min-h-0 min-w-0 flex-1 flex-col bg-paper">
      <header className="relative z-[1] flex h-14 shrink-0 items-center gap-1 bg-paper/95 px-2 pt-[env(safe-area-inset-top)] shadow-[0_1px_0_rgb(var(--ink)/0.06),0_2px_6px_rgb(var(--ink)/0.03)] md:h-[64px] md:gap-2 md:px-6 md:pt-0">
        <button type="button" onClick={onMenu} aria-label="Channels" className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-soft md:hidden">
          <Icon name="menu" />
        </button>
        <Icon name={room.open ? "sound" : "lock"} size={19} className="shrink-0 text-co" />
        <h1 className="min-w-0 truncate text-[16px] font-bold">{room.name}</h1>
        <span className="ml-auto" />
        {owner && (
          <>
            <button type="button" onClick={() => setPanel("invite")} aria-label="Invite friends" title="Invite friends" className={people.length === 1 ? `${top} bg-co text-white hover:bg-co` : top}>
              <Icon name="userPlus" size={20} />
            </button>
            <button type="button" onClick={() => setPanel("settings")} aria-label="Room settings" title="Room settings" className={top}>
              <Icon name="edit" size={19} />
            </button>
          </>
        )}
        {(owner || mod) && (
          <button type="button" onClick={() => setPanel("close")} aria-label="Close the room for everyone" title="Close the room for everyone" className={`${top} text-bad hover:bg-badbg`}>
            <Icon name="trash" size={19} />
          </button>
        )}
        <button type="button" onClick={() => setChat(!chat)} aria-pressed={chat} aria-label="Room chat" title="Room chat" className={`${top} ${chat ? "bg-co/10 text-co" : ""}`}>
          <Icon name="thread" size={20} />
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className={`flex min-h-0 min-w-0 flex-col ${chat ? "shrink-0 lg:flex-1 lg:shrink" : "flex-1"}`}>
          <div className={`min-h-0 flex-1 overflow-y-auto bg-soft/60 p-3 md:p-5 ${chat ? "max-lg:max-h-[30dvh]" : ""}`}>
            {(note || err || lost.length > 0) && (
              <p role="status" className="mx-auto mb-3 max-w-[640px] rounded-xl bg-warnbg px-3.5 py-2.5 text-[14px] text-warn">
                {err ?? note ?? `Your networks don’t let ${lost.join(", ")} and you meet. MIMO keeps trying. If one of you uses a VPN, turn it off. Home Wi-Fi in place of mobile data can help too.`}
              </p>
            )}
            {call.needsTap && (
              <button type="button" onClick={hearVoice} className="btn btn-primary press mx-auto mb-3 flex min-h-[48px]">
                <Icon name="sound" size={19} /> Tap to hear the others
              </button>
            )}
            <ul className={`mx-auto grid h-full max-h-[720px] max-w-[1000px] content-center gap-3 ${people.length > 4 ? "grid-cols-2 xl:grid-cols-3" : people.length > 1 ? "grid-cols-2" : "max-w-[460px]"}`}>
              {people.map((p) => {
                const talks = call.talking.has(p.id);
                const l = p.id === call.member ? "on" : (call.lines.get(p.id) ?? "connecting");
                return (
                  <li key={p.id} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => setWho(p.id)}
                      aria-label={`${p.name}${talks ? ", talking" : ""}. Volume and more`}
                      className={`press tap relative flex aspect-[4/3] max-h-[260px] w-full flex-col items-center justify-center rounded-[22px] bg-paper transition-shadow ${talks ? "shadow-[0_0_0_4px_rgb(var(--ok))]" : "shadow-[0_0_0_1.5px_rgb(var(--line))]"}`}
                    >
                      <span className={l === "on" ? "" : "opacity-40"}>
                        <Face a={faceOf(accounts, p)} size={chat ? 56 : 76} />
                      </span>
                      <span className="absolute inset-x-2 bottom-2 flex items-center justify-center gap-1.5 text-[14px] font-semibold">
                        <Signs p={p} size={15} />
                        <span className="min-w-0 truncate">{p.id === call.member ? `${p.name} (you)` : p.name}</span>
                      </span>
                      {l !== "on" && <span className="absolute inset-x-2 top-2 truncate text-center text-[12.5px] text-mute">{l === "connecting" ? "connecting…" : l === "blocked" ? "blocked" : "no connection"}</span>}
                      {l === "on" && p.user === room.owner && <span className="absolute left-2.5 top-2 rounded-full bg-soft px-2 text-[11.5px] font-semibold leading-[20px] text-mute">admin</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="shrink-0 border-t border-line px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3">
            <div className="flex items-center justify-center gap-3">
              <VoiceButtons big />
              <button type="button" onClick={onDevices} aria-label="Voice settings" title="Voice settings" className={`${ROUND} h-[54px] w-[54px] bg-soft hover:bg-line`}>
                <Icon name="settings" size={23} />
              </button>
            </div>
            {prefs.key && !call.muted && !call.deaf && !myself?.silenced ? (
              <button
                type="button"
                onPointerDown={() => holdToTalk(true)}
                onPointerUp={() => holdToTalk(false)}
                onPointerLeave={() => holdToTalk(false)}
                onPointerCancel={() => holdToTalk(false)}
                onContextMenu={(e) => e.preventDefault()}
                className="tap mx-auto mt-2 block min-h-[44px] touch-none select-none rounded-xl bg-mist px-5 text-[14.5px] font-semibold text-co active:bg-co active:text-white"
              >
                Hold this or the {keyName(prefs.key)} key to talk
              </button>
            ) : (
              <p className={`mt-1.5 text-center text-[13px] font-semibold ${line?.good ? "text-ok" : "text-warn"}`} role="status">
                {myself?.silenced ? "The room admin muted you." : call.noMic ? "No microphone. You can listen and write." : line?.text}
              </p>
            )}
          </div>
        </div>
        {chat && (
          <aside aria-label="Room chat" className="flex min-h-0 flex-1 flex-col border-line max-lg:border-t lg:w-[340px] lg:flex-none lg:border-l">
            <PartyChat room={room.id} open={room.open} admin={owner} me={me} kind="voice" />
          </aside>
        )}
      </div>

      {picked && <PersonModal p={picked} mine={me} manage={(owner || mod) && picked.user !== me} accounts={accounts} onClose={() => setWho(null)} />}
      {panel === "settings" && <RoomSettings room={room} onClose={() => setPanel(null)} />}
      {panel === "invite" && (
        <Modal onClose={() => setPanel(null)} labelledBy="voice-invite" width={400}>
          <ModalHead id="voice-invite" title="Invite friends" onClose={() => setPanel(null)} note={`Send them the code or the link. ${VOICE_MAX} people fit in the room.`} />
          <CodeBox room={room.id} again={people.length} fn="voice_code" param="voice" />
        </Modal>
      )}
      {panel === "close" && (
        <ConfirmModal
          title="Close this room for everyone?"
          text="Everybody leaves, and the messages are deleted. If you only want to go, press the red button below the people."
          confirm="Close the room"
          onCancel={() => setPanel(null)}
          onConfirm={() => void voiceRpc("voice_close", { p_room: room.id }).then((bad) => (setErr(bad), setPanel(null)))}
        />
      )}
    </section>
  );
}

export type VoiceAsk = { kind: "new" } | { kind: "join"; room: Room } | { kind: "code"; code: string; room?: Room };

/** Before you go in: a new room, a code, and the first time what everybody should know. */
export function VoiceDoor({ ask, onClose, onIn }: { ask: VoiceAsk; onClose: () => void; onIn: () => void }) {
  const { told } = useVoicePrefs();
  const [first] = useState(!told);
  const [name, setName] = useState("");
  const [open, setOpen] = useState(true);
  const [code, setCode] = useState(ask.kind === "code" ? ask.code : "");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function go(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setErr(null);
    let bad: string | null;
    const enter = (room: string | null, c: string | null) => (saveVoicePrefs({ told: true }), joinVoice(room, c));
    setBusy(true);
    if (ask.kind === "new") {
      const { data, error } = await createClient().rpc("voice_create", { p_name: name, p_open: open });
      bad = error || typeof data !== "string" ? voiceError(error?.message) : await enter(data, null);
    } else if (ask.kind === "join") bad = await enter(ask.room.id, null);
    else {
      const c = readCode(code.replace(/([?&])voice=/, "$1room="));
      bad = c ? await enter(ask.room?.id ?? null, c) : "A room code has 8 letters and numbers, like ABCD-2345.";
    }
    setBusy(false);
    setErr(bad);
    if (!bad) onIn();
  }
  const title = ask.kind === "new" ? "Make a voice room" : ask.kind === "join" ? ask.room.name : ask.room ? `“${ask.room.name}” is locked` : "Join with a code";
  return (
    <Modal onClose={onClose} labelledBy="voice-door" width={400} top={<PondScene h={118} act={ask.kind === "new" ? "hop" : undefined} friends />}>
      <ModalHead id="voice-door" title={title} onClose={onClose} note={ask.kind === "code" ? "Ask the room admin for the code." : undefined} />
      <form onSubmit={(e) => void go(e)} className="flex flex-col gap-3.5">
        {ask.kind === "new" && (
          <>
            <input autoFocus required minLength={2} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="Name of the room" aria-label="Name of the room" className={nameField} />
            <Doors open={open} onPick={setOpen} />
          </>
        )}
        {ask.kind === "code" && (
          <input autoFocus value={code} onChange={(e) => setCode(e.target.value)} maxLength={200} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="ABCD-2345" aria-label="Room code" className="min-h-[54px] rounded-xl border-2 border-line bg-paper px-3 text-center text-[22px] font-bold uppercase tracking-[0.12em] outline-none placeholder:font-normal placeholder:text-mute focus:border-co" />
        )}
        {first && (
          <ul className="flex flex-col gap-2 rounded-2xl bg-mist p-4 text-[14.5px] leading-snug">
            <li className="flex gap-2.5">
              <Icon name="mic" size={18} className="shrink-0 text-co" /> The browser asks for your microphone. You can say no and only listen.
            </li>
            <li className="flex gap-2.5">
              <Icon name="link" size={18} className="shrink-0 text-co" /> Your voice goes straight to the people in the room. So their devices can see your internet address (IP), and yours can see theirs. Google and Cloudflare help the devices meet and see it too. If the devices can’t meet, the locked sound goes through Cloudflare.
            </li>
            <li className="flex gap-2.5">
              <Icon name="check" size={18} className="shrink-0 text-co" /> MIMO records no sound. Be kind, and don’t share private things.
            </li>
          </ul>
        )}
        <Problem text={err} />
        <button type="submit" disabled={busy || (ask.kind === "new" && name.trim().length < 2) || (ask.kind === "code" && !code.trim())} className="btn btn-primary press min-h-[50px] w-full disabled:opacity-50">
          {busy ? "Connecting…" : ask.kind === "new" ? "Make the room and join" : "Join the room"}
        </button>
      </form>
    </Modal>
  );
}
