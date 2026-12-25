"use client";

import { useEffect, useState } from "react";
import { clock } from "@/lib/watch";
import type { Party } from "@/lib/watchParty";
import { Icon } from "../ui/Icon";
import { Spark } from "../ui/art/Art";
import { Friends } from "../ui/pond/PixelFriend";
import { BotAvatar } from "./BotAvatar";

const pen = { stroke: "currentColor", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** One door, 60 wide and 100 high: open with light behind it, locked, or not made yet. */
function Door({ x, y, kind }: { x: number; y: number; kind: "open" | "locked" | "new" }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {kind === "new" ? (
        <>
          <rect width="60" height="100" rx="6" className="fill-paper" {...pen} strokeDasharray="7 7" />
          <path d="M30 38v24M18 50h24" fill="none" {...pen} className="stroke-co" strokeWidth={4} />
        </>
      ) : kind === "open" ? (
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

/** Friends in front of a big screen, seen from behind. */
function CinemaArt({ className = "" }: { className?: string }) {
  const seat = (x: number) => <path key={x} d={`M${x - 27} 152v-20a13 13 0 0 1 13-13h28a13 13 0 0 1 13 13v20`} className="fill-co" {...pen} />;
  return (
    <svg viewBox="0 0 420 150" className={`text-ink ${className}`} aria-hidden="true">
      <path d="M112 100 60 150h300l-52-50Z" className="fill-hl" opacity="0.35" />
      <rect x="110" y="10" width="200" height="92" rx="12" className="fill-paper" {...pen} />
      <path d="M194 36v40l36-20Z" className="fill-hl" {...pen} />
      <path d="M126 90h168" fill="none" {...pen} className="stroke-line" strokeWidth={4} />
      <path d="M126 90h62" fill="none" {...pen} className="stroke-co" strokeWidth={4} />
      {/* people */}
      <circle cx="130" cy="104" r="16" className="fill-hl" {...pen} />
      <path d="M114 106c-3-26 35-26 32 0-3 5-8 6-16 6s-13-1-16-6Z" fill="currentColor" />
      <path d="M192 122c-1-16-2-36 18-36s19 20 18 36Z" fill="currentColor" {...pen} />
      <path d="M197 96q13-7 26 0" fill="none" {...pen} className="stroke-hl" strokeWidth={3.5} />
      <circle cx="290" cy="104" r="16" className="fill-hl" {...pen} />
      <path d="M274 103c0-22 32-22 32 0Z" className="fill-paper" {...pen} />
      <path d="M284 103q6-6 12 0" fill="none" {...pen} />
      {[130, 210, 290].map(seat)}
      {/* popcorn */}
      <g className="tb-bob">
        <path d="M344 88h34l-5 36h-24Z" className="fill-paper" {...pen} />
        <path d="M355 89l2 34M367 89l-2 34" fill="none" {...pen} className="stroke-co" />
        <path d="M343 88c-5-9 6-14 10-9 2-9 14-9 16 0 6-5 15 1 10 9Z" className="fill-hl" {...pen} />
      </g>
      <Spark x={76} y={34} r={8} className="fill-co" />
      <Spark x={50} y={66} r={5} className="fill-hl" delay={700} />
      <Spark x={344} y={30} r={7} className="fill-hl" delay={400} />
    </svg>
  );
}

/** #make-a-room: the bot's message with its two buttons. The rooms themselves are in the channel list. */
export function Lobby({
  name,
  topic,
  me,
  parties,
  onNew,
  onCode,
  onOpen,
}: {
  name: string;
  topic: string;
  /** Null: not signed in. The buttons then ask for that. */
  me: string | null;
  parties: Party[];
  onNew: () => void;
  onCode: () => void;
  onOpen: (id: string) => void;
}) {
  const own = parties.find((p) => p.owner_id === me);
  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] md:px-6">
      <div className="flex flex-col items-start gap-1.5 pb-2 pt-5 md:pt-7">
        <Friends scale={3} act="hop" className="-ml-1" />
        <h2 className="headword mt-1 text-[23px] leading-tight md:mt-2 md:text-[28px]">
          Welcome to #{name}
        </h2>
        <p className="text-[14px] text-mute md:text-[15px]">{topic}</p>
      </div>
      <article className="mt-3 flex gap-2.5 px-1.5 md:gap-3 md:px-2">
        <BotAvatar name="DUKO" />
        <div className="min-w-0 max-w-[560px] flex-1">
          <p className="flex items-center gap-x-2 leading-tight">
            <span className="font-semibold text-co">DUKO</span>
            <span className="inline-flex items-center gap-0.5 rounded bg-co px-1 text-[10.5px] font-bold uppercase leading-[16px] tracking-wide text-white">
              <Icon name="check" size={11} />
              bot
            </span>
          </p>
          <div className="mt-1.5 flex overflow-hidden rounded-lg bg-soft">
            <span className="w-1 shrink-0 bg-co" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <CinemaArt className="w-full bg-co/[0.07] px-2 pt-3" />
              <div className="px-3.5 py-3 md:px-4">
                <p className="text-[14px] first-letter:uppercase leading-none text-co">Watch rooms</p>
                <h3 className="headword mt-1 text-[20px] leading-tight md:text-[22px]">Watch a video with friends</h3>
                <p className="mt-1.5 text-[15px] leading-relaxed">Make a room, add a YouTube video and watch it at the same moment. Everyone sees your room in the channel list.</p>
                <ul className="mt-2 flex flex-col gap-1.5 text-[14.5px] leading-snug">
                  <li className="flex gap-2">
                    <Icon name="play" size={17} className="mt-px shrink-0 text-co" />
                    <span>
                      <strong>Open room:</strong> press it and you are in.
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <Icon name="lock" size={17} className="mt-px shrink-0 text-co" />
                    <span>
                      <strong>Locked room:</strong> you need the code. The room admin has it.
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={own ? () => onOpen(own.id) : onNew} className="btn btn-primary press min-h-[48px] flex-1 whitespace-nowrap px-4">
              <Icon name={own ? "arrow" : "plus"} size={18} />
              {own ? "Go to your room" : "Create a room"}
            </button>
            <button type="button" onClick={onCode} className="btn btn-ghost press min-h-[48px] flex-1 whitespace-nowrap px-4">
              <Icon name="hash" size={18} />
              Join with a code
            </button>
          </div>
          {own && own.closesAt !== null && (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad">
              Nobody is in “{own.name}”. It closes in <Closing at={own.closesAt} />
              <span className="sr-only">less than a minute</span>
            </p>
          )}
          {!me && <p className="mt-3 text-[14.5px] text-mute">Sign in to make a room or to see the rooms.</p>}
        </div>
      </article>
    </div>
  );
}
