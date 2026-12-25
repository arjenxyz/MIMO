"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { clock, readCode, watchError } from "@/lib/watch";
import type { Party } from "@/lib/watchParty";
import { Icon } from "../ui/Icon";
import { Spark } from "../ui/art/Art";

const pen = { stroke: "currentColor", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** One door, 60 wide and 100 high: open with light behind it, or locked. */
function Door({ x, y, kind }: { x: number; y: number; kind: "open" | "locked" }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {kind === "open" ? (
        <>
          <rect width="60" height="100" rx="6" className="fill-hl" {...pen} />
          <path d="M27 38v24l19-12Z" className="fill-paper" {...pen} />
          <path d="M0 3 -20 13V112L0 100Z" className="fill-co" {...pen} />
          <circle cx="-5" cy="60" r="2.6" className="fill-hl" />
        </>
      ) : (
        <>
          <rect width="60" height="100" rx="6" className="fill-co" {...pen} />
          <path d="M12 14h36v16H12Z" fill="none" stroke="white" strokeOpacity="0.45" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M21 56v-7a9 9 0 0 1 18 0v7" fill="none" stroke="currentColor" strokeWidth="7" />
          <path d="M21 56v-7a9 9 0 0 1 18 0v7" fill="none" stroke="white" strokeWidth="2.5" />
          <rect x="15" y="55" width="30" height="25" rx="6" className="fill-hl" {...pen} />
          <path d="M30 65v6" fill="none" {...pen} strokeWidth={3.5} />
        </>
      )}
    </g>
  );
}

/** The countdown of a room with nobody inside, like 0:42. */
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

/** A door on its own, for one room. */
export function DoorArt({ open, className = "" }: { open: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 150 130" className={`text-ink ${className}`} aria-hidden="true">
      <path className="fill-soft" d="M18 58C24 22 62 6 96 12c34 7 48 34 44 66-4 30-34 46-70 44C34 120 12 94 18 58Z" />
      <Door x={48} y={14} kind={open ? "open" : "locked"} />
      <path d="M12 114h126" fill="none" {...pen} />
      <Spark x={126} y={34} r={7} className="fill-co" />
      {open && <Spark x={118} y={80} r={5} className="fill-hl" delay={600} />}
    </svg>
  );
}

/** #make-a-room: a painted open-air cinema over the whole page. Make a room here, or come in with a code. The rooms themselves are in the channel list. */
export function Lobby({
  me,
  parties,
  onMade,
  onSignIn,
  onJoined,
  onOpen,
}: {
  /** Null: not signed in. The buttons then ask for that. */
  me: string | null;
  parties: Party[];
  onMade: (id: string) => void;
  onSignIn: () => void;
  onJoined: (id: string) => void;
  onOpen: (id: string) => void;
}) {
  const own = parties.find((p) => p.owner_id === me);
  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#0d102c]">
      {/* lay-wide: a page wider than it is high. The picture fills everything and the words stand in its dark half.
          Else (phone, tablet on end): the picture takes what the words leave free and runs out into the night, so the form is always there. */}
      <section aria-labelledby="lobby-title" className="relative isolate flex min-h-full flex-col overflow-hidden text-white lay-wide:justify-center">
        <div className="relative -z-10 -mb-14 min-h-[230px] flex-1 overflow-hidden lay-wide:absolute lay-wide:inset-0 lay-wide:mb-0" aria-hidden="true">
          <picture>
            <source media="(min-width: 768px) and (min-aspect-ratio: 1/1)" srcSet="/dock/cinema.webp" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/dock/cinema-small.webp" alt="" className="absolute inset-0 h-full w-full max-w-none object-cover object-[50%_22%] lay-wide:w-[calc(100%+40px)] lay-wide:object-[100%_45%]" />
          </picture>
          <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_58%,rgb(13_16_44/0.75)_86%,#0d102c_100%)] lay-wide:bg-[linear-gradient(90deg,rgb(11_14_40/0.86)_0%,rgb(11_14_40/0.68)_max(36%,310px),transparent_max(60%,470px))]" />
        </div>
        <div className="mx-auto w-full max-w-[480px] shrink-0 px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] lay-wide:mx-0 lay-wide:w-[clamp(352px,45%,580px)] lay-wide:max-w-none lay-wide:py-8 lay-wide:pl-[clamp(24px,4%,96px)] lay-wide:pr-0">
          <h2 id="lobby-title" className="headword !text-white text-[30px] leading-[1.08] lay-wide:text-[clamp(32px,3.1vw,48px)]">
            {own ? "Your room is open" : "Movie night?"}
          </h2>
          <p className="mt-2 text-[14.5px] leading-snug text-white/85 lay-wide:mt-3 lay-wide:text-[15.5px]">{own ? "You can have one room at a time. Close it to make a new one." : "Make a room and add a YouTube video. Everyone sees the same moment, and you talk next to it."}</p>
          <div className="mt-4 lay-wide:mt-5">{own ? <OwnRoom room={own} onOpen={() => onOpen(own.id)} /> : <MakeRoom signedIn={me !== null} onSignIn={onSignIn} onMade={onMade} />}</div>
          {!own && <JoinByCode signedIn={me !== null} onSignIn={onSignIn} onJoined={onJoined} />}
        </div>
      </section>
    </div>
  );
}

/** A name, a door, and the room is there. */
function MakeRoom({ signedIn, onSignIn, onMade }: { signedIn: boolean; onSignIn: () => void; onMade: (id: string) => void }) {
  const [name, setName] = useState("");
  const [open, setOpen] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function make(e: React.FormEvent) {
    e.preventDefault();
    if (!signedIn) return onSignIn();
    if (busy) return;
    if (name.trim().length < 2) return setErr(watchError("room name"));
    setBusy(true);
    setErr(null);
    // Friends share the controls; a room full of strangers better not. The settings can change it.
    const { data, error } = await createClient().rpc("watch_create", { p_name: name, p_shared: !open, p_open: open });
    if (!error && typeof data === "string") return onMade(data);
    setErr(watchError(error?.message));
    setBusy(false);
  }
  return (
    <form onSubmit={(e) => void make(e)} className="flex flex-col gap-2">
      <input
        value={name}
        onChange={(e) => (setName(e.target.value), setErr(null))}
        maxLength={40}
        autoComplete="off"
        placeholder="Name of the room"
        aria-label="Name of the room"
        className="h-11 rounded-xl bg-white px-3.5 text-[16px] text-[#15171e] outline-none placeholder:text-[#5b6070] focus:shadow-[0_0_0_3px_rgb(138_164_255/0.75)] md:text-[15px]"
      />
      <div className="flex gap-2">
        <fieldset className="flex h-11 shrink-0 rounded-xl bg-black/35 p-1">
          <legend className="sr-only">Who can come in?</legend>
          {[
            { v: true, t: "Open", i: "eye" as const },
            { v: false, t: "Locked", i: "lock" as const },
          ].map((o) => (
            <label key={o.t} className={`tap flex cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[14px] font-semibold focus-within:ring-2 focus-within:ring-white ${open === o.v ? "bg-white text-[#15171e]" : "text-white/85 hover:text-white"}`}>
              <input type="radio" name="room-door" checked={open === o.v} onChange={() => setOpen(o.v)} className="sr-only" />
              <Icon name={o.i} size={15} />
              {o.t}
            </label>
          ))}
        </fieldset>
        <button type="submit" disabled={busy} className="press tap h-11 min-w-0 flex-1 whitespace-nowrap rounded-xl bg-[#3f5bf0] px-3 text-[15px] font-semibold text-white hover:bg-[#3450e4] focus-visible:!outline-white disabled:opacity-60">
          {busy ? "Making…" : signedIn ? "Make the room" : "Sign in first"}
        </button>
      </div>
      <p role={err ? "alert" : undefined} className={`text-[13px] leading-snug ${err ? "rounded-lg bg-white px-3 py-1.5 font-semibold text-[#b3182b]" : "text-white/80"}`}>
        {err ?? (open ? "Every member can see the room and come in." : "Every member sees the name. To come in, they need your code or an invitation.")}
      </p>
    </form>
  );
}

/** Your own room, in the place of the form. */
function OwnRoom({ room, onOpen }: { room: Party; onOpen: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white p-2.5 pl-3.5 text-[#15171e]">
      <Icon name={room.open ? "eye" : "lock"} size={18} className="shrink-0 text-[#2b44d6]" />
      <span className="min-w-0 flex-1 leading-tight">
        <strong className="block truncate text-[15px]">{room.name}</strong>
        <span className={`text-[13px] ${room.closesAt !== null ? "font-semibold text-[#b3182b]" : "text-[#5b6070]"}`}>
          {room.closesAt !== null ? (
            <>
              Nobody inside, closes in <Closing at={room.closesAt} />
            </>
          ) : (
            `${room.people} inside`
          )}
        </span>
      </span>
      <button type="button" onClick={onOpen} className="press tap inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#2b44d6] px-4 text-[14.5px] font-semibold text-white hover:bg-[#2239bd]">
        Go in
        <Icon name="arrow" size={16} />
      </button>
    </div>
  );
}

/** For a room somebody told you about. An invite link works too. */
function JoinByCode({ signedIn, onSignIn, onJoined }: { signedIn: boolean; onSignIn: () => void; onJoined: (id: string) => void }) {
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function join(e: React.FormEvent) {
    e.preventDefault();
    if (!signedIn) return onSignIn();
    if (busy || !text.trim()) return;
    const code = readCode(text);
    if (!code) return setErr("A room code has 8 letters and numbers, like ABCD-2345.");
    setBusy(true);
    setErr(null);
    const { data, error } = await createClient().rpc("watch_join", { p_code: code });
    if (!error && typeof data === "string") return onJoined(data);
    setErr(watchError(error?.message));
    setBusy(false);
  }
  return (
    <form onSubmit={(e) => void join(e)} className="mt-5 border-t border-white/20 pt-4">
      <label htmlFor="room-code" className="text-[14px] font-semibold">
        Did a friend give you a code?
      </label>
      <div className="mt-2 flex h-11 items-center gap-2 rounded-xl bg-[#0b0e28]/55 pl-3.5 pr-1 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.28)] focus-within:shadow-[inset_0_0_0_2px_#8aa4ff]">
        <Icon name="hash" size={15} className="shrink-0 text-white/75" />
        <input
          id="room-code"
          value={text}
          onChange={(e) => (setText(e.target.value), setErr(null))}
          maxLength={200}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="ABCD-2345"
          className="h-full min-w-0 flex-1 bg-transparent text-[16px] font-semibold uppercase tracking-[0.06em] text-white outline-none placeholder:font-normal placeholder:text-white/65 md:text-[15px]"
        />
        <button type="submit" disabled={busy || !text.trim()} className="press tap h-9 shrink-0 rounded-lg bg-white px-4 text-[14px] font-semibold text-[#15171e] disabled:bg-transparent disabled:text-white/75">
          {busy ? "Joining…" : "Join"}
        </button>
      </div>
      {err && (
        <p role="alert" className="mt-2 rounded-lg bg-white px-3 py-1.5 text-[13px] font-semibold leading-snug text-[#b3182b]">
          {err}
        </p>
      )}
    </form>
  );
}
