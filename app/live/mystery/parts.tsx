"use client";

import type { Clue, Mystery } from "@/lib/live/mystery";
import { TEAMS } from "@/lib/live/mystery";
import { DESK, Face } from "../case/parts";

/** What the class knows so far: who was in which room, who had which thing. */
export type Known = { room: Map<number, number>; owner: Map<number, number>; thief: boolean };

/** The house: two floors, two rooms on each. The room with the treasure is marked; found people stand in their rooms. */
export function House({ m, known, big = false, className = "" }: { m: Mystery; known?: Known; big?: boolean; className?: string }) {
  const order = [0, 1, 2, 3].sort((a, b) => m.rooms[b].floor - m.rooms[a].floor || m.rooms[a].side - m.rooms[b].side);
  const label = big ? "text-[clamp(16px,1.5vw,24px)]" : "text-[15px]";
  return (
    <div className={`relative ${className}`} style={{ color: DESK.paperInk }}>
      {/* the roof */}
      <svg viewBox="0 0 200 30" preserveAspectRatio="none" className="block h-[clamp(18px,3vh,34px)] w-full" aria-hidden="true">
        <path d="M6 29 L100 3 L194 29Z" fill={DESK.kraftDark} stroke={DESK.paperInk} strokeWidth="2.5" strokeLinejoin="round" />
      </svg>
      <div className="grid grid-cols-[auto_1fr_1fr] gap-0 rounded-b-xl border-2 border-t-0 bg-white" style={{ borderColor: DESK.paperInk }}>
        {order.map((r, k) => {
          const room = m.rooms[r];
          const crime = r === m.crimeRoom;
          const who = known ? [...known.room.entries()].filter(([, rr]) => rr === r).map(([p]) => p) : [];
          return (
            <div key={r} className="contents">
              {k % 2 === 0 && (
                <span
                  className={`grid place-items-center border-r-2 px-1 font-mono font-bold uppercase tracking-widest [writing-mode:vertical-rl] rotate-180 ${big ? "text-[clamp(10px,0.9vw,14px)]" : "text-[10px]"} ${k ? "border-t-2" : ""}`}
                  style={{ borderColor: DESK.paperInk, color: "#7a5a2b" }}
                >
                  {room.floor ? "upstairs" : "downstairs"}
                </span>
              )}
              <div
                className={`relative flex min-h-[clamp(72px,12vh,150px)] flex-col p-2 ${k % 2 ? "" : "border-r-2"} ${k > 1 ? "border-t-2" : ""}`}
                style={{ borderColor: DESK.paperInk, background: crime ? "#fff1f1" : undefined }}
              >
                <p className={`font-serif font-bold leading-tight ${label}`}>{room.word}</p>
                {crime && (
                  <p className={`mt-0.5 font-hand font-semibold leading-none text-[#c1121f] ${big ? "text-[clamp(14px,1.3vw,20px)]" : "text-[14px]"}`}>
                    ★ the {m.treasure.word} was here
                  </p>
                )}
                {who.length > 0 && (
                  <div className="mt-auto flex flex-wrap items-end gap-1.5">
                    {who.map((p) => {
                      const t = known ? [...known.owner.entries()].find(([, o]) => o === p)?.[0] : undefined;
                      return (
                        <span key={p} className="drop-in flex items-center gap-1 rounded-full border-2 bg-white py-0.5 pl-0.5 pr-2" style={{ borderColor: DESK.paperInk }}>
                          <Face look={m.people[p].look} className={`${big ? "h-[clamp(26px,3vw,44px)] w-[clamp(26px,3vw,44px)]" : "h-7 w-7"} rounded-full`} />
                          <span className={`font-bold leading-tight ${big ? "text-[clamp(13px,1.2vw,18px)]" : "text-[13px]"}`}>
                            {m.people[p].name}
                            {t !== undefined && <span className="font-normal"> · {m.things[t].word}</span>}
                          </span>
                          {crime && known?.thief && p === m.thief && <span className="stamp-in font-mono text-[12px] font-black text-[#c1121f]">THIEF</span>}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** The four people with what you can see on them (glasses, a hat), which some clues talk about. */
export function People({ m, size = "md", className = "" }: { m: Mystery; size?: "sm" | "md"; className?: string }) {
  return (
    <ul className={`grid grid-cols-4 gap-2 ${className}`}>
      {m.people.map((p) => (
        <li key={p.name} className="flex min-w-0 flex-col items-center text-center">
          <span className="block w-full max-w-[clamp(64px,8vw,120px)] rounded-[4px] border-2 bg-white p-1 shadow-[2px_3px_0_0_rgba(31,26,20,0.8)]" style={{ borderColor: DESK.paperInk }}>
            <Face look={p.look} className="block w-full" />
          </span>
          <span className={`mt-1 font-hand font-semibold leading-none ${size === "sm" ? "text-[16px]" : "text-[clamp(17px,1.6vw,26px)]"}`}>{p.name}</span>
          <span className={`mt-0.5 flex flex-wrap justify-center gap-1 ${size === "sm" ? "text-[11px]" : "text-[clamp(11px,0.95vw,14px)]"}`}>
            <span className={`rounded-full border px-1.5 font-semibold ${p.glasses ? "border-ink bg-hl/60" : "border-line text-mute"}`}>{p.glasses ? "glasses" : "no glasses"}</span>
            <span className={`rounded-full border px-1.5 font-semibold ${p.hat ? "border-ink bg-hl/60" : "border-line text-mute"}`}>{p.hat ? "hat" : "no hat"}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The four things someone had in their hands. */
export function Things({ m, className = "" }: { m: Mystery; className?: string }) {
  return (
    <p className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      <span className="font-hand text-[1.1em] text-co">things:</span>
      {m.things.map((t) => (
        <span key={t.word} className="rounded-lg border-2 border-ink bg-paper px-2 py-0.5 font-semibold">
          {t.word}
        </span>
      ))}
    </p>
  );
}

/** One clue, on a note in its team's colour. */
export function ClueNote({ clue, n, big = false, mark = false, className = "" }: { clue: Clue; n: number; big?: boolean; mark?: boolean; className?: string }) {
  const team = TEAMS[clue.team];
  return (
    <div
      className={`relative flex items-start gap-2 rounded-md border-2 py-2 pl-2 pr-3 shadow-[2px_3px_0_0_rgba(31,26,20,0.7)] ${mark ? "ring-4 ring-ok/50" : ""} ${className}`}
      style={{ background: DESK.note, borderColor: DESK.paperInk, color: DESK.paperInk }}
    >
      <span className={`grid shrink-0 place-items-center rounded-md font-mono font-black ${team.cls} ${big ? "h-9 min-w-9 px-1 text-[17px]" : "h-7 min-w-7 px-1 text-[13px]"}`}>{n}</span>
      <span className={`min-w-0 font-semibold leading-snug ${big ? "text-[clamp(17px,1.7vw,27px)]" : "text-[15.5px]"}`}>{clue.text}</span>
    </div>
  );
}

export function TeamChip({ team, className = "" }: { team: number; className?: string }) {
  const t = TEAMS[team];
  return <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 font-bold ${t.cls} ${className}`}>Team {t.name}</span>;
}
