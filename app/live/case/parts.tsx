"use client";

import type { ClueStep, Look, Suspect } from "@/lib/live/cases";
import { clueParts } from "@/lib/live/cases";

/** Colours for the detective desk. Paper stays paper in the dark theme too, so its ink stays dark. */
export const DESK = {
  kraft: "#e8d3a7",
  kraftDark: "#cfb37c",
  paperInk: "#1f1a14",
  string: "#d62828",
  cork: "#c79a62",
  note: "#fff4b8",
} as const;

const SKIN = ["#f6d7b8", "#e5b088", "#b9794b", "#7b4a2a"];

/** A suspect's face, drawn in the same hand style as the rest of MIMO. */
export function Face({ look, className = "" }: { look: Look; className?: string }) {
  const skin = SKIN[look.skin];
  const ink = DESK.paperInk;
  const hair = look.hairColor;
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <rect width="100" height="100" fill="#e9eef1" />
      <path d="M0 78 L100 66 L100 100 L0 100Z" fill="#dde5ea" />
      {/* Hair behind the head */}
      {look.hair === "long" && <path d="M27 44 C24 12 76 12 73 44 L77 82 L62 74 L62 52 L38 52 L38 74 L23 82Z" fill={hair} stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />}
      {look.hair === "pony" && <path d="M66 30 C86 32 88 58 80 74 C79 60 76 46 66 40Z" fill={hair} stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />}
      {/* Shirt and neck */}
      <path d="M14 101 C17 80 32 71 50 71 C68 71 83 80 86 101Z" fill={look.shirt} stroke={ink} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M43 62 L43 73 Q50 78 57 73 L57 62Z" fill={skin} stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
      {/* Head */}
      <ellipse cx="50" cy="44" rx="20" ry="23" fill={skin} stroke={ink} strokeWidth="2.4" />
      <path d="M30 46 q-4 1 -3 6 q1 4 4 3" fill={skin} stroke={ink} strokeWidth="2" strokeLinecap="round" />
      <path d="M70 46 q4 1 3 6 q-1 4 -4 3" fill={skin} stroke={ink} strokeWidth="2" strokeLinecap="round" />
      {look.beard && <path d="M31 50 C33 74 67 74 69 50 C64 63 36 63 31 50Z" fill={hair} stroke={ink} strokeWidth="2" strokeLinejoin="round" />}
      {/* Face */}
      <circle cx="42" cy="45" r="2.3" fill={ink} />
      <circle cx="58" cy="45" r="2.3" fill={ink} />
      <path d="M38 38 q4 -2.5 8 -0.5 M54 37.5 q4 -2 8 0.5" fill="none" stroke={ink} strokeWidth="2" strokeLinecap="round" />
      <path d="M50 47 q-2 5 1 6" fill="none" stroke={ink} strokeWidth="1.8" strokeLinecap="round" />
      <path d={look.beard ? "M45 58.5 Q50 61 55 58.5" : "M44 57 Q50 61.5 56 57"} fill="none" stroke={ink} strokeWidth="2.2" strokeLinecap="round" />
      {look.glasses && (
        <g fill="none" stroke={ink} strokeWidth="2">
          <circle cx="42" cy="45" r="6.2" />
          <circle cx="58" cy="45" r="6.2" />
          <path d="M48.2 45 h3.6" />
        </g>
      )}
      {/* Hair on top */}
      {look.hair === "short" && <path d="M29 42 C27 17 73 17 71 42 C66 31 45 27 29 42Z" fill={hair} stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />}
      {(look.hair === "long" || look.hair === "pony" || look.hair === "bun") && (
        <path d="M29 41 C29 18 71 18 71 41 C63 29 42 28 29 41Z" fill={hair} stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
      )}
      {look.hair === "bun" && <circle cx="50" cy="16" r="8" fill={hair} stroke={ink} strokeWidth="2.2" />}
      {look.hair === "curly" && (
        <g fill={hair} stroke={ink} strokeWidth="2">
          {[
            [32, 32],
            [38, 24],
            [47, 20],
            [56, 21],
            [64, 26],
            [69, 34],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="8" />
          ))}
        </g>
      )}
      {look.hair === "bald" && <path d="M31 38 q-1 -5 3 -8 M69 38 q1 -5 -3 -8" fill="none" stroke={hair} strokeWidth="3" strokeLinecap="round" />}
      {look.hair === "cap" && (
        <g stroke={ink} strokeWidth="2.2" strokeLinejoin="round">
          <path d="M29 37 C29 14 71 14 71 37Z" fill={look.shirt} />
          <path d="M60 36 L86 38 C84 43 68 42 60 40Z" fill={look.shirt} />
          <circle cx="50" cy="17" r="2" fill={ink} />
        </g>
      )}
    </svg>
  );
}

type Stamp = "cleared" | "guilty" | null;

/** A suspect's photo pinned to the board, with their name in handwriting. */
export function Polaroid({
  suspect,
  stamp = null,
  tilt = 0,
  dim = false,
  size = "md",
  badge,
  className = "",
}: {
  suspect: Suspect;
  stamp?: Stamp;
  tilt?: number;
  dim?: boolean;
  size?: "sm" | "md" | "lg";
  badge?: React.ReactNode;
  className?: string;
}) {
  const w = size === "sm" ? "w-[58px]" : size === "lg" ? "w-[clamp(150px,17vw,250px)]" : "w-[clamp(110px,12.5vw,190px)]";
  return (
    <figure
      className={`relative shrink-0 rounded-[4px] border-2 bg-white p-[6%] pb-[3%] shadow-[3px_4px_0_0_rgba(31,26,20,0.85)] transition-[filter,opacity] duration-500 ${w} ${dim ? "opacity-60 grayscale" : ""} ${className}`}
      style={{ transform: `rotate(${tilt}deg)`, borderColor: DESK.paperInk, color: DESK.paperInk }}
    >
      {size !== "sm" && <span className="absolute -top-2.5 left-1/2 h-4 w-12 -translate-x-1/2 -rotate-3 bg-hl/80" aria-hidden="true" />}
      <Face look={suspect.look} className="block aspect-square w-full border" />
      {size !== "sm" && (
        <figcaption className="pt-1 text-center font-hand font-semibold leading-none" style={{ fontSize: size === "lg" ? "clamp(22px,2.2vw,34px)" : "clamp(17px,1.7vw,26px)" }}>
          {suspect.name}
        </figcaption>
      )}
      {stamp && (
        <span
          className={`stamp-in pointer-events-none absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 -rotate-[14deg] whitespace-nowrap rounded-md border-[3px] px-2 py-0.5 font-mono font-black uppercase tracking-wider ${
            stamp === "cleared" ? "border-[#15803d] text-[#15803d]" : "border-[#c1121f] text-[#c1121f]"
          }`}
          style={{ fontSize: size === "sm" ? 9 : size === "lg" ? "clamp(20px,2vw,32px)" : "clamp(13px,1.3vw,20px)", background: "rgba(255,255,255,0.72)" }}
        >
          {stamp === "cleared" ? "Cleared" : "Guilty"}
        </span>
      )}
      {badge}
    </figure>
  );
}

/** The clue text, with its word marked. `open` shows the meaning under the word. */
export function ClueText({ step, open = false, className = "" }: { step: ClueStep; open?: boolean; className?: string }) {
  return (
    <p className={className}>
      {clueParts(step.text).map((p, i) =>
        p.word ? (
          <span key={i} className="relative inline-block">
            <mark className={`rounded-md px-1 font-bold text-inherit ${open ? "bg-ok/30" : "bg-hl"}`} style={{ color: "inherit" }}>
              {p.t}
            </mark>
          </span>
        ) : (
          <span key={i}>{p.t}</span>
        ),
      )}
    </p>
  );
}

/** A clue as a thing on the desk: a photo, a note, a receipt, a ticket, a phone message or a statement. */
export function Evidence({ step, open = false, big = false, className = "" }: { step: ClueStep; open?: boolean; big?: boolean; className?: string }) {
  const text = big ? "text-[clamp(22px,2.5vw,40px)] leading-snug" : "text-[17px] leading-snug";
  const label = (
    <p className={`mb-2 font-hand font-semibold leading-none ${big ? "text-[clamp(20px,1.9vw,30px)]" : "text-[18px]"}`} style={{ color: "#7a5a2b" }}>
      {step.title}
    </p>
  );
  const ink = { color: DESK.paperInk };
  switch (step.doc) {
    case "note":
      return (
        <div
          className={`relative -rotate-1 rounded-[6px] border-2 p-[5%] shadow-[4px_5px_0_0_rgba(31,26,20,0.85)] ${className}`}
          style={{
            ...ink,
            borderColor: DESK.paperInk,
            background: `repeating-linear-gradient(${DESK.note} 0 calc(1.6em - 1px), #e6d27a calc(1.6em - 1px) 1.6em)`,
          }}
        >
          <span className="absolute -top-3 left-6 h-5 w-16 rotate-2 bg-co/25" aria-hidden="true" />
          {label}
          <ClueText step={step} open={open} className={`font-hand font-semibold ${big ? "text-[clamp(26px,2.9vw,46px)] leading-[1.6em]" : "text-[20px] leading-[1.6em]"}`} />
        </div>
      );
    case "receipt":
    case "ticket":
      return (
        <div
          className={`relative rotate-1 border-2 border-b-0 p-[5%] pb-[7%] font-mono shadow-[4px_5px_0_0_rgba(31,26,20,0.85)] ${className}`}
          style={{
            ...ink,
            borderColor: DESK.paperInk,
            background: step.doc === "ticket" ? "#dff1f7" : "#ffffff",
            clipPath: "polygon(0 0,100% 0,100% 94%,96% 100%,92% 94%,88% 100%,84% 94%,80% 100%,76% 94%,72% 100%,68% 94%,64% 100%,60% 94%,56% 100%,52% 94%,48% 100%,44% 94%,40% 100%,36% 94%,32% 100%,28% 94%,24% 100%,20% 94%,16% 100%,12% 94%,8% 100%,4% 94%,0 100%)",
          }}
        >
          {label}
          {step.doc === "ticket" && <div className="mb-3 border-t-2 border-dashed" style={{ borderColor: DESK.paperInk }} />}
          <ClueText step={step} open={open} className={`font-semibold ${text}`} />
        </div>
      );
    case "message":
      return (
        <div className={`relative rounded-[28px] border-2 bg-[#f4f4f5] p-[5%] shadow-[4px_5px_0_0_rgba(31,26,20,0.85)] ${className}`} style={{ ...ink, borderColor: DESK.paperInk }}>
          {label}
          <div className="rounded-[20px] rounded-bl-md bg-white px-[5%] py-[4%] shadow-sm">
            <ClueText step={step} open={open} className={text} />
          </div>
        </div>
      );
    case "photo":
      return (
        <div className={`relative rotate-1 border-2 bg-white p-[4%] shadow-[4px_5px_0_0_rgba(31,26,20,0.85)] ${className}`} style={{ ...ink, borderColor: DESK.paperInk }}>
          <span className="absolute -top-3 right-8 h-5 w-16 -rotate-3 bg-hl/80" aria-hidden="true" />
          <div className="mb-3 flex items-center gap-2 rounded-sm px-3 py-2" style={{ background: "#2b3440", color: "#f8fafc" }}>
            <CameraMark />
            <span className={`font-mono font-bold uppercase tracking-wide ${big ? "text-[clamp(14px,1.2vw,19px)]" : "text-[12px]"}`}>{step.title}</span>
          </div>
          <ClueText step={step} open={open} className={text} />
        </div>
      );
    default:
      return (
        <div className={`relative -rotate-[0.6deg] border-2 bg-white p-[5%] shadow-[4px_5px_0_0_rgba(31,26,20,0.85)] ${className}`} style={{ ...ink, borderColor: DESK.paperInk }}>
          <p className={`mb-2 font-mono font-black uppercase tracking-[0.2em] ${big ? "text-[clamp(13px,1.1vw,18px)]" : "text-[11px]"}`} style={{ color: "#7a5a2b" }}>
            Statement · {step.title}
          </p>
          <ClueText step={step} open={open} className={`font-serif ${text}`} />
        </div>
      );
  }
}

function CameraMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h3l2-2.5h6L17 8h3v11H4Z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

/** The word and its meaning, as the class learns it. */
export function WordCard({ step, className = "" }: { step: ClueStep; className?: string }) {
  return (
    <div className={`rounded-2xl border-2 border-ink bg-paper px-4 py-3 shadow-[3px_4px_0_0_rgb(var(--ink)/0.9)] ${className}`}>
      <p className="font-hand text-[18px] leading-none text-co">new word</p>
      <p className="mt-1 font-serif text-[clamp(26px,2.6vw,44px)] font-bold leading-tight">
        {step.word} <span className="text-[0.55em] font-semibold text-mute">= {step.options[step.a]}</span>
      </p>
      <p lang="tr" className="text-[clamp(15px,1.3vw,20px)] text-mute">
        Türkçe: <b className="text-ink">{step.tr}</b>
      </p>
    </div>
  );
}
