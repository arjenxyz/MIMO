"use client";

import { useState } from "react";
import { useVoiceListeners, type Listener } from "@/lib/voice/room";
import { joinLofi, leaveLofi, setLofiVolume, useLofi } from "@/lib/voice/lofi";
import { Icon } from "../ui/Icon";
import { DockPicture } from "./DockPicture";

/** The one voice channel: lofi music all day, no microphones. */
export const VOICE = { id: "lofi-lounge", name: "lofi-lounge", topic: "Lofi music, 24/7. Music only, no talking." } as const;

export type { Listener };
export { useVoiceListeners };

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

/** The voice channel in the channel list: Mimo's room. It sleeps in the dark until you press it, then the music plays and the lamp is on. */
export function VoiceNav({ on, listeners, onOpen }: { on: boolean; listeners: Listener[]; onOpen: () => void }) {
  const lofi = useLofi();
  const plays = on && !lofi.loading && !lofi.problem;
  const shown = listeners.slice(0, 3);
  const line = !on ? "Press to listen" : (lofi.problem ?? (lofi.loading ? "Connecting…" : (lofi.title ?? "Lofi radio")));
  return (
    <div className="relative mb-3 mt-1 overflow-hidden rounded-2xl bg-paper ring-1 ring-line">
      <button type="button" onClick={lofi.problem ? joinLofi : on ? leaveLofi : onOpen} aria-label={lofi.problem ? "Try the music again" : on ? "Stop the lofi music" : "Listen to lofi-lounge"} className="tap group block w-full text-left">
        <span className="relative block h-[76px]">
          <DockPicture id={plays ? "room-lofi" : "room-quiet"} still={plays ? false : "hover"} />
        </span>
        <span className="flex items-center gap-2.5 py-2 pl-2.5 pr-3">
          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${on ? "bg-soft text-ink group-hover:bg-line" : "bg-co"}`} style={on ? undefined : { color: "rgb(var(--onco, 255 255 255))" }}>
            <Icon name={lofi.problem ? "refresh" : on ? "pause" : "play"} size={17} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14.5px] font-semibold leading-tight">{VOICE.name}</span>
            <span role="status" className={`mt-0.5 block text-[12.5px] leading-tight ${lofi.problem ? "text-bad" : "truncate text-mute"}`}>
              {line}
            </span>
          </span>
          {shown.length > 0 && (
            <span className="flex shrink-0 items-center" title={listeners.map((p) => p.n).join(", ")}>
              <span className="sr-only">Listening: {listeners.map((p) => p.n).join(", ")}</span>
              {shown.map((p, i) => (
                <span key={p.k} className={`rounded-full ring-2 ring-paper ${i ? "-ml-2" : ""}`} aria-hidden="true">
                  <Pic p={p} size={22} />
                </span>
              ))}
              {listeners.length > shown.length && <span className="ml-1 text-[12.5px] font-semibold tabular-nums text-mute">+{listeners.length - shown.length}</span>}
            </span>
          )}
        </span>
      </button>
      {on && (
        <label className="-mt-1 flex items-center gap-2 px-3 pb-1.5">
          <Icon name="sound" size={16} className="shrink-0 text-mute" />
          <span className="sr-only">Volume</span>
          <input type="range" min={0} max={100} step={5} value={Math.round(lofi.volume * 100)} onChange={(e) => setLofiVolume(Number(e.target.value) / 100)} className="h-8 w-full accent-[rgb(var(--co))]" />
        </label>
      )}
    </div>
  );
}
