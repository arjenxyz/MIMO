"use client";

import { useEffect, useRef, useState } from "react";
import { type Mystery, TEAMS, knownFacts, mysteryStory, proofOf, teamOf } from "@/lib/live/mystery";
import { CHOICE_STYLE, secondsLeft, type LiveView } from "@/lib/live/client";
import { playSfx, preloadSfx } from "@/lib/live/sound";
import { anyModalOpen } from "../../ui/Modal";
import { Icon } from "../../ui/Icon";
import { DESK, Face } from "../case/parts";
import { ClueNote, House, People, TeamChip, Things } from "./parts";

export type MysteryStage = "intro" | { scene: number } | null;
type Results = Record<number, { right: number; all: number }>;

/** How long teams talk before a "where/who" question, in seconds. The board can go on sooner. */
const TALK = { first: 150, later: 75 } as const;

/**
 * The detective mystery on the big screen. Each team holds some of the clues on its phones, so
 * nobody can solve it alone: teams read their clues to each other, take notes and reason.
 * The board shows the house, the people, the talk time, the questions, and after each answer
 * the clues that prove it.
 */
export function MysteryBoard({
  m,
  view,
  now,
  stage,
  busy,
  onAsk,
  onNext,
}: {
  m: Mystery;
  view: LiveView;
  now: number;
  stage: MysteryStage;
  busy: boolean;
  onAsk: (index: number) => void;
  onNext: () => void;
}) {
  const results = useResults(view);
  const at: { index: number; part: "scene" | "question" | "reveal" } | "intro" =
    stage === "intro" ? "intro" : stage ? { index: stage.scene, part: "scene" } : { index: Math.max(0, view.index), part: view.state === "question" ? "question" : "reveal" };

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
  useEffect(() => preloadSfx(["type", "stamp", "join"]), []);

  // Teams with nobody in them: their clues go on the board, so nothing is lost.
  const members = TEAMS.slice(0, m.teams).map((_, t) => view.players.filter((p) => teamOf(p.id, m.teams) === t));
  const orphans = m.clues.map((c, i) => ({ c, i })).filter(({ c }) => members[c.team].length === 0);

  if (at === "intro") {
    primary.current = () => !busy && onAsk(-1);
    return <Intro m={m} members={members.map((x) => x.length)} busy={busy} onGo={() => onAsk(-1)} />;
  }
  const q = m.questions[at.index];
  if (at.part === "scene") primary.current = () => !busy && onAsk(at.index);
  else if (at.part === "reveal") primary.current = () => !busy && onNext();
  else primary.current = () => {};
  const last = at.index >= m.questions.length - 1;

  return (
    <main className="mt-3 flex min-h-0 flex-1 flex-col">
      <Header m={m} index={at.index} />
      {at.part === "scene" ? (
        <Talk m={m} index={at.index} orphans={orphans} busy={busy} onAsk={() => onAsk(at.index)} />
      ) : (
        <Step m={m} q={q} index={at.index} part={at.part} view={view} now={now} busy={busy} last={last} results={results} onNext={onNext} />
      )}
    </main>
  );
}

function useResults(view: LiveView): Results {
  const key = `mimo.mystery.results.${view.code}`;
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

/* ───────────────────────── the start ───────────────────────── */

function Intro({ m, members, busy, onGo }: { m: Mystery; members: number[]; busy: boolean; onGo: () => void }) {
  const story = mysteryStory(m);
  const [lines, setLines] = useState(0);
  useEffect(() => {
    const t0 = setTimeout(() => playSfx("stamp", 0.8), 300);
    return () => clearTimeout(t0);
  }, []);
  useEffect(() => {
    if (lines >= story.length) return;
    const t = setTimeout(
      () => {
        setLines((n) => n + 1);
        [0, 90, 170, 260].forEach((ms) => setTimeout(() => playSfx("type", 0.4), ms));
      },
      lines ? 2200 : 900,
    );
    return () => clearTimeout(t);
  }, [lines, story.length]);
  return (
    <main className="mt-3 grid min-h-0 flex-1 gap-[2vh] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <section className="flex min-h-0 flex-col gap-[1.6vh]">
        <div
          className="relative rounded-[20px] rounded-tl-none border-2 p-[clamp(14px,1.6vw,24px)] shadow-[5px_6px_0_0_rgba(31,26,20,0.85)]"
          style={{ background: DESK.kraft, borderColor: DESK.paperInk, color: DESK.paperInk }}
        >
          <span className="absolute -top-[28px] left-[-2px] rounded-t-xl border-2 border-b-0 px-4 pt-0.5 font-mono text-[14px] font-bold uppercase tracking-widest" style={{ background: DESK.kraft, borderColor: DESK.paperInk }}>
            Case No. {m.seed} · {m.level}
          </span>
          <div className="flex items-start gap-3">
            <h1 className="min-w-0 flex-1 font-serif text-[clamp(28px,min(3.6vw,6.5vh),58px)] font-bold leading-[1.02]">The {m.treasure.word} is gone!</h1>
            <span className="stamp-in mt-1 -rotate-6 rounded-lg border-[3px] border-[#c1121f] px-2 py-0.5 font-mono text-[clamp(14px,1.3vw,22px)] font-black uppercase tracking-wider text-[#c1121f]">Open</span>
          </div>
          <ol className="mt-2 flex flex-col gap-[0.6vh]">
            {story.slice(0, lines).map((l, i) => (
              <li key={i} className="type-in font-mono text-[clamp(14px,min(1.4vw,2.6vh),22px)] font-semibold leading-snug">
                {l}
              </li>
            ))}
          </ol>
        </div>
        <People m={m} />
        <Things m={m} className="text-[clamp(14px,1.3vw,20px)]" />
      </section>
      <section className="flex min-h-0 flex-col gap-[1.6vh]">
        <House m={m} big />
        <div className="rounded-2xl border-2 border-ink bg-paper p-3">
          <p className="font-hand text-[clamp(18px,1.6vw,24px)] leading-none text-co">the teams</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {TEAMS.slice(0, m.teams).map((t, i) => (
              <li key={t.name} className="flex items-center gap-2 text-[clamp(14px,1.2vw,18px)]">
                <TeamChip team={i} />
                <span className="text-mute">
                  {members[i]} {members[i] === 1 ? "player" : "players"} · {m.clues.filter((c) => c.team === i).length} clues
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[clamp(13px,1.1vw,17px)] leading-snug text-mute">{m.teams > 1 ? "Every team has different clues on its phones. Nobody can solve it alone." : "Everyone has all the clues on their phone. Read them together."}</p>
        </div>
        <button type="button" disabled={busy} onClick={onGo} className="btn btn-primary cta-sheen press mt-auto min-h-[60px] gap-2 text-[21px]">
          Start the investigation <Icon name="arrow" size={22} />
        </button>
      </section>
    </main>
  );
}

/* ───────────────────────── the strip at the top ───────────────────────── */

const KIND_LABEL = { vocab: "a word", reading: "reading", logic: "thinking", final: "the big question" } as const;

function Header({ m, index }: { m: Mystery; index: number }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      <p className="min-w-0 font-mono text-[clamp(13px,1.1vw,17px)] font-bold uppercase tracking-[0.2em] text-mute">
        Case No. {m.seed} · <span className="text-ink">the {m.treasure.word}</span>
      </p>
      <span className="flex-1" />
      <ol className="flex items-center gap-1.5" aria-label="Steps">
        {m.questions.map((q, i) => (
          <li key={i} title={KIND_LABEL[q.kind]}>
            <span
              className={`grid h-8 min-w-8 place-items-center rounded-full border-2 px-1 text-[13px] font-bold ${
                i < index ? "border-ink bg-ok text-white" : i === index ? "border-ink bg-hl ring-4 ring-co/25" : "border-line text-mute"
              }`}
            >
              {q.kind === "final" ? "★" : i + 1}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ───────────────────────── team talk ───────────────────────── */

function Talk({ m, index, orphans, busy, onAsk }: { m: Mystery; index: number; orphans: { c: Mystery["clues"][number]; i: number }[]; busy: boolean; onAsk: () => void }) {
  const q = m.questions[index];
  const known = knownFacts(m, index);
  const total = q.talk ? (index <= 2 ? TALK.first : TALK.later) : 0;
  const [left, setLeft] = useState(total);
  useEffect(() => {
    setLeft(total);
  }, [index, total]);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => {
      setLeft((x) => x - 1);
      if (left <= 6 && left > 1) playSfx("tick", 0.5);
      if (left === 1) playSfx("time-up", 0.7);
    }, 1000);
    return () => clearTimeout(t);
  }, [left]);
  const mm = `${Math.floor(Math.max(0, left) / 60)}:${String(Math.max(0, left) % 60).padStart(2, "0")}`;

  return (
    <div className="mt-[2vh] grid min-h-0 flex-1 gap-[2vw] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="flex min-h-0 flex-col gap-[1.6vh]">
        <p className="-rotate-1 font-hand text-[clamp(24px,2.3vw,36px)] font-semibold leading-none text-co">{q.kind === "final" ? "last talk before the big question" : "team talk"}</p>
        <h2 className="headword text-[clamp(30px,3.4vw,54px)] leading-[1.05]">Share your clues. Find the answer together.</h2>
        <ol className="flex flex-col gap-1.5 text-[clamp(16px,1.5vw,23px)] leading-snug">
          <li>
            <b>1.</b> Each team reads its clues to the other teams, in English.
          </li>
          <li>
            <b>2.</b> Write what you find in the notes on your phone: ✓ yes, ✗ no.
          </li>
          <li>
            <b>3.</b> Next question: <b>{q.p}</b>
          </li>
        </ol>
        {orphans.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <p className="font-hand text-[clamp(16px,1.4vw,22px)] text-mute">clues of a team with no players:</p>
            {orphans.map(({ c, i }) => (
              <ClueNote key={i} clue={c} n={i + 1} />
            ))}
          </div>
        )}
        <div className="mt-auto flex items-center gap-4">
          {total > 0 && (
            <span className={`font-mono text-[clamp(40px,5vw,72px)] font-bold tabular-nums leading-none ${left <= 10 ? "text-bad" : ""}`} role="timer">
              {mm}
            </span>
          )}
          <span className="flex-1" />
          <button type="button" disabled={busy} onClick={onAsk} className="btn btn-primary cta-sheen press min-h-[60px] gap-2 px-7 text-[21px]">
            Ask the question <Icon name="arrow" size={22} />
          </button>
        </div>
      </section>
      <section className="flex min-h-0 flex-col gap-[1.6vh]">
        <House m={m} known={known} big />
        <People m={m} size="sm" />
        <Things m={m} className="text-[clamp(14px,1.2vw,18px)]" />
      </section>
    </div>
  );
}

/* ───────────────────────── a question, then its answer ───────────────────────── */

function Step({
  m,
  q,
  index,
  part,
  view,
  now,
  busy,
  last,
  results,
  onNext,
}: {
  m: Mystery;
  q: Mystery["questions"][number];
  index: number;
  part: "question" | "reveal";
  view: LiveView;
  now: number;
  busy: boolean;
  last: boolean;
  results: Results;
  onNext: () => void;
}) {
  const open = part === "reveal";
  const vq = view.question;
  const counts = open ? view.counts : null;
  const total = counts?.reduce((s, x) => s + x, 0) ?? 0;
  const right = vq?.a != null && counts ? counts[vq.a] ?? 0 : 0;
  const pct = total ? Math.round((right / total) * 100) : 0;
  const known = knownFacts(m, open ? index + 1 : index);
  const proof = open && q.fact ? proofOf(m, q.fact) : [];

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => playSfx("stamp", 0.85), 500);
    return () => clearTimeout(t);
  }, [open]);

  const context =
    q.kind === "vocab" && q.word ? (
      <div className="flex flex-col gap-3">
        <p className="font-hand text-[clamp(20px,1.8vw,28px)] text-co">a word from the house</p>
        <p className="font-serif text-[clamp(56px,7vw,110px)] font-bold leading-none">{q.word.word}</p>
        {open && (
          <p className="text-[clamp(18px,1.7vw,26px)]">
            Türkçe: <b>{q.word.tr}</b>
          </p>
        )}
        <House m={m} known={known} className="mt-2 max-w-[520px]" />
      </div>
    ) : q.kind === "reading" && q.clue !== undefined ? (
      <div className="flex flex-col gap-3">
        <p className="font-hand text-[clamp(20px,1.8vw,28px)] text-co">read carefully</p>
        <ClueNote clue={m.clues[q.clue]} n={q.clue + 1} big />
        <p className="text-[clamp(15px,1.3vw,20px)] text-mute">Only one sentence says the same thing in other words.</p>
        <People m={m} size="sm" className="mt-2" />
      </div>
    ) : (
      <div className="flex flex-col gap-[1.4vh]">
        <House m={m} known={known} big />
        {open && proof.length > 0 && (
          <div className="rise flex flex-col gap-1.5" style={{ animationDelay: "500ms" }}>
            <p className="font-hand text-[clamp(18px,1.6vw,26px)] leading-none text-co">how we know: these clues together</p>
            <div className="grid gap-1.5 xl:grid-cols-2">
              {proof.slice(0, 6).map((i) => (
                <ClueNote key={i} clue={m.clues[i]} n={i + 1} />
              ))}
            </div>
          </div>
        )}
        {!open && <People m={m} size="sm" />}
      </div>
    );

  return (
    <div className="mt-[2vh] grid min-h-0 flex-1 items-start gap-[2.2vw] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <section className="min-h-0">{context}</section>
      <section className="flex min-h-0 flex-col gap-[1.4vh]">
        <div className="flex items-start gap-4">
          <h2 className="headword min-w-0 flex-1 text-[clamp(26px,2.8vw,46px)] leading-[1.1]">{q.p}</h2>
          {part === "question" && <Timer view={view} now={now} />}
        </div>
        {vq && (
          <ul className="flex flex-col gap-[1vh]">
            {vq.o.map((o, i) => {
              const isRight = open && vq.a === i;
              const c = counts?.[i] ?? 0;
              return (
                <li
                  key={i}
                  className={`relative flex min-h-[clamp(48px,6.6vh,72px)] items-center gap-3 overflow-hidden rounded-2xl border-2 border-ink px-4 ${open && !isRight ? "opacity-45" : ""} ${isRight ? "bg-ok/15" : "bg-paper"}`}
                >
                  {open && total > 0 && <span className={`grow-x absolute inset-y-0 left-0 ${isRight ? "bg-ok/25" : "bg-soft"}`} style={{ width: `${(c / total) * 100}%` }} aria-hidden="true" />}
                  <span className={`relative grid h-10 w-10 shrink-0 place-items-center rounded-xl border-2 border-ink text-[20px] ${CHOICE_STYLE[i].bg}`} aria-hidden="true">
                    {CHOICE_STYLE[i].shape}
                  </span>
                  {(q.kind === "logic" || q.kind === "final") && q.o.length === 4 && m.people.some((p) => p.name === o) && (
                    <Face look={m.people.find((p) => p.name === o)!.look} className="relative h-10 w-10 shrink-0 rounded-full border-2 border-ink" />
                  )}
                  <span className={`relative min-w-0 flex-1 font-semibold leading-tight ${o.length > 40 ? "text-[clamp(15px,1.4vw,22px)]" : "text-[clamp(17px,1.75vw,27px)]"}`}>{o}</span>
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
        )}
        {part === "question" && (
          <p className="text-right">
            <span className="font-serif text-[clamp(26px,2.4vw,38px)] font-bold tabular-nums">{view.answered}</span>
            <span className="text-[clamp(15px,1.3vw,20px)] text-mute"> / {view.players.length} answered</span>
          </p>
        )}
        {open && (
          <div className="flex items-end gap-3">
            <div className="relative min-w-0 flex-1">
              {q.kind === "final" && q.fact?.type === "thief" ? (
                <div className="rounded-2xl border-2 border-ink bg-paper px-4 py-3 shadow-[3px_4px_0_0_rgb(var(--ink)/0.9)]">
                  <p className="font-hand text-[18px] leading-none text-co">case solved</p>
                  <p className="mt-1 text-[clamp(17px,1.6vw,24px)] font-semibold leading-snug">
                    {m.people[m.thief].name} was in the {m.rooms[m.crimeRoom].word}, with the {m.things[m.solution.thing[m.thief]].word}.
                  </p>
                </div>
              ) : last ? (
                <Report m={m} results={{ ...results, [index]: { right, all: total } }} />
              ) : (
                <p className="font-hand text-[clamp(20px,1.8vw,28px)] text-mute">{pct >= 50 ? "good work, detectives!" : "a tricky one: read the clues again"}</p>
              )}
              {total > 0 && (
                <span
                  className={`stamp-in absolute -top-5 right-3 -rotate-6 rounded-lg border-[3px] bg-paper px-2.5 py-0.5 font-mono text-[clamp(14px,1.3vw,21px)] font-black uppercase tracking-wider ${
                    pct >= 50 ? "border-[#15803d] text-[#15803d]" : "border-[#b45309] text-[#b45309]"
                  }`}
                  style={{ animationDelay: "400ms" }}
                >
                  {pct}% right
                </span>
              )}
            </div>
            <button type="button" disabled={busy} onClick={onNext} className="btn btn-primary press min-h-[60px] shrink-0 gap-2 px-6 text-[20px]">
              {last ? "Top detectives" : "Next"} <Icon name="arrow" size={22} />
            </button>
          </div>
        )}
        {open && <TopDetectives view={view} />}
      </section>
    </div>
  );
}

/** At the end: how the room did on each skill. */
function Report({ m, results }: { m: Mystery; results: Results }) {
  const groups: { key: "vocab" | "reading" | "logic" | "final"; name: string }[] = [
    { key: "vocab", name: "Words" },
    { key: "reading", name: "Reading" },
    { key: "logic", name: "Logic" },
    { key: "final", name: "Solving" },
  ];
  return (
    <div className="rounded-2xl border-2 border-ink bg-paper px-4 py-3 shadow-[3px_4px_0_0_rgb(var(--ink)/0.9)]">
      <p className="font-hand text-[18px] leading-none text-co">how the room did</p>
      <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5">
        {groups.map((g) => {
          const rs = m.questions.map((q, i) => ({ q, r: results[i] })).filter((x) => x.q.kind === g.key && x.r && x.r.all > 0);
          const p = rs.length ? Math.round((rs.reduce((s, x) => s + x.r.right / x.r.all, 0) / rs.length) * 100) : null;
          return (
            <li key={g.key} className="text-[clamp(13px,1.1vw,16px)]">
              <span className="flex justify-between font-semibold">
                {g.name} <span className="tabular-nums">{p === null ? "–" : `${p}%`}</span>
              </span>
              <span className="mt-0.5 block h-2 overflow-hidden rounded-full bg-soft">
                <span className="grow-x block h-full rounded-full bg-co" style={{ width: `${p ?? 0}%` }} />
              </span>
            </li>
          );
        })}
      </ul>
    </div>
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
