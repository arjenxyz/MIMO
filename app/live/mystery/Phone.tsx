"use client";

import { useEffect, useState } from "react";
import { type Mystery, knownFacts, proofOf, teamOf } from "@/lib/live/mystery";
import { CHOICE_STYLE } from "@/lib/live/client";
import { Face } from "../case/parts";
import { ClueNote, House, People, TeamChip, Things } from "./parts";

type Mark = "" | "yes" | "no";
type Notes = { room: Mark[][]; thing: Mark[][] };
const empty = (): Notes => ({ room: [0, 1, 2, 3].map(() => ["", "", "", ""]), thing: [0, 1, 2, 3].map(() => ["", "", "", ""]) });

/** Notes for this case on this phone: a ✓/✗ grid, kept if the page reloads. */
function useNotes(code: string) {
  const key = `mimo.mystery.notes.${code}`;
  const [notes, setNotes] = useState<Notes>(empty);
  useEffect(() => {
    try {
      const v = localStorage.getItem(key);
      if (v) setNotes(JSON.parse(v));
    } catch {
      // Starts empty.
    }
  }, [key]);
  const set = (n: Notes) => {
    setNotes(n);
    try {
      localStorage.setItem(key, JSON.stringify(n));
    } catch {
      // Kept on screen only.
    }
  };
  return [notes, set] as const;
}

/**
 * The detective mystery on a phone: this player's team, its clues, a notes grid and the house.
 * When a question is open it comes first; the clues and notes stay below it.
 */
export function MysteryPlay({
  m,
  code,
  player,
  state,
  index,
  question,
  left,
  picked,
  failed,
  result,
  onPick,
}: {
  m: Mystery;
  code: string;
  player: string;
  state: "lobby" | "wait" | "question" | "reveal";
  index: number;
  question: { p: string; o: string[]; a: number | null } | null;
  left: number;
  picked: number | null;
  failed: boolean;
  result: { right: boolean; answered: boolean; points: number; rank: number | null } | null;
  onPick: (i: number) => void;
}) {
  const team = teamOf(player, m.teams);
  const mine = m.clues.map((c, i) => ({ c, i })).filter(({ c }) => c.team === team);
  const [tab, setTab] = useState<"clues" | "notes" | "house">("clues");
  const [notes, setNotes] = useNotes(code);
  const q = index >= 0 ? m.questions[index] : null;

  return (
    <div className="flex flex-1 flex-col gap-4 pt-4">
      <div className="flex items-center gap-2">
        <TeamChip team={team} className="text-[15px]" />
        <span className="text-[14px] text-mute">
          {mine.length} clues · {m.teams > 1 ? "share them with the other teams" : "read them all"}
        </span>
      </div>

      {state === "lobby" && (
        <div className="rounded-2xl border-2 border-ink bg-hl/40 p-3">
          <p className="font-hand text-[24px] leading-none text-co">you’re in, detective!</p>
          <p className="mt-1 text-[15px] leading-snug">
            The <b>{m.treasure.word}</b> is gone. Read your team’s clues now. Look at the big screen for the story.
          </p>
        </div>
      )}

      {state === "question" && question && q && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <p className="font-hand text-[21px] text-co">{q.kind === "final" ? "the big question" : q.kind === "reading" ? "read carefully" : q.kind === "vocab" ? "a word" : "think"}</p>
            <span className="grid h-11 w-11 place-items-center rounded-full border-2 border-ink bg-hl font-bold tabular-nums">{left}</span>
          </div>
          {q.kind === "reading" && q.clue !== undefined && <ClueNote clue={m.clues[q.clue]} n={q.clue + 1} />}
          <h1 className="headword break-words text-[27px] leading-tight">{question.p}</h1>
          {picked !== null ? (
            <div className="flex items-center gap-3 rounded-2xl border-2 border-ink bg-paper p-3">
              <span className={`grid h-12 w-12 place-items-center rounded-2xl border-2 border-ink text-[24px] ${CHOICE_STYLE[picked].bg}`} aria-hidden="true">
                {CHOICE_STYLE[picked].shape}
              </span>
              <span>
                <b className="block text-[18px]">Answer sent!</b>
                <span className="text-mute">{question.o[picked]}</span>
              </span>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5">
              {question.o.map((o, i) => {
                const person = m.people.find((p) => p.name === o);
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => onPick(i)}
                    className={`tap press flex min-h-[58px] items-center gap-3 rounded-[20px] border-2 border-ink px-4 text-left shadow-[3px_4px_0_0_rgb(var(--ink)/0.9)] ${CHOICE_STYLE[i].bg}`}
                  >
                    <span className="text-[22px]" aria-hidden="true">
                      {CHOICE_STYLE[i].shape}
                    </span>
                    {person && <Face look={person.look} className="h-9 w-9 shrink-0 rounded-full border-2 border-ink" />}
                    <span lang={q.kind === "vocab" ? "tr" : "en"} className="min-w-0 flex-1 text-[17px] font-bold leading-tight">
                      {o}
                    </span>
                  </button>
                );
              })}
              {failed && <p className="text-center font-semibold text-bad">That didn’t send. Tap again.</p>}
            </div>
          )}
        </section>
      )}

      {state === "reveal" && question && q && result && (
        <section className="rounded-2xl border-2 border-ink bg-paper p-3 text-center">
          {result.right ? (
            <>
              <p className="text-[26px] font-bold text-ok">{q.kind === "final" ? "Case solved!" : "Right!"}</p>
              <p className="font-serif text-[22px] font-bold tabular-nums">+{result.points}</p>
            </>
          ) : (
            <>
              <p className="text-[24px] font-bold text-bad">{result.answered ? "Not this time" : "Too late"}</p>
              {question.a !== null && (
                <p className="text-mute">
                  The answer: <b className="text-ink">{question.o[question.a]}</b>
                </p>
              )}
            </>
          )}
          {q.fact && (
            <div className="mt-3 flex flex-col gap-1.5 text-left">
              <p className="font-hand text-[18px] leading-none text-co">how we know</p>
              {proofOf(m, q.fact).map((i) => (
                <ClueNote key={i} clue={m.clues[i]} n={i + 1} />
              ))}
            </div>
          )}
          {q.kind === "vocab" && q.word && (
            <p className="mt-2 text-[17px]">
              <b>{q.word.word}</b> = <span lang="tr">{q.word.tr}</span>
            </p>
          )}
          {result.rank !== null && <p className="mt-3 inline-block rounded-2xl border-2 border-ink bg-hl px-4 py-1.5 text-[18px] font-bold">You are number {result.rank}</p>}
        </section>
      )}

      <div role="tablist" aria-label="Your case file" className="grid grid-cols-3 gap-1 rounded-2xl bg-soft p-1">
        {(["clues", "notes", "house"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`tap min-h-[42px] rounded-xl text-[15px] font-bold capitalize ${tab === t ? "bg-paper shadow-sm" : "text-mute"}`}
          >
            {t === "clues" ? `Clues (${mine.length})` : t}
          </button>
        ))}
      </div>

      {tab === "clues" && (
        <div className="flex flex-col gap-2 pb-4">
          {mine.map(({ c, i }) => (
            <ClueNote key={i} clue={c} n={i + 1} />
          ))}
          <p className="text-[13.5px] leading-snug text-mute">
            {m.teams > 1
              ? `The other ${m.teams - 1} ${m.teams === 2 ? "team has" : "teams have"} different clues. Ask them, and read yours to them.`
              : "All the clues are here."}
          </p>
        </div>
      )}
      {tab === "notes" && <NotesGrid m={m} notes={notes} onChange={setNotes} known={knownFacts(m, state === "reveal" ? index + 1 : Math.max(0, index))} />}
      {tab === "house" && (
        <div className="flex flex-col gap-3 pb-4">
          <House m={m} known={knownFacts(m, state === "reveal" ? index + 1 : Math.max(0, index))} />
          <People m={m} size="sm" />
          <Things m={m} className="text-[14px]" />
        </div>
      )}
    </div>
  );
}

/** Two grids: who was in which room, and who had which thing. Tap a box: ✓, then ✗, then empty. */
function NotesGrid({ m, notes, onChange, known }: { m: Mystery; notes: Notes; onChange: (n: Notes) => void; known: ReturnType<typeof knownFacts> }) {
  const cycle = (v: Mark): Mark => (v === "" ? "yes" : v === "yes" ? "no" : "");
  const grid = (which: "room" | "thing", cols: string[]) => (
    <table className="w-full table-fixed border-collapse text-[13px]">
      <thead>
        <tr>
          <th className="w-[72px]" />
          {cols.map((c) => (
            <th key={c} className="px-0.5 pb-1 text-center font-semibold leading-tight">
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {m.people.map((p, r) => (
          <tr key={p.name}>
            <th className="truncate py-0.5 pr-1 text-left font-bold">{p.name}</th>
            {cols.map((c, k) => {
              const sure = which === "room" ? known.room.get(r) : [...known.owner.entries()].find(([, o]) => o === r)?.[0];
              const v = sure !== undefined ? (sure === k ? "yes" : "no") : notes[which][r][k];
              return (
                <td key={c} className="p-0.5">
                  <button
                    type="button"
                    disabled={sure !== undefined}
                    onClick={() => {
                      const next: Notes = { room: notes.room.map((x) => [...x]), thing: notes.thing.map((x) => [...x]) };
                      next[which][r][k] = cycle(next[which][r][k]);
                      onChange(next);
                    }}
                    aria-label={`${p.name} and ${c}: ${v === "yes" ? "yes" : v === "no" ? "no" : "not sure"}`}
                    className={`tap grid h-10 w-full place-items-center rounded-lg border-2 text-[18px] font-black ${
                      v === "yes" ? "border-ok bg-ok/20 text-ok" : v === "no" ? "border-line bg-soft text-bad" : "border-line bg-paper"
                    } ${sure !== undefined ? "opacity-80" : ""}`}
                  >
                    {v === "yes" ? "✓" : v === "no" ? "✗" : ""}
                  </button>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
  return (
    <div className="flex flex-col gap-4 pb-4">
      <div>
        <p className="mb-1 font-hand text-[19px] leading-none text-co">who was where?</p>
        {grid("room", m.rooms.map((r) => r.word))}
      </div>
      <div>
        <p className="mb-1 font-hand text-[19px] leading-none text-co">who had what?</p>
        {grid("thing", m.things.map((t) => t.word))}
      </div>
      <p className="text-[13px] text-mute">Tap a box: ✓ yes, ✗ no. Answers the room has found are filled in for you.</p>
    </div>
  );
}
