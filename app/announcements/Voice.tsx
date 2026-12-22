"use client";

import { useState } from "react";
import { useVoiceListeners, type Listener } from "@/lib/voice/room";
import { joinLofi, leaveLofi, setLofiVolume, useLofi } from "@/lib/voice/lofi";
import { Icon } from "../ui/Icon";

/** The one voice channel: lofi music all day, no microphones. */
export const VOICE = { id: "lofi-lounge", name: "lofi-lounge", topic: "Lofi music, 24/7. Music only, no talking." } as const;

export type { Listener };
export { useVoiceListeners };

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
        {!on && <span className="text-[12px] font-semibold text-co">tap to listen</span>}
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

/** A thin bar above your name while you listen: what plays, the volume and a button to leave. */
export function VoiceBar() {
  const lofi = useLofi();
  if (!lofi.on) return null;
  return (
    <div className="-mx-4 shrink-0 border-t border-line bg-paper px-4 pb-2 pt-2.5">
      <div className="flex items-center gap-2.5">
        <Bars on={!lofi.loading && !lofi.problem} className={lofi.problem ? "text-bad" : "text-ok"} />
        <span className="min-w-0 flex-1" role="status">
          <span className={`block text-[13px] font-bold ${lofi.problem ? "text-bad" : "text-ok"}`}>
            {lofi.problem ? "No music" : lofi.loading ? "Connecting…" : `Listening · ${VOICE.name}`}
          </span>
          <span className="block truncate text-[12.5px] text-mute">{lofi.problem ?? lofi.title ?? "Lofi radio"}</span>
        </span>
        {lofi.problem ? (
          <button type="button" onClick={joinLofi} className="tap h-9 shrink-0 rounded-lg px-2.5 text-[13px] font-bold text-co hover:bg-soft">
            Try again
          </button>
        ) : null}
        <button type="button" onClick={leaveLofi} aria-label="Leave lofi-lounge" title="Leave" className="tap grid h-10 w-10 shrink-0 place-items-center rounded-xl text-bad hover:bg-bad/10">
          <Icon name="close" size={19} />
        </button>
      </div>
      <label className="mt-1 flex items-center gap-2">
        <Icon name="sound" size={16} className="shrink-0 text-mute" />
        <span className="sr-only">Volume</span>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={Math.round(lofi.volume * 100)}
          onChange={(e) => setLofiVolume(Number(e.target.value) / 100)}
          className="h-8 w-full accent-[rgb(var(--co))]"
        />
      </label>
    </div>
  );
}
