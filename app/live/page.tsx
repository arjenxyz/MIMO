"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { PackMeta } from "@/lib/content/types";
import * as remote from "@/lib/store/remote";
import { createRoom } from "@/lib/live/client";
import { LIVE_LIMITS, buildLiveQuestions, recentLiveWords, rememberLiveWords, type LiveLevel } from "@/lib/live/questions";
import { LEVELS, oxford, type LevelId } from "../drill/source";
import { Marker } from "../ui/Scribble";
import { Icon } from "../ui/Icon";
import { LEVEL_TINT } from "../ui/setup/SetupBits";
import { CardsSpot } from "../ui/art/Art";

const COUNT_QUICK = [5, 10, 20, 30];
const SECOND_QUICK = [10, 20, 30, 45];
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(n)));

type Part = { meta: PackMeta; level: LevelId; part: number };

/** "A1 · Parts 1, 2 + B1 · Part 4", or a short form when that gets long. */
function gameTitle(chosen: Part[]) {
  const levels = LEVELS.filter((l) => chosen.some((c) => c.level === l.id));
  const long = levels
    .map((l) => {
      const nums = chosen.filter((c) => c.level === l.id).map((c) => c.part);
      return `${l.name} · Part${nums.length > 1 ? "s" : ""} ${nums.join(", ")}`;
    })
    .join(" + ");
  return long.length <= 80 ? long : `Mixed · ${chosen.length} parts (${levels.map((l) => l.name).join(", ")})`;
}

/** The board opens a live game: pick one or more packs, how many questions and how much time. */
export default function LiveSetup() {
  const router = useRouter();
  const [catalog, setCatalog] = useState<PackMeta[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [level, setLevel] = useState<LevelId>("a1");
  const [picked, setPicked] = useState<string[]>([]);
  const [count, setCount] = useState(10);
  const [seconds, setSeconds] = useState(20);
  const [hardness, setHardness] = useState<LiveLevel>("hard");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    remote
      .officialPacks()
      .then((l) => setCatalog(l.filter((m) => !m.locked)))
      .catch(() => setFailed(true));
  }, []);

  const all = useMemo<Part[]>(
    () =>
      (catalog ?? [])
        .flatMap((meta) => {
          const ox = oxford(meta.id);
          return ox ? [{ meta, level: ox.level, part: ox.part }] : [];
        })
        .sort((a, b) => LEVELS.findIndex((l) => l.id === a.level) - LEVELS.findIndex((l) => l.id === b.level) || a.part - b.part),
    [catalog],
  );
  const parts = all.filter((p) => p.level === level);
  const chosen = all.filter((p) => picked.includes(p.meta.id));
  const words = chosen.reduce((n, p) => n + (p.meta.words || p.meta.count || 0), 0);
  const maxCount = chosen.length ? Math.max(LIVE_LIMITS.minCount, Math.min(LIVE_LIMITS.maxCount, words)) : LIVE_LIMITS.maxCount;
  const questions = clamp(count, LIVE_LIMITS.minCount, maxCount);
  const levelAll = parts.length > 0 && parts.every((p) => picked.includes(p.meta.id));

  function toggle(id: string) {
    setPicked((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  }
  function toggleLevel() {
    const ids = parts.map((p) => p.meta.id);
    setPicked((l) => (levelAll ? l.filter((x) => !ids.includes(x)) : [...l, ...ids.filter((x) => !l.includes(x))]));
  }

  async function open() {
    if (!chosen.length) return;
    setBusy(true);
    setErr(null);
    try {
      const packs = await Promise.all(chosen.map((p) => remote.downloadPack(p.meta)));
      // Hard options come from the whole Oxford list, so there are more look-alikes to choose from.
      const extra =
        hardness === "hard"
          ? (await Promise.all(all.filter((p) => !picked.includes(p.meta.id)).map((p) => remote.downloadPack(p.meta).catch(() => null)))).filter(
              (p) => p !== null,
            )
          : [];
      const qs = buildLiveQuestions(packs, questions, { level: hardness, extra, recent: recentLiveWords() });
      if (qs.length < 1) throw new Error("empty");
      const r = await createRoom(gameTitle(chosen), qs, seconds);
      rememberLiveWords(qs.map((q) => q.p));
      try {
        sessionStorage.setItem(`mimo.live.host.${r.room}`, r.key);
      } catch {
        // Private mode: the key also goes in the address below.
      }
      router.push(`/live/host?room=${r.room}#${r.key}`);
    } catch {
      setErr("The game couldn’t start. Check the internet and try again.");
      setBusy(false);
    }
  }

  return (
    <div lang="en" className="flex flex-col gap-6">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-3">
        <div className="min-w-0">
          <p className="rise label">For the class board</p>
          <h1 className="rise headword mt-1 text-[36px] leading-[1.05] sm:text-[48px]" style={{ animationDelay: "60ms" }}>
            <Marker>Live game</Marker>
          </h1>
          <p className="rise mt-3 max-w-[440px] text-[16px] leading-relaxed text-mute" style={{ animationDelay: "120ms" }}>
            Open a game on the board. Students join on their phones with a code and a nickname. No account needed.
          </p>
        </div>
        <div className="rise w-[104px] -rotate-3 rounded-2xl border-2 border-ink bg-hl/50 p-3 sm:w-[150px]" style={{ animationDelay: "90ms" }}>
          <CardsSpot className="w-full" />
        </div>
      </header>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
          <h2 className="-rotate-1 font-hand text-[23px] font-semibold leading-none text-co">1. choose the words</h2>
          <p className="font-hand text-[18px] leading-none text-mute">pick as many parts as you like, from any level</p>
        </div>
        <div role="tablist" aria-label="Level" className="grid grid-cols-4 gap-2">
          {LEVELS.map((l, i) => {
            const n = all.filter((p) => p.level === l.id && picked.includes(p.meta.id)).length;
            return (
              <button
                key={l.id}
                type="button"
                role="tab"
                aria-selected={level === l.id}
                onClick={() => setLevel(l.id)}
                className={`tap press relative min-h-[52px] rounded-2xl border-2 text-[17px] font-bold transition-transform ${
                  level === l.id
                    ? `border-ink ${LEVEL_TINT[l.id]} ${i % 2 ? "rotate-1" : "-rotate-1"}`
                    : "border-line bg-paper text-mute hover:border-ink/40"
                }`}
              >
                {l.name}
                {n > 0 && (
                  <span
                    className="absolute -right-2 -top-2 grid h-6 min-w-6 place-items-center rounded-full border-2 border-ink bg-co px-1 text-[12px] font-bold text-white"
                    aria-label={`${n} chosen`}
                  >
                    {n}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {failed ? (
          <p className="text-bad">The packs didn’t load. Check the internet.</p>
        ) : catalog === null ? (
          <p className="font-hand text-[19px] text-mute">loading the packs…</p>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5" role="group" aria-label="Parts">
              {parts.map(({ meta, part }) => {
                const on = picked.includes(meta.id);
                return (
                  <button
                    key={meta.id}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => toggle(meta.id)}
                    className={`tap press relative flex min-h-[64px] flex-col items-center justify-center rounded-2xl border-2 ${
                      on ? "border-ink bg-hl shadow-[3px_4px_0_0_rgb(var(--ink)/0.9)]" : "border-line bg-paper hover:border-ink/40"
                    }`}
                  >
                    {on && (
                      <span className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-ink text-paper" aria-hidden>
                        <Icon name="check" size={13} />
                      </span>
                    )}
                    <span className="text-[16px] font-bold">Part {part}</span>
                    <span className="text-[12px] text-mute">{meta.words || meta.count} words</span>
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleLevel}
                className="tap press rounded-full border-2 border-ink px-4 py-1.5 text-[15px] font-semibold"
              >
                {levelAll ? `Clear ${level.toUpperCase()}` : `All of ${level.toUpperCase()}`}
              </button>
              {picked.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPicked([])}
                  className="tap press rounded-full border-2 border-line px-4 py-1.5 text-[15px] font-semibold text-mute hover:border-ink/40"
                >
                  Clear all
                </button>
              )}
            </div>
            {chosen.length > 0 && (
              <div className="rounded-2xl border-2 border-dashed border-ink/50 bg-paper p-3">
                <p className="text-[15px] font-semibold">
                  {chosen.length} part{chosen.length > 1 ? "s" : ""} · {words} words
                </p>
                <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Chosen parts">
                  {chosen.map((c) => (
                    <li key={c.meta.id}>
                      <button
                        type="button"
                        onClick={() => toggle(c.meta.id)}
                        aria-label={`Remove ${c.level.toUpperCase()} part ${c.part}`}
                        className={`tap press flex items-center gap-1 rounded-full border-2 border-ink px-2.5 py-0.5 text-[14px] font-semibold ${LEVEL_TINT[c.level]}`}
                      >
                        {c.level.toUpperCase()} · {c.part}
                        <Icon name="close" size={13} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </section>

      <section className="grid gap-5 sm:grid-cols-2">
        <Stepper
          title="2. how many questions"
          value={questions}
          min={LIVE_LIMITS.minCount}
          max={maxCount}
          step={1}
          quick={COUNT_QUICK}
          onChange={setCount}
          note={chosen.length && maxCount < LIVE_LIMITS.maxCount ? `at most ${maxCount} with these words` : `${LIVE_LIMITS.minCount} to ${maxCount}`}
        />
        <Stepper
          title="3. time for each"
          value={seconds}
          min={LIVE_LIMITS.minSeconds}
          max={LIVE_LIMITS.maxSeconds}
          step={5}
          unit="s"
          quick={SECOND_QUICK}
          onChange={setSeconds}
          note={`${LIVE_LIMITS.minSeconds} to ${LIVE_LIMITS.maxSeconds} seconds`}
        />
      </section>

      <section>
        <h2 className="-rotate-1 font-hand text-[23px] font-semibold leading-none text-co">4. how hard</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="How hard">
          {(
            [
              { id: "hard", name: "Hard", note: "Wrong answers look like the word or mean something close. Good for older students." },
              { id: "normal", name: "Normal", note: "Wrong answers are other words from the same parts." },
            ] as const
          ).map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={hardness === o.id}
              onClick={() => setHardness(o.id)}
              className={`tap press flex flex-col items-start gap-1 rounded-2xl border-2 p-4 text-left ${
                hardness === o.id ? "border-ink bg-hl shadow-[3px_4px_0_0_rgb(var(--ink)/0.9)]" : "border-line bg-paper hover:border-ink/40"
              }`}
            >
              <span className="text-[18px] font-bold">{o.name}</span>
              <span className="text-[14px] leading-snug text-mute">{o.note}</span>
            </button>
          ))}
        </div>
        <p className="mt-2 font-hand text-[17px] text-mute">no word comes twice in a game, and words from your last games on this screen come last</p>
      </section>

      {err && (
        <p className="text-bad" role="alert">
          {err}
        </p>
      )}
      <button
        type="button"
        className="btn btn-primary cta-sheen press min-h-[56px] w-full gap-2 text-[18px]"
        disabled={!chosen.length || busy}
        onClick={() => void open()}
      >
        {busy
          ? hardness === "hard"
            ? "Getting the words…"
            : "Opening…"
          : chosen.length
            ? `Open the game · ${questions} questions`
            : "Choose a part first"}
        {!busy && chosen.length > 0 && <Icon name="arrow" size={20} />}
      </button>
      <p className="text-center text-[14px] text-mute">
        Are you a student?{" "}
        <Link href="/play" className="font-semibold text-co underline-offset-4 hover:underline">
          Join a game here
        </Link>
      </p>
    </div>
  );
}

/** A big − number + control the teacher can also type into, with a few quick picks. */
function Stepper(props: {
  title: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  quick: number[];
  note: string;
  onChange: (n: number) => void;
}) {
  const { title, value, min, max, step, unit, quick, note, onChange } = props;
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const id = `stepper-${title.replace(/\W+/g, "-")}`;
  const set = (n: number) => onChange(clamp(n, min, max));
  const side =
    "tap press grid h-14 w-14 shrink-0 place-items-center rounded-2xl border-2 border-ink bg-paper text-[28px] font-bold leading-none disabled:opacity-30";

  return (
    <div>
      <h2 className="-rotate-1 font-hand text-[23px] font-semibold leading-none text-co">
        <label htmlFor={id}>{title}</label>
      </h2>
      <div className="mt-3 flex items-center gap-2">
        <button type="button" className={side} onClick={() => set(value - step)} disabled={value <= min} aria-label={`Less (${title})`}>
          −
        </button>
        <div className="flex min-w-0 flex-1 items-baseline justify-center rounded-2xl border-2 border-ink bg-hl/40 px-2 py-1">
          <input
            id={id}
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            step={step}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              const n = Number(e.target.value);
              if (e.target.value !== "" && Number.isFinite(n) && n >= min && n <= max) onChange(Math.round(n));
            }}
            onBlur={() => {
              const n = Number(text);
              const v = Number.isFinite(n) && text !== "" ? clamp(n, min, max) : value;
              onChange(v);
              setText(String(v));
            }}
            className="w-[3ch] min-w-0 bg-transparent text-center text-[40px] font-bold tabular-nums leading-tight outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          {unit && <span className="text-[22px] font-bold text-mute">{unit}</span>}
        </div>
        <button type="button" className={side} onClick={() => set(value + step)} disabled={value >= max} aria-label={`More (${title})`}>
          +
        </button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {quick
          .filter((n) => n >= min && n <= max)
          .map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => set(n)}
              aria-pressed={value === n}
              className={`tap press rounded-full border-2 px-3 py-1 text-[15px] font-bold tabular-nums ${
                value === n ? "border-ink bg-co text-white" : "border-line bg-paper hover:border-ink/40"
              }`}
            >
              {n}
              {unit}
            </button>
          ))}
        <span className="ml-1 font-hand text-[17px] text-mute">{note}</span>
      </div>
    </div>
  );
}
