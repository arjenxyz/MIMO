"use client";

import { type DetectiveCase, clueNumber, stepChoices } from "@/lib/live/cases";
import { CHOICE_STYLE } from "@/lib/live/client";
import { DESK, Evidence, Face, WordCard } from "./parts";

/** On a phone, waiting for the case to start. */
export function CaseLobby({ kase }: { kase: DetectiveCase }) {
  return (
    <div className="my-auto flex flex-col items-center py-8 text-center">
      <p className="mm-write -rotate-1 font-hand text-[30px] text-co">you’re in, detective!</p>
      <div
        className="relative mt-5 w-full max-w-[340px] -rotate-1 rounded-[18px] rounded-tl-none border-2 px-5 pb-5 pt-4 text-left shadow-[4px_5px_0_0_rgba(31,26,20,0.85)]"
        style={{ background: DESK.kraft, borderColor: DESK.paperInk, color: DESK.paperInk }}
      >
        <span
          className="absolute -top-[26px] left-[-2px] rounded-t-lg border-2 border-b-0 px-3 pt-0.5 font-mono text-[12px] font-bold uppercase tracking-widest"
          style={{ background: DESK.kraft, borderColor: DESK.paperInk }}
        >
          Case No. {kase.number}
        </span>
        <p className="font-serif text-[26px] font-bold leading-tight">{kase.title}</p>
        <p className="mt-1 font-mono text-[12px] font-bold uppercase tracking-widest" style={{ color: "#7a5a2b" }}>
          {kase.place} · {kase.level}
        </p>
        <div className="mt-3 flex justify-between gap-1.5">
          {kase.suspects.map((s) => (
            <span key={s.name} className="flex min-w-0 flex-1 flex-col items-center">
              <Face look={s.look} className="w-full rounded-sm border-2" />
              <span className="mt-0.5 truncate font-hand text-[15px] font-semibold">{s.name}</span>
            </span>
          ))}
        </div>
      </div>
      <p className="mt-5 text-[20px] font-bold">Look at the big screen.</p>
      <p className="mt-1 text-mute">Read every clue. The words help you find the thief.</p>
    </div>
  );
}

/** On a phone: the question for one step of the case. */
export function CaseQuestion({
  kase,
  index,
  prompt,
  options,
  left,
  picked,
  failed,
  onPick,
}: {
  kase: DetectiveCase;
  index: number;
  prompt: string;
  options: string[];
  left: number;
  picked: number | null;
  failed: boolean;
  onPick: (i: number) => void;
}) {
  const step = kase.steps[index];
  if (!step) return null;
  const who = step.kind !== "clue" ? stepChoices(kase, index) : [];
  const label = step.kind === "clue" ? `clue ${clueNumber(kase, index).n} of ${clueNumber(kase, index).of}` : step.kind === "final" ? "the big question" : "who is not the thief?";

  return (
    <div className="flex flex-1 flex-col">
      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="font-hand text-[21px] text-co">{label}</p>
        <span className="grid h-11 w-11 place-items-center rounded-full border-2 border-ink bg-hl font-bold tabular-nums">{left}</span>
      </div>
      {step.kind === "clue" && <Evidence step={step} className="mt-2" />}
      <h1 className={`headword mt-4 break-words leading-tight ${step.kind === "clue" ? "text-[26px]" : "text-[30px]"}`}>{prompt}</h1>
      {picked !== null ? (
        <div className="my-auto flex flex-col items-center py-8 text-center">
          <span className={`grid h-20 w-20 place-items-center rounded-3xl border-2 border-ink text-[40px] ${CHOICE_STYLE[picked].bg}`} aria-hidden="true">
            {CHOICE_STYLE[picked].shape}
          </span>
          <p className="mt-4 text-[22px] font-bold">Answer sent!</p>
          <p className="text-mute">Wait for the others.</p>
        </div>
      ) : step.kind === "clue" ? (
        <div className="mt-3 grid flex-1 grid-cols-1 gap-2.5 pb-2">
          {options.map((o, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onPick(i)}
              className={`tap press flex min-h-[60px] items-center gap-3 rounded-[20px] border-2 border-ink px-4 text-left shadow-[3px_4px_0_0_rgb(var(--ink)/0.9)] ${CHOICE_STYLE[i].bg}`}
            >
              <span className="text-[22px]" aria-hidden="true">
                {CHOICE_STYLE[i].shape}
              </span>
              <span className="min-w-0 flex-1 text-[18px] font-bold leading-tight">{o}</span>
            </button>
          ))}
          {failed && <p className="text-center font-semibold text-bad">That didn’t send. Tap again.</p>}
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3 pb-2">
          {options.map((o, i) => {
            const s = kase.suspects[who[i]];
            return (
              <button
                key={i}
                type="button"
                onClick={() => onPick(i)}
                className={`tap press flex flex-col items-center gap-1 rounded-[20px] border-2 border-ink p-2 shadow-[3px_4px_0_0_rgb(var(--ink)/0.9)] ${CHOICE_STYLE[i].bg}`}
              >
                {s && <Face look={s.look} className="w-full rounded-xl border-2 border-ink" />}
                <span className="flex items-center gap-1.5 text-[19px] font-bold">
                  <span aria-hidden="true">{CHOICE_STYLE[i].shape}</span> {o}
                </span>
              </button>
            );
          })}
          {failed && <p className="col-span-2 text-center font-semibold text-bad">That didn’t send. Tap again.</p>}
        </div>
      )}
    </div>
  );
}

/** On a phone: right or not, and what this step teaches. */
export function CaseAnswer({
  kase,
  index,
  right,
  answered,
  points,
  rank,
  options,
  a,
}: {
  kase: DetectiveCase;
  index: number;
  right: boolean;
  answered: boolean;
  points: number;
  rank: number | null;
  options: string[];
  a: number | null;
}) {
  const step = kase.steps[index];
  if (!step) return null;
  return (
    <div className="my-auto flex flex-col items-center py-8 text-center">
      {right ? (
        <>
          <p className="mm-pop text-[52px]" aria-hidden="true">
            🔍
          </p>
          <p className="text-[28px] font-bold text-ok">{step.kind === "final" ? "Case solved!" : step.kind === "deduce" ? "Good thinking!" : "Right!"}</p>
          <p className="font-serif text-[26px] font-bold tabular-nums">+{points}</p>
        </>
      ) : (
        <>
          <p className="text-[28px] font-bold text-bad">{answered ? "Not this time" : "Too late"}</p>
          {a !== null && (
            <p className="mt-1 text-mute">
              The answer: <b className="text-ink">{options[a]}</b>
            </p>
          )}
        </>
      )}
      {step.kind === "clue" && <WordCard step={step} className="mt-5 w-full max-w-[360px] text-left" />}
      {step.kind === "deduce" && <p className="mt-4 max-w-[34ch] text-[17px] leading-snug">{step.why}</p>}
      {step.kind === "final" && (
        <p className="mt-4 max-w-[36ch] text-[16px] italic leading-snug">
          {kase.suspects[step.culprit].name}: “{step.confession}”
        </p>
      )}
      {rank !== null && <p className="mt-5 rounded-2xl border-2 border-ink bg-hl px-4 py-2 text-[19px] font-bold">You are number {rank}</p>}
    </div>
  );
}
