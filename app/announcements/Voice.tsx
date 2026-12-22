"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { joinLofi, leaveLofi, setLofiVolume, useLofi } from "@/lib/voice/lofi";
import { Icon } from "../ui/Icon";
import { Marker } from "../ui/Scribble";

/** The one voice channel: lofi music all day, no microphones. */
export const VOICE = { id: "lofi-lounge", name: "lofi-lounge", topic: "Lofi music, 24/7. Music only, no talking." } as const;

export type Listener = { k: string; n: string; a: string | null; v: boolean; d: boolean };

/**
 * Who is in the lofi room. Everybody on the community page watches the list;
 * only people who pressed Join are in it. It says a name and a picture, nothing else.
 */
export function useVoiceRoom(me: Listener | null, joined: boolean): Listener[] {
  const [list, setList] = useState<Listener[]>([]);
  const ch = useRef<RealtimeChannel | null>(null);
  const ready = useRef(false);
  const key = me?.k ?? "";
  useEffect(() => {
    let sb: ReturnType<typeof createClient>;
    try {
      sb = createClient();
    } catch {
      return;
    }
    const c = sb.channel("mimo-voice-lofi", { config: { presence: { key: key || `watch-${Math.random().toString(36).slice(2, 8)}` } } });
    ch.current = c;
    c.on("presence", { event: "sync" }, () => {
      const out: Listener[] = [];
      for (const [k, metas] of Object.entries(c.presenceState() as Record<string, unknown[]>)) {
        const m = (metas?.[metas.length - 1] ?? {}) as Partial<Listener>;
        if (typeof m.n !== "string") continue;
        out.push({ k, n: m.n.slice(0, 40), a: typeof m.a === "string" && /^https:\/\//.test(m.a) ? m.a : null, v: m.v === true, d: m.d === true });
      }
      setList(out);
    }).subscribe((s) => {
      ready.current = s === "SUBSCRIBED";
    });
    return () => {
      ready.current = false;
      ch.current = null;
      void sb.removeChannel(c);
    };
  }, [key]);
  const sig = joined && me ? JSON.stringify({ n: me.n, a: me.a, v: me.v, d: me.d }) : "";
  useEffect(() => {
    const c = ch.current;
    if (!c) return;
    let stop = false;
    const go = () => {
      if (stop) return;
      if (!ready.current) {
        window.setTimeout(go, 400);
        return;
      }
      if (sig) void c.track(JSON.parse(sig));
      else void c.untrack();
    };
    go();
    return () => {
      stop = true;
    };
  }, [sig, key]);
  return list;
}

function BotFace({ size }: { size: number }) {
  return (
    <span style={{ width: size, height: size }} className="grid shrink-0 place-items-center rounded-full bg-co text-white" aria-hidden="true">
      <svg viewBox="0 0 32 32" style={{ width: size * 0.7, height: size * 0.7 }}>
        <path d="M16 4v4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" />
        <circle cx="16" cy="3.6" r="1.8" fill="rgb(var(--hl))" stroke="currentColor" strokeWidth={1.6} />
        <rect x="6" y="9" width="20" height="16" rx="5" fill="rgb(var(--paper))" stroke="currentColor" strokeWidth={2.2} />
        <circle cx="12" cy="16" r="2" fill="rgb(var(--ink))" />
        <circle cx="20" cy="16" r="2" fill="rgb(var(--ink))" />
        <path d="M12.5 20.8c2 1.3 5 1.3 7 0" fill="none" stroke="rgb(var(--ink))" strokeWidth={1.8} strokeLinecap="round" />
      </svg>
    </span>
  );
}

function Pic({ p, size }: { p: Listener; size: number }) {
  const [broken, setBroken] = useState(false);
  if (p.a && !broken)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={p.a} alt="" width={size} height={size} referrerPolicy="no-referrer" onError={() => setBroken(true)} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  return (
    <span style={{ width: size, height: size, fontSize: size * 0.46 }} className={`grid shrink-0 place-items-center rounded-full font-serif font-bold uppercase ${p.v ? "bg-hl text-ink" : "bg-line text-mute"}`}>
      {Array.from(p.n)[0] ?? "?"}
    </span>
  );
}

/** Four small bars that move while music plays. */
export function Bars({ on, className = "" }: { on: boolean; className?: string }) {
  return (
    <span className={`inline-flex h-3.5 items-end gap-[2px] ${className}`} aria-hidden="true">
      {[0.55, 1, 0.7, 0.85].map((h, i) => (
        <span key={i} className={`w-[3px] rounded-full bg-current ${on ? "eq-bar" : ""}`} style={{ height: `${h * 100}%`, transform: on ? undefined : "scaleY(0.35)" }} />
      ))}
    </span>
  );
}

/** The voice channel in the channel list, with MIMO and the listeners under it, like a chat app. */
export function VoiceNav({ on, listeners, onOpen }: { on: boolean; listeners: Listener[]; onOpen: () => void }) {
  const lofi = useLofi();
  const shown = listeners.slice(0, 8);
  return (
    <div>
      <button
        type="button"
        onClick={onOpen}
        aria-current={on ? "page" : undefined}
        className={`tap flex min-h-[44px] w-full items-center gap-1.5 rounded-xl px-3 text-left text-[15px] ${on ? "bg-ink/[0.07] font-semibold text-ink" : "text-mute hover:bg-ink/[0.04] hover:text-ink"}`}
      >
        <Icon name="headphones" size={17} />
        <span className="min-w-0 flex-1 truncate">{VOICE.name}</span>
        {listeners.length > 0 && <span className="text-[12.5px] font-semibold tabular-nums text-mute">{listeners.length}</span>}
      </button>
      <ul className="mb-1 ml-7 mt-0.5 grid gap-0.5 text-[13.5px]" aria-label="In the lofi room">
        <li className="flex min-h-[30px] items-center gap-2 px-1.5">
          <BotFace size={22} />
          <span className="min-w-0 flex-1 truncate font-semibold text-co">MIMO</span>
          <Bars on={lofi.on && !lofi.loading} className="text-ok" />
        </li>
        {shown.map((p) => (
          <li key={p.k} className="flex min-h-[30px] items-center gap-2 px-1.5 text-ink">
            <Pic p={p} size={22} />
            <span className="min-w-0 flex-1 truncate">{p.n}</span>
            <Icon name="micOff" size={13} className="shrink-0 text-mute" />
          </li>
        ))}
        {listeners.length > shown.length && <li className="px-1.5 text-[12.5px] text-mute">and {listeners.length - shown.length} more</li>}
      </ul>
    </div>
  );
}

/** A thin bar above your name while you listen, with a button to leave. */
export function VoiceBar({ onOpen }: { onOpen: () => void }) {
  const lofi = useLofi();
  if (!lofi.on) return null;
  return (
    <div className="-mx-4 flex shrink-0 items-center gap-2 border-t border-line bg-paper px-3 py-2">
      <button type="button" onClick={onOpen} className="tap flex min-h-[44px] min-w-0 flex-1 items-center gap-2 rounded-xl px-2 text-left hover:bg-soft">
        <Bars on={!lofi.loading} className="text-ok" />
        <span className="min-w-0">
          <span className="block text-[13px] font-bold text-ok">{lofi.loading ? "Connecting…" : "Listening"}</span>
          <span className="block truncate text-[12.5px] text-mute">{lofi.title ?? VOICE.name}</span>
        </span>
      </button>
      <button type="button" onClick={leaveLofi} aria-label="Leave the lofi room" title="Leave" className="tap grid h-11 w-11 shrink-0 place-items-center rounded-xl text-bad hover:bg-bad/10">
        <Icon name="close" size={19} />
      </button>
    </div>
  );
}

/** The room itself: MIMO plays, everybody listens, nobody talks. */
export function VoiceRoom({ listeners, myKey }: { listeners: Listener[]; myKey: string | null }) {
  const lofi = useLofi();
  const playing = lofi.on && !lofi.loading;
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[760px] px-4 pb-10 pt-6 md:px-8 md:pt-10">
        <p className="font-hand text-[21px] leading-none text-co">music only · open 24/7</p>
        <h2 className="headword mt-2 text-[34px] leading-tight md:text-[42px]">
          <Marker>lofi-lounge</Marker>
        </h2>
        <p className="mt-3 flex items-start gap-2 text-[15px] text-mute">
          <Icon name="micOff" size={18} className="mt-0.5 shrink-0" />
          <span>There are no microphones here, so nobody can talk or hear you. Just study, relax and listen.</span>
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-[1.25fr_1fr]">
          {/* MIMO, always here, always playing. */}
          <div className={`relative rounded-[24px] border-2 border-ink bg-paper p-4 shadow-[4px_5px_0_rgb(var(--ink))] ${playing ? "ring-4 ring-ok/30" : ""}`}>
            <div className="flex items-center gap-3">
              <span className={`relative rounded-full ${playing ? "outline outline-[3px] outline-offset-2 outline-ok" : ""}`}>
                <BotFace size={64} />
              </span>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[18px] font-bold text-co">
                  MIMO <span className="rounded-md bg-co px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-white">BOT</span>
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[14px] font-semibold text-ok">
                  <Bars on={playing} /> Playing lofi 24/7
                </p>
              </div>
            </div>
            <div className="mt-4 rounded-2xl bg-soft px-3.5 py-3">
              <p className="text-[12px] font-semibold text-mute">Now playing</p>
              <p className="mt-0.5 truncate font-serif text-[19px] font-bold">{lofi.on ? lofi.title ?? (lofi.loading ? "Tuning in…" : "Lofi radio") : "Press Join to listen"}</p>
              {lofi.on && lofi.artist && <p className="truncate text-[13.5px] text-mute">{lofi.artist}</p>}
            </div>
          </div>

          {/* Join, leave and volume. */}
          <div className="flex flex-col justify-between gap-3 rounded-[24px] border-2 border-ink bg-hl/25 p-4">
            {lofi.on ? (
              <>
                <label className="block">
                  <span className="flex items-center justify-between text-[14px] font-semibold">
                    Volume <span className="tabular-nums text-mute">{Math.round(lofi.volume * 100)}%</span>
                  </span>
                  <span className="mt-2 flex items-center gap-2">
                    <Icon name="sound" size={18} className="shrink-0 text-mute" />
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={Math.round(lofi.volume * 100)}
                      onChange={(e) => setLofiVolume(Number(e.target.value) / 100)}
                      className="h-11 w-full accent-[rgb(var(--co))]"
                      aria-label="Volume"
                    />
                  </span>
                </label>
                <button type="button" onClick={leaveLofi} className="btn btn-ghost press tap w-full">
                  <Icon name="close" size={18} /> Leave
                </button>
              </>
            ) : (
              <>
                <p className="font-hand text-[20px] leading-snug">tap to start the music on your device</p>
                <button type="button" onClick={joinLofi} className="btn btn-primary press tap w-full">
                  <Icon name="headphones" size={19} /> Join and listen
                </button>
              </>
            )}
            {lofi.problem && <p className="text-[14px] font-semibold text-bad" role="status">{lofi.problem}</p>}
          </div>
        </div>

        <h3 className="mt-8 text-[12px] font-bold uppercase tracking-[0.06em] text-mute">In the room — {listeners.length + 1}</h3>
        <ul className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
          <li className="flex items-center gap-2.5 rounded-2xl border-2 border-ink bg-paper px-3 py-2.5">
            <BotFace size={34} />
            <span className="min-w-0">
              <span className="block truncate text-[14.5px] font-bold text-co">MIMO</span>
              <span className="block text-[12px] text-ok">playing music</span>
            </span>
          </li>
          {listeners.map((p) => (
            <li key={p.k} className="flex items-center gap-2.5 rounded-2xl border-2 border-line bg-paper px-3 py-2.5">
              <Pic p={p} size={34} />
              <span className="min-w-0">
                <span className="block truncate text-[14.5px] font-semibold">
                  {p.n}
                  {p.k === myKey && <span className="font-normal text-mute"> (you)</span>}
                </span>
                <span className="flex items-center gap-1 text-[12px] text-mute">
                  <Icon name="micOff" size={12} /> listening
                </span>
              </span>
            </li>
          ))}
        </ul>
        {listeners.length === 0 && <p className="mt-3 font-hand text-[19px] text-mute">nobody else here yet. be the first!</p>}

        <p className="mt-8 text-[13px] text-mute">
          The music plays on your own device, so it uses your internet. Free CC0 music from Open Lo-Fi.{" "}
          <Link href="/licenses" className="font-semibold text-co underline-offset-2 hover:underline">
            Licences
          </Link>
        </p>
      </div>
    </div>
  );
}
