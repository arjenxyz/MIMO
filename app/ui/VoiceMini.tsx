"use client";

import Link from "next/link";
import { leaveVoice, toggleMute, useVoice } from "@/lib/voice/call";
import { Icon } from "./Icon";

/** You are still in a voice room on the other pages of MIMO: its name, your microphone and the way out. */
export function VoiceMini({ path }: { path: string }) {
  const { call, rooms } = useVoice();
  if (!call || path.startsWith("/announcements")) return null;
  const room = rooms.find((r) => r.id === call.room);
  const off = call.muted || call.deaf;
  return (
    <>
      <div className="h-14" aria-hidden="true" />
      <div role="region" aria-label="Voice room" className="fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] right-3 z-40 flex h-12 items-center gap-0.5 rounded-full border-2 border-line bg-paper pl-3.5 pr-1 shadow-[0_16px_36px_-22px_rgb(13_36_130/0.5)] md:bottom-5 md:right-5">
        <Link href="/announcements?show=voice" title="Open the voice room" className="tap flex min-w-0 items-center gap-2 pr-1">
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${call.talking.size ? "bg-ok ring-4 ring-ok/25" : "bg-ok"}`} aria-hidden="true" />
          <span className="max-w-[130px] truncate text-[13.5px] font-semibold sm:max-w-[200px]">{room?.name ?? "Voice room"}</span>
        </Link>
        <button type="button" onClick={() => void toggleMute()} aria-pressed={off} aria-label={off ? "Unmute" : "Mute"} className={`tap grid h-10 w-10 shrink-0 place-items-center rounded-full ${off ? "bg-badbg text-bad" : "hover:bg-soft"}`}>
          <Icon name={off ? "micOff" : "mic"} size={18} />
        </button>
        <button type="button" onClick={leaveVoice} aria-label="Leave the voice room" title="Leave" className="tap grid h-10 w-10 shrink-0 place-items-center rounded-full text-bad hover:bg-badbg">
          <Icon name="phoneOff" size={19} />
        </button>
      </div>
    </>
  );
}
