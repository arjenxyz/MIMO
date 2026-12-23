"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { leaveLofi, setLofiVolume, useLofi } from "@/lib/voice/lofi";
import { Icon } from "./Icon";

/** Pages with their own music, where lofi would play on top of it. */
const OWN_MUSIC = [/^\/live\/host/, /^\/play/];

function Bars({ on }: { on: boolean }) {
  return (
    <span className="inline-flex h-3.5 items-end gap-[2px] text-ok" aria-hidden="true">
      {[0.55, 1, 0.7, 0.85].map((h, i) => (
        <span key={i} className={`w-[3px] rounded-full bg-current ${on ? "eq-bar" : ""}`} style={{ height: `${h * 100}%`, transform: on ? undefined : "scaleY(0.35)" }} />
      ))}
    </span>
  );
}

/**
 * The lofi music keeps playing while you move around MIMO. Outside the community page
 * a small pill in the corner shows what plays, with the volume and a quick way to stop.
 */
export function LofiMini({ path }: { path: string }) {
  const lofi = useLofi();
  const [vol, setVol] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const clash = OWN_MUSIC.some((re) => re.test(path));
  useEffect(() => {
    if (clash && lofi.on) leaveLofi();
  }, [clash, lofi.on]);
  useEffect(() => {
    if (!vol) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setVol(false);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setVol(false);
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", key);
    };
  }, [vol]);
  if (!lofi.on || clash || path.startsWith("/announcements")) return null;
  return (
    <>
      {/* Room under the page's last lines, so the pill never hides them. */}
      <div className="h-14" aria-hidden="true" />
      <div
        ref={box}
        role="region"
        aria-label="Lofi music"
        className="fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] right-3 z-40 md:bottom-5 md:right-5"
      >
        {vol && (
          <div className="pop absolute bottom-[calc(100%+8px)] right-0 w-[220px] rounded-2xl border-2 border-line bg-paper p-3 shadow-[0_16px_36px_-22px_rgb(13_36_130/0.5)]">
            <label className="flex items-center justify-between text-[13px] font-semibold">
              Volume <span className="tabular-nums text-mute">{Math.round(lofi.volume * 100)}%</span>
            </label>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(lofi.volume * 100)}
              onChange={(e) => setLofiVolume(Number(e.target.value) / 100)}
              aria-label="Volume"
              className="mt-1 h-9 w-full accent-[rgb(var(--co))]"
            />
          </div>
        )}
        <div className="flex h-12 items-center gap-1 rounded-full border-2 border-line bg-paper pl-3.5 pr-1 shadow-[0_16px_36px_-22px_rgb(13_36_130/0.5)]">
          <Link href="/announcements" className="tap flex min-w-0 items-center gap-2 pr-1" title="lofi-lounge">
            <Bars on={!lofi.loading && !lofi.problem} />
            <span className="max-w-[120px] truncate text-[13.5px] font-semibold sm:max-w-[200px]" role="status">
              {lofi.problem ? "No music" : lofi.loading ? "Connecting…" : lofi.title ?? "Lofi radio"}
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setVol((v) => !v)}
            aria-expanded={vol}
            aria-label="Volume"
            className="tap grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink hover:bg-soft"
          >
            <Icon name="sound" size={18} />
          </button>
          <button type="button" onClick={leaveLofi} aria-label="Stop the lofi music" title="Stop" className="tap grid h-10 w-10 shrink-0 place-items-center rounded-full text-bad hover:bg-bad/10">
            <Icon name="close" size={18} />
          </button>
        </div>
      </div>
    </>
  );
}
