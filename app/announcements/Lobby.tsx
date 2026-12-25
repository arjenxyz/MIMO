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

/**
 * #make-a-room: a painted open-air cinema over the whole page. The title stands in the sky, the screen in the middle stays free,
 * and one slim bar on the grass makes a room or takes a code. The rooms themselves are in the channel list.
 */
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
  const [way, setWay] = useState<"new" | "code">("new");
  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#0b0e28]">
      <section aria-labelledby="lobby-title" className="relative isolate flex min-h-full flex-col items-center justify-between gap-8 overflow-hidden px-4 pb-[calc(clamp(18px,5dvh,60px)+env(safe-area-inset-bottom))] pt-[clamp(18px,4.4dvh,56px)] text-center text-white">
        <div className="absolute inset-0 -z-10" aria-hidden="true">
          <picture>
            <source media="(min-width: 768px) and (min-aspect-ratio: 1/1)" srcSet="/dock/cinema.webp" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/dock/cinema-tall.webp" alt="" className="h-full w-full object-cover object-[50%_38%]" />
          </picture>
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(8_11_34/0.55)_0%,transparent_24%,transparent_66%,rgb(8_11_34/0.6)_100%)]" />
        </div>

        <header>
          <h2 id="lobby-title" className="headword !text-white text-[clamp(27px,5.4dvh,50px)] leading-none tracking-[-0.01em]">
            {own ? "Your room is open" : "Movie night?"}
          </h2>
          <p className="mt-2 text-[clamp(14px,2dvh,17px)] leading-snug text-white/80">{own ? "Your friends can come in now." : "Watch a video with friends, at the same moment."}</p>
        </header>

        {own ? (
          <OwnRoom room={own} onOpen={() => onOpen(own.id)} />
        ) : (
          <div className="w-full max-w-[600px]">
            <div role="tablist" aria-label="How do you want to come in?" className="mb-2.5 flex justify-center gap-6">
              {(["new", "code"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  id={`lobby-tab-${k}`}
                  aria-selected={way === k}
                  aria-controls="lobby-way"
                  onClick={() => setWay(k)}
                  className={`tap relative h-9 text-[14.5px] font-semibold after:absolute after:inset-x-0 after:bottom-1 after:h-[1.5px] after:rounded-full focus-visible:!outline-white ${way === k ? "text-white after:bg-white" : "text-white/70 after:bg-transparent hover:text-white"}`}
                >
                  {k === "new" ? "New room" : "I have a code"}
                </button>
              ))}
            </div>
            <div role="tabpanel" id="lobby-way" aria-labelledby={`lobby-tab-${way}`}>
              {way === "new" ? <MakeRoom signedIn={me !== null} onSignIn={onSignIn} onMade={onMade} /> : <JoinByCode signedIn={me !== null} onSignIn={onSignIn} onJoined={onJoined} />}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

/** The bar of dark glass that everything stands in, and its parts. */
const glass = "rounded-[18px] bg-[#0b0e28]/65 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.16),0_12px_40px_rgb(4_6_20/0.35)] backdrop-blur-md transition-shadow focus-within:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.45),0_12px_40px_rgb(4_6_20/0.35)]";
const field = "h-12 min-w-0 flex-1 bg-transparent px-4 text-[16px] text-white outline-none placeholder:text-white/65";
const press = "press tap h-11 shrink-0 whitespace-nowrap rounded-[13px] bg-white px-5 text-[15px] font-semibold text-[#12163a] hover:bg-white/90 focus-visible:!outline-white disabled:opacity-60";

/** What will happen, or what went wrong: one quiet line under the bar. */
function Under({ err, children }: { err: string | null; children: React.ReactNode }) {
  return (
    <p role={err ? "alert" : undefined} className={`mx-auto mt-3 w-fit max-w-full text-[13.5px] leading-snug ${err ? "rounded-full bg-[#2a0d1c]/85 px-3.5 py-1 font-semibold text-[#ffc2cb]" : "py-1 text-white/75 [@media(max-height:680px)]:hidden"}`}>
      {err ?? children}
    </p>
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
    <form onSubmit={(e) => void make(e)}>
      <div className={`flex flex-col sm:flex-row sm:items-center sm:pr-1.5 ${glass}`}>
        <input value={name} onChange={(e) => (setName(e.target.value), setErr(null))} maxLength={40} autoComplete="off" placeholder="Room name" aria-label="Name of the room" className={`${field} max-sm:flex-none sm:h-14 sm:pl-5`} />
        <div className="flex items-center gap-2 p-1.5 max-sm:border-t max-sm:border-white/15 sm:p-0">
          <fieldset className="flex shrink-0 max-sm:mr-auto sm:border-l sm:border-white/15 sm:pl-2">
            <legend className="sr-only">Who can come in?</legend>
            {[
              { v: true, t: "Open", i: "eye" as const },
              { v: false, t: "Locked", i: "lock" as const },
            ].map((o) => (
              <label key={o.t} className={`tap flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] px-2.5 text-[14px] font-semibold focus-within:ring-2 focus-within:ring-white max-sm:h-11 ${open === o.v ? "bg-white/15 text-white" : "text-white/65 hover:text-white"}`}>
                <input type="radio" name="room-door" checked={open === o.v} onChange={() => setOpen(o.v)} className="sr-only" />
                <Icon name={o.i} size={15} />
                {o.t}
              </label>
            ))}
          </fieldset>
          <button type="submit" disabled={busy} className={press}>
            {busy ? "Making…" : signedIn ? "Make room" : "Sign in"}
          </button>
        </div>
      </div>
      <Under err={err}>{open ? "Every member can come in." : "Only people with your code or invitation come in."}</Under>
    </form>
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
    if (busy) return;
    const code = readCode(text);
    if (!code) return setErr("A code has 8 letters and numbers, like ABCD-2345.");
    setBusy(true);
    setErr(null);
    const { data, error } = await createClient().rpc("watch_join", { p_code: code });
    if (!error && typeof data === "string") return onJoined(data);
    setErr(watchError(error?.message));
    setBusy(false);
  }
  return (
    <form onSubmit={(e) => void join(e)}>
      <div className={`flex items-center pr-1.5 ${glass}`}>
        <input
          autoFocus
          value={text}
          onChange={(e) => (setText(e.target.value), setErr(null))}
          maxLength={200}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="ABCD-2345"
          aria-label="Room code"
          className={`${field} h-14 pl-5 font-semibold uppercase tracking-[0.08em] placeholder:font-normal`}
        />
        <button type="submit" disabled={busy} className={press}>
          {busy ? "Joining…" : signedIn ? "Join" : "Sign in"}
        </button>
      </div>
      <Under err={err}>The room admin gives you the code.</Under>
    </form>
  );
}

/** Your own room, in the place of the form. */
function OwnRoom({ room, onOpen }: { room: Party; onOpen: () => void }) {
  return (
    <div className="w-full max-w-[460px]">
      <div className={`flex items-center gap-3 p-1.5 pl-5 text-left ${glass}`}>
        <Icon name={room.open ? "eye" : "lock"} size={17} className="shrink-0 text-white/75" />
        <span className="min-w-0 flex-1 leading-tight">
          <strong className="block truncate text-[15.5px]">{room.name}</strong>
          <span className={`text-[13px] ${room.closesAt !== null ? "text-[#ffc2cb]" : "text-white/75"}`}>
            {room.closesAt !== null ? (
              <>
                Nobody inside, closes in <Closing at={room.closesAt} />
              </>
            ) : (
              `${room.people} inside`
            )}
          </span>
        </span>
        <button type="button" onClick={onOpen} className={press}>
          Go in
        </button>
      </div>
      <p className="mt-3 py-1 text-[13.5px] text-white/75 [@media(max-height:680px)]:hidden">You can have one room at a time.</p>
    </div>
  );
}
