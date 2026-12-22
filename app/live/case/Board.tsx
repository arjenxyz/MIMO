"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  type ClueStep,
  type DetectiveCase,
  caseWords,
  clearedBy,
  clueNumber,
  stepChoices,
} from "@/lib/live/cases";
import { CHOICE_STYLE, secondsLeft, type LiveView } from "@/lib/live/client";
import { playSfx, preloadSfx } from "@/lib/live/sound";
import { anyModalOpen } from "../../ui/Modal";
import { Icon } from "../../ui/Icon";
import { DESK, Evidence, Face, Polaroid, WordCard } from "./parts";

/** What the board shows between the server's steps: the case story, or a step before the class answers it. */
export type CaseStage = "intro" | { scene: number } | null;

type Results = Record<number, { right: number; all: number }>;

/** A clue counts as decoded when at least half of the class understood its word. */
const DECODED = 0.5;
/** The pause before the thief is named, in ms. */
const DRUMROLL = 2600;

/**
 * The detective game on the big screen. The server runs the questions as in any live game;
 * this board adds the story around them: the case file, the suspects, the clues and the corkboard.
 */
export function CaseBoard({
  kase,
  view,
  now,
  stage,
  busy,
  onAsk,
  onNext,
}: {
  kase: DetectiveCase;
  view: LiveView;
  now: number;
  stage: CaseStage;
  busy: boolean;
  /** Open step `index` for the phones. */
  onAsk: (index: number) => void;
  /** Move on from the answer of the step on screen. */
  onNext: () => void;
}) {
  const results = useResults(view);

  // Which step is on the screen, and in which part.
  const at: { index: number; part: "scene" | "question" | "reveal" } | "intro" =
    stage === "intro"
      ? "intro"
      : stage
        ? { index: stage.scene, part: "scene" }
        : { index: Math.max(0, view.index), part: view.state === "question" ? "question" : "reveal" };

  // The remote, Space, Enter or → do the main step.
  const primary = useRef<() => void>(() => {});
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!["Enter", " ", "PageDown", "ArrowRight"].includes(e.key) || anyModalOpen()) return;
      if (e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement) return;
      e.preventDefault();
      if (!e.repeat) primary.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (at === "intro") {
    primary.current = () => !busy && onAsk(-1);
    return <Intro kase={kase} onGo={() => onAsk(-1)} busy={busy} />;
  }

  const step = kase.steps[at.index];
  const last = at.index >= kase.steps.length - 1;
  if (at.part === "scene") primary.current = () => !busy && onAsk(at.index);
  else if (at.part === "reveal") primary.current = () => !busy && onNext();
  else primary.current = () => {};

  return (
    <main className="mt-3 flex min-h-0 flex-1 flex-col">
      <CaseHeader kase={kase} index={at.index} part={at.part} results={results} />
      {step.kind === "clue" ? (
        <ClueStage kase={kase} step={step} index={at.index} part={at.part} view={view} now={now} busy={busy} onAsk={onAsk} onNext={onNext} />
      ) : (
        <WhoStage kase={kase} index={at.index} part={at.part} view={view} now={now} busy={busy} last={last} onAsk={onAsk} onNext={onNext} />
      )}
    </main>
  );
}

/** How the class did on each clue, kept for this tab so a reload keeps the magnifiers. */
function useResults(view: LiveView): Results {
  const key = `mimo.case.results.${view.code}`;
  const [results, setResults] = useState<Results>({});
  useEffect(() => {
    try {
      setResults(JSON.parse(sessionStorage.getItem(key) ?? "{}"));
    } catch {
      // Starts empty.
    }
  }, [key]);
  const counts = view.state === "reveal" || view.state === "board" ? view.counts : null;
  const a = view.question?.a;
  useEffect(() => {
    if (!counts || a == null || view.index < 0) return;
    const all = counts.reduce((s, n) => s + n, 0);
    setResults((r) => {
      const next = { ...r, [view.index]: { right: counts[a] ?? 0, all } };
      try {
        sessionStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Kept on screen only.
      }
      return next;
    });
  }, [counts, a, view.index, key]);
  return results;
}

function share(r?: { right: number; all: number }) {
  return r && r.all > 0 ? r.right / r.all : null;
}

/* ───────────────────────── the story at the start ───────────────────────── */

function Intro({ kase, onGo, busy }: { kase: DetectiveCase; onGo: () => void; busy: boolean }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    preloadSfx(["type", "stamp", "join"]);
    const t = setTimeout(() => playSfx("stamp", 0.8), 350);
    return () => clearTimeout(t);
  }, []);
  const total = kase.story.length + kase.suspects.length;
  useEffect(() => {
    if (shown >= total) return;
    const t = setTimeout(
      () => {
        setShown((n) => n + 1);
        if (shown < kase.story.length) [0, 90, 170, 260, 330].forEach((ms) => setTimeout(() => playSfx("type", 0.45), ms));
        else playSfx("join", 0.55);
      },
      shown === 0 ? 900 : shown < kase.story.length ? 1700 : 900,
    );
    return () => clearTimeout(t);
  }, [shown, total, kase.story.length]);
  const lines = Math.min(shown, kase.story.length);
  const people = Math.max(0, shown - kase.story.length);
  const ready = shown >= total;

  return (
    <main className="mt-3 flex min-h-0 flex-1 flex-col gap-[1.8vh]">
      <section
        className="relative grid gap-5 rounded-[22px] rounded-tl-none border-2 p-[clamp(16px,2vw,28px)] shadow-[5px_6px_0_0_rgba(31,26,20,0.85)] lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)]"
        style={{ background: DESK.kraft, borderColor: DESK.paperInk, color: DESK.paperInk }}
      >
        <span
          className="absolute -top-[30px] left-[-2px] rounded-t-xl border-2 border-b-0 px-5 pt-1 font-mono text-[15px] font-bold uppercase tracking-widest"
          style={{ background: DESK.kraft, borderColor: DESK.paperInk }}
        >
          Case No. {kase.number}
        </span>
        <div className="relative">
          <p className="font-mono text-[clamp(13px,1.1vw,17px)] font-bold uppercase tracking-[0.25em]" style={{ color: "#7a5a2b" }}>
            {kase.place} · {kase.level}
          </p>
          <h1 className="mt-2 font-serif text-[clamp(30px,min(4.2vw,7.5vh),70px)] font-bold leading-[1.02]">{kase.title}</h1>
          <span className="stamp-in mt-3 inline-block -rotate-6 rounded-lg border-[3px] border-[#c1121f] px-3 py-1 font-mono text-[clamp(16px,1.6vw,26px)] font-black uppercase tracking-wider text-[#c1121f]">
            Open case
          </span>
        </div>
        <ol className="flex flex-col gap-[0.7vh] self-center">
          {kase.story.slice(0, lines).map((l, i) => (
            <li key={i} className="type-in font-mono text-[clamp(15px,min(1.55vw,2.9vh),26px)] font-semibold leading-snug">
              {l}
            </li>
          ))}
          {lines < kase.story.length && <li className="h-6 w-3 animate-pulse" style={{ background: DESK.paperInk }} aria-hidden="true" />}
        </ol>
      </section>

      <section className="flex min-h-0 flex-1 flex-col">
        <h2 className="-rotate-1 font-hand text-[clamp(24px,2.4vw,36px)] font-semibold leading-none text-co">the suspects</h2>
        <ul className="mt-[1.5vh] grid flex-1 grid-cols-4 gap-[1.6vw]">
          {kase.suspects.map((s, i) => (
            <li key={s.name} className={`flex min-w-0 flex-col items-center text-center ${i < people ? "drop-in" : "invisible"}`}>
              <Polaroid suspect={s} tilt={[-3, 2, -1.5, 3][i]} className="!w-[clamp(88px,min(10.5vw,18vh),170px)]" />
              <p className="mt-1.5 text-[clamp(12px,1.1vw,18px)] font-bold uppercase tracking-wide text-mute">{s.role}</p>
              <p className="mt-0.5 max-w-[26ch] text-[clamp(13px,min(1.2vw,2.2vh),20px)] italic leading-snug">“{s.says}”</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex items-center justify-end gap-4">
        <p className="font-hand text-[clamp(18px,1.6vw,24px)] text-mute">{ready ? "ready, detectives?" : "read the story together…"}</p>
        <button type="button" disabled={busy} onClick={onGo} className="btn btn-primary cta-sheen press min-h-[60px] gap-2 px-7 text-[21px]">
          Find the first clue <Icon name="arrow" size={22} />
        </button>
      </div>
    </main>
  );
}

/* ───────────────────────── the strip at the top ───────────────────────── */

function CaseHeader({ kase, index, part, results }: { kase: DetectiveCase; index: number; part: string; results: Results }) {
  const cleared = new Set(clearedBy(kase, part === "reveal" ? index + 1 : index));
  const final = kase.steps[kase.steps.length - 1];
  const solved = part === "reveal" && index === kase.steps.length - 1 && final.kind === "final";
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
      <p className="min-w-0 font-mono text-[clamp(13px,1.1vw,17px)] font-bold uppercase tracking-[0.2em] text-mute">
        Case No. {kase.number} · <span className="text-ink">{kase.title}</span>
      </p>
      <span className="flex-1" />
      <ol className="flex items-center gap-1.5" aria-label="Clues">
        {kase.steps.map((s, i) => {
          if (s.kind !== "clue") return null;
          const done = i < index || (i === index && part === "reveal");
          const r = share(results[i]);
          const state = !done ? "todo" : r === null ? "done" : r >= DECODED ? "decoded" : "tricky";
          return (
            <li key={i} title={state === "todo" ? "Clue to find" : state === "tricky" ? "A tricky word" : "Clue decoded"}>
              <span
                className={`grid h-8 w-8 place-items-center rounded-full border-2 ${
                  state === "todo" ? "border-line text-line" : state === "tricky" ? "border-ink bg-hl text-ink" : "border-ink bg-ok text-white"
                } ${i === index ? "ring-4 ring-co/25" : ""}`}
              >
                <Icon name="search" size={15} />
              </span>
            </li>
          );
        })}
      </ol>
      <ol className="flex items-center gap-1" aria-label="Suspects">
        {kase.suspects.map((s, i) => (
          <li key={s.name} className="relative">
            <Polaroid suspect={s} size="sm" dim={cleared.has(i) || (solved && final.kind === "final" && final.culprit !== i)} className="!w-[38px] !p-[2px] shadow-none" />
            {cleared.has(i) && (
              <span className="absolute inset-0 grid place-items-center font-black text-[#15803d]" aria-label={`${s.name} cleared`}>
                ✓
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ───────────────────────── a clue ───────────────────────── */

function ClueStage({
  kase,
  step,
  index,
  part,
  view,
  now,
  busy,
  onAsk,
  onNext,
}: {
  kase: DetectiveCase;
  step: ClueStep;
  index: number;
  part: "scene" | "question" | "reveal";
  view: LiveView;
  now: number;
  busy: boolean;
  onAsk: (i: number) => void;
  onNext: () => void;
}) {
  const { n, of } = clueNumber(kase, index);
  const open = part === "reveal";
  const q = part !== "scene" ? view.question : null;
  const counts = open ? view.counts : null;
  const total = counts?.reduce((s, x) => s + x, 0) ?? 0;
  const right = q?.a != null && counts ? counts[q.a] ?? 0 : 0;
  const pct = total ? Math.round((right / total) * 100) : 0;
  const decoded = total > 0 && right / total >= DECODED;
  const about = kase.suspects[step.about];

  // A sound as the stamp lands.
  useEffect(() => {
    if (!open || !total) return;
    const t = setTimeout(() => playSfx("stamp", 0.8), 650);
    return () => clearTimeout(t);
  }, [open, decoded, total]);

  return (
    <div className="mt-[2.5vh] grid min-h-0 flex-1 items-start gap-[2.5vw] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <section className="flex flex-col gap-[2.2vh]">
        <p className="-rotate-1 font-hand text-[clamp(24px,2.3vw,36px)] font-semibold leading-none text-co">
          clue {n} of {of}
        </p>
        <div key={index} className="drop-in">
          <Evidence step={step} open={open} big />
        </div>
        {open && (
          <div className="rise flex items-center gap-4" style={{ animationDelay: "900ms" }}>
            <span
              className="block w-[clamp(64px,6vw,92px)] shrink-0 -rotate-3 rounded-[4px] border-2 bg-white p-1 pb-0 text-center shadow-[2px_3px_0_0_rgba(31,26,20,0.85)]"
              style={{ borderColor: DESK.paperInk, color: DESK.paperInk }}
            >
              <Face look={about.look} className="block w-full" />
              <span className="block truncate font-hand text-[clamp(14px,1.2vw,18px)] font-semibold leading-tight">{about.name}</span>
            </span>
            <svg viewBox="0 0 60 20" className="h-5 w-14 shrink-0" aria-hidden="true">
              <path d="M2 12 Q30 0 58 10" fill="none" stroke={DESK.string} strokeWidth="3" strokeLinecap="round" />
            </svg>
            <div
              className="min-w-0 flex-1 rotate-1 rounded-md border-2 px-4 py-2.5 shadow-[3px_4px_0_0_rgba(31,26,20,0.85)]"
              style={{ background: DESK.note, borderColor: DESK.paperInk, color: DESK.paperInk }}
            >
              <p className="font-hand text-[clamp(14px,1.2vw,18px)] font-semibold leading-none" style={{ color: "#7a5a2b" }}>
                what it tells us
              </p>
              <p className="mt-1 text-[clamp(17px,1.6vw,25px)] font-semibold leading-snug">{step.tells}</p>
            </div>
          </div>
        )}
      </section>

      <section className="flex min-h-0 flex-col gap-[2vh]">
        {part === "scene" && (
          <div className="rise flex flex-col gap-4 rounded-[26px] border-2 border-ink bg-paper p-[clamp(18px,2.2vw,32px)] shadow-[5px_6px_0_0_rgb(var(--ink)/0.9)]">
            <p className="headword text-[clamp(32px,3.6vw,56px)] leading-[1.05]">Read the clue together.</p>
            <p className="text-[clamp(17px,1.6vw,24px)] leading-snug text-mute">
              Look at the <mark className="rounded-md bg-hl px-1 font-bold text-ink">yellow word</mark>. What does it mean? Talk for a moment, then answer
              on your phone.
            </p>
            <button type="button" disabled={busy} onClick={() => onAsk(index)} className="btn btn-primary cta-sheen press mt-2 min-h-[64px] gap-2 text-[22px]">
              Ask the class <Icon name="arrow" size={22} />
            </button>
          </div>
        )}

        {q && (
          <>
            <div className="flex items-start gap-4">
              <h2 className="headword min-w-0 flex-1 text-[clamp(28px,3vw,48px)] leading-[1.1]">{q.p}</h2>
              {part === "question" && <Timer view={view} now={now} />}
            </div>
            <ul className="flex flex-col gap-[1.2vh]">
              {q.o.map((o, i) => {
                const isRight = open && q.a === i;
                const c = counts?.[i] ?? 0;
                return (
                  <li
                    key={i}
                    className={`relative flex min-h-[clamp(52px,7vh,76px)] items-center gap-3 overflow-hidden rounded-2xl border-2 border-ink px-4 ${
                      open && !isRight ? "opacity-45" : ""
                    } ${isRight ? "bg-ok/15" : "bg-paper"}`}
                  >
                    {open && total > 0 && (
                      <span className={`absolute inset-y-0 left-0 ${isRight ? "bg-ok/25" : "bg-soft"} grow-x`} style={{ width: `${(c / total) * 100}%` }} aria-hidden="true" />
                    )}
                    <span className={`relative grid h-10 w-10 shrink-0 place-items-center rounded-xl border-2 border-ink text-[20px] ${CHOICE_STYLE[i].bg}`} aria-hidden="true">
                      {CHOICE_STYLE[i].shape}
                    </span>
                    <span className="relative min-w-0 flex-1 text-[clamp(17px,1.75vw,27px)] font-semibold leading-tight">{o}</span>
                    {open && <span className="relative font-serif text-[clamp(18px,1.6vw,26px)] font-bold tabular-nums">{c}</span>}
                    {isRight && (
                      <span className="relative text-ok">
                        <Icon name="check" size={26} />
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
            {part === "question" && <Answered view={view} />}
          </>
        )}

        {open && (
          <div className="mt-auto flex items-end gap-4">
            <div className="relative min-w-0 flex-1">
              <WordCard step={step} />
              {total > 0 && (
                <span
                  className={`stamp-in absolute -top-5 right-3 -rotate-6 rounded-lg border-[3px] bg-paper px-2.5 py-0.5 font-mono text-[clamp(14px,1.3vw,21px)] font-black uppercase tracking-wider ${
                    decoded ? "border-[#15803d] text-[#15803d]" : "border-[#b45309] text-[#b45309]"
                  }`}
                  style={{ animationDelay: "500ms" }}
                >
                  {decoded ? `Decoded · ${pct}%` : `Tricky word · ${pct}%`}
                </span>
              )}
            </div>
            <NextButton busy={busy} onNext={onNext} label="Next" />
          </div>
        )}
        {open && <TopDetectives view={view} />}
      </section>
    </div>
  );
}

/* ───────────────────────── "who?" on the corkboard ───────────────────────── */

function WhoStage({
  kase,
  index,
  part,
  view,
  now,
  busy,
  last,
  onAsk,
  onNext,
}: {
  kase: DetectiveCase;
  index: number;
  part: "scene" | "question" | "reveal";
  view: LiveView;
  now: number;
  busy: boolean;
  last: boolean;
  onAsk: (i: number) => void;
  onNext: () => void;
}) {
  const step = kase.steps[index];
  const final = step.kind === "final";
  const choices = stepChoices(kase, index);
  const open = part === "reveal";
  const counts = open ? view.counts : null;
  const answer = step.kind === "deduce" ? step.clears : step.kind === "final" ? step.culprit : -1;
  const before = new Set(clearedBy(kase, index));
  const total = counts?.reduce((s, x) => s + x, 0) ?? 0;
  const right = counts ? counts[choices.indexOf(answer)] ?? 0 : 0;

  // At the end, a pause before the name.
  const [named, setNamed] = useState(!final);
  useEffect(() => {
    if (!open || !final) return;
    setNamed(false);
    playSfx("tick", 0.6);
    const ticks = [700, 1400, 2000].map((ms) => setTimeout(() => playSfx("tick", 0.7), ms));
    const t = setTimeout(() => {
      setNamed(true);
      playSfx("stamp", 0.95);
    }, DRUMROLL);
    return () => {
      ticks.forEach(clearTimeout);
      clearTimeout(t);
    };
  }, [open, final]);
  useEffect(() => {
    if (open && !final) {
      const t = setTimeout(() => playSfx("stamp", 0.85), 500);
      return () => clearTimeout(t);
    }
  }, [open, final]);

  // The clues pinned under each suspect so far.
  const pinned = useMemo(() => {
    const map = new Map<number, ClueStep[]>();
    kase.steps.slice(0, index).forEach((s) => {
      if (s.kind !== "clue") return;
      map.set(s.about, [...(map.get(s.about) ?? []), s]);
    });
    return map;
  }, [kase, index]);

  const title = final ? `Who took ${kase.thing}?` : `Who could NOT take ${kase.thing}?`;
  const words = caseWords(kase);

  return (
    <div className="mt-[1.5vh] flex min-h-0 flex-1 flex-col gap-[1.5vh]">
      <div className="flex items-end gap-4">
        <div className="min-w-0 flex-1">
          <p className="-rotate-1 font-hand text-[clamp(22px,2.2vw,34px)] font-semibold leading-none text-co">
            {final ? "the big question" : "time to think"}
          </p>
          <h2 className="headword mt-1 text-[clamp(32px,3.6vw,58px)] leading-[1.05]">{title}</h2>
        </div>
        {part === "question" && <Timer view={view} now={now} />}
        {part === "question" && <Answered view={view} />}
      </div>

      <div
        className="relative grid min-h-0 flex-1 gap-[1.4vw] rounded-[22px] border-2 p-[clamp(12px,1.5vw,22px)] shadow-[inset_0_0_0_6px_rgba(120,80,40,0.25)]"
        style={{
          gridTemplateColumns: `repeat(${kase.suspects.length}, minmax(0, 1fr))`,
          background: `radial-gradient(rgba(90,55,20,0.25) 1px, transparent 1.4px) 0 0 / 9px 9px, ${DESK.cork}`,
          borderColor: DESK.paperInk,
        }}
      >
        {kase.suspects.map((s, i) => {
          const inPlay = choices.includes(i);
          const opt = choices.indexOf(i);
          const wasCleared = before.has(i);
          const stamp = wasCleared ? "cleared" : open && named && i === answer ? (final ? "guilty" : "cleared") : null;
          const votes = open && opt >= 0 ? counts?.[opt] ?? 0 : null;
          const fade = (final && open && named && i !== answer) || (!final && wasCleared);
          return (
            <div key={s.name} className="flex min-w-0 flex-col items-center">
              <div className={`relative ${open && named && i === answer ? "pick-me" : ""}`}>
                <Polaroid
                  suspect={s}
                  stamp={stamp}
                  dim={fade}
                  tilt={[-3, 2, -1.5, 3][i % 4]}
                  className={final ? "!w-[clamp(110px,12vw,190px)]" : "!w-[clamp(100px,11vw,176px)]"}
                  badge={
                    inPlay && opt >= 0 && part !== "scene" ? (
                      <span
                        className={`absolute -left-3 -top-3 grid h-10 w-10 place-items-center rounded-xl border-2 border-ink text-[19px] shadow-[2px_2px_0_0_rgba(31,26,20,0.85)] ${CHOICE_STYLE[opt].bg}`}
                        aria-hidden="true"
                      >
                        {CHOICE_STYLE[opt].shape}
                      </span>
                    ) : null
                  }
                />
                {votes !== null && (
                  <span className="pop absolute -bottom-3 -right-3 grid h-11 min-w-11 place-items-center rounded-full border-2 border-ink bg-paper px-2 font-serif text-[20px] font-bold tabular-nums">
                    {votes}
                  </span>
                )}
              </div>
              <ul className="mt-2 flex w-full flex-col items-center">
                {(pinned.get(i) ?? []).slice(-2).map((c, k) => (
                  <li key={k} className="flex w-full flex-col items-center">
                    <span className="h-[1.6vh] w-[3px] rounded-full" style={{ background: DESK.string }} aria-hidden="true" />
                    <span
                      className={`relative w-full rounded-[4px] border-2 px-2 py-1.5 text-center text-[clamp(12.5px,1.05vw,16px)] font-semibold leading-snug shadow-[2px_3px_0_0_rgba(31,26,20,0.7)] ${k % 2 ? "rotate-1" : "-rotate-1"}`}
                      style={{ background: c.effect === "clears" ? "#e6f4ea" : DESK.note, borderColor: DESK.paperInk, color: DESK.paperInk }}
                    >
                      <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full border border-black/40" style={{ background: DESK.string }} aria-hidden="true" />
                      {c.tells}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <div className="flex min-h-[64px] items-center gap-4">
        {part === "scene" && (
          <>
            <p className="min-w-0 flex-1 text-[clamp(17px,1.6vw,24px)] leading-snug text-mute">
              {final ? "Look at all the clues on the board. Then choose on your phone." : "Read the notes under each photo. Who has a good answer for where they were?"}
            </p>
            <button type="button" disabled={busy} onClick={() => onAsk(index)} className="btn btn-primary cta-sheen press min-h-[60px] gap-2 px-7 text-[21px]">
              Ask the class <Icon name="arrow" size={22} />
            </button>
          </>
        )}
        {part === "question" && <p className="font-hand text-[clamp(20px,1.8vw,28px)] text-mute">choose on your phone…</p>}
        {open && !final && step.kind === "deduce" && (
          <>
            <p className="rise min-w-0 flex-1 text-[clamp(17px,1.7vw,26px)] font-semibold leading-snug">
              <span className="text-ok">{kase.suspects[step.clears].name} is cleared.</span> {step.why}
              {total > 0 && <span className="ml-2 font-normal text-mute">({Math.round((right / total) * 100)}% got it)</span>}
            </p>
            <NextButton busy={busy} onNext={onNext} label="Next clue" />
          </>
        )}
        {open && final && !named && <p className="font-hand text-[clamp(28px,3vw,44px)] text-co">and the thief is…</p>}
        {open && final && named && step.kind === "final" && (
          <>
            <div className="rise min-w-0 flex-1 rounded-2xl border-2 border-ink bg-paper px-4 py-2.5 shadow-[3px_4px_0_0_rgb(var(--ink)/0.9)]">
              <p className="text-[clamp(16px,1.5vw,23px)] leading-snug">
                <b>{kase.suspects[step.culprit].name}:</b> “{step.confession}”
              </p>
              <p className="mt-1 text-[clamp(13px,1.1vw,16px)] text-mute">
                Words that solved the case: {words.map((w) => w.word).join(", ")}
                {total > 0 && ` · ${Math.round((right / total) * 100)}% named the thief`}
              </p>
            </div>
            <NextButton busy={busy} onNext={onNext} label={last ? "Top detectives" : "Next"} />
          </>
        )}
      </div>
    </div>
  );
}

/* ───────────────────────── small parts ───────────────────────── */

function NextButton({ busy, onNext, label }: { busy: boolean; onNext: () => void; label: string }) {
  return (
    <button type="button" disabled={busy} onClick={onNext} className="btn btn-primary press min-h-[60px] shrink-0 gap-2 px-6 text-[20px]">
      {label} <Icon name="arrow" size={22} />
    </button>
  );
}

function Timer({ view, now }: { view: LiveView; now: number }) {
  const left = secondsLeft(view, now);
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative grid h-[72px] w-[72px] shrink-0 place-items-center" role="timer" aria-label={`${Math.ceil(left)} seconds left`}>
      <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="32" cy="32" r={r} fill="rgb(var(--paper))" stroke="rgb(var(--line))" strokeWidth="6" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke={left <= 5 ? "rgb(var(--bad))" : "rgb(var(--co))"}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - left / view.seconds)}
          style={{ transition: "stroke-dashoffset 250ms linear" }}
        />
      </svg>
      <span className="relative font-serif text-[26px] font-bold tabular-nums">{Math.ceil(left)}</span>
    </span>
  );
}

function Answered({ view }: { view: LiveView }) {
  return (
    <p className="shrink-0 text-right">
      <span className="font-serif text-[clamp(26px,2.4vw,38px)] font-bold tabular-nums">{view.answered}</span>
      <span className="text-[clamp(15px,1.3vw,20px)] text-mute"> / {view.players.length} answered</span>
    </p>
  );
}

function TopDetectives({ view }: { view: LiveView }) {
  const top = view.players.slice(0, 3);
  if (!top.length) return null;
  return (
    <ol className="flex flex-wrap items-center gap-2 text-[clamp(14px,1.2vw,18px)]" aria-label="Top detectives">
      <li className="font-hand text-[clamp(18px,1.5vw,22px)] text-mute">top detectives</li>
      {top.map((p, i) => (
        <li key={p.id} className={`flex items-center gap-1.5 rounded-full border-2 border-ink px-3 py-0.5 font-bold ${i === 0 ? "bg-hl" : "bg-paper"}`}>
          <span className="text-mute">{i + 1}.</span> {p.nick} <span className="font-serif tabular-nums text-mute">{p.score}</span>
        </li>
      ))}
    </ol>
  );
}
