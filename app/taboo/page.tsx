"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useLearner } from "@/lib/store/LearnerProvider";
import { clearDraft, loadDraft, saveDraft } from "@/lib/store/draft";
import {
  defaultSettings, filterDeck, isTabooGame, newGame, TABOO_LEVELS, TEAM_NAMES, totalTurns,
  type TabooGame, type TabooLevel, type TabooSettings,
} from "@/lib/engine/taboo";
import { DECK, DRAFT_KEY, DRAFT_NAME, readSettings, saveSettings, TEAM_COLORS, teamName } from "@/lib/taboo/shared";
import { unlockSound } from "@/lib/taboo/sound";
import { Icon } from "../ui/Icon";

/** A game needs enough cards that no team sees the same word twice. */
const MIN_CARDS = 30;

export default function TabooSetup() {
  const router = useRouter();
  const { deviceId, packs } = useLearner();
  const [s, setS] = useState<TabooSettings>(defaultSettings);
  const [saved, setSaved] = useState<TabooGame | null>(null);

  useEffect(() => {
    setS(readSettings());
  }, []);

  // An unfinished game on this tab can be picked up again.
  useEffect(() => {
    if (!deviceId) return;
    const d = loadDraft(DRAFT_NAME, DRAFT_KEY, deviceId, (v): v is TabooGame => {
      if (!v || typeof v !== "object") return false;
      const settings = (v as TabooGame).settings;
      return !!settings && isTabooGame(v, filterDeck(DECK, settings).length);
    });
    setSaved(d && d.data.phase !== "over" ? d.data : null);
  }, [deviceId]);

  // The learner's own Oxford packs that have Taboo cards.
  const myPacks = useMemo(() => {
    const inDeck = new Set(DECK.map((c) => c.p));
    return packs.filter((p) => inDeck.has(p.id));
  }, [packs]);

  const cards = useMemo(() => filterDeck(DECK, s), [s]);
  const enough = cards.length >= MIN_CARDS;

  const set = (patch: Partial<TabooSettings>) => setS((v) => ({ ...v, ...patch }));

  function setTeam(i: number, name: string) {
    set({ teams: s.teams.map((t, j) => (j === i ? { ...t, name: name.slice(0, 24) } : t)) });
  }

  function addTeam() {
    if (s.teams.length >= 6) return;
    const used = new Set(s.teams.map((t) => t.color));
    const color = TEAM_COLORS.findIndex((_, i) => !used.has(i));
    set({ teams: [...s.teams, { name: `${TEAM_NAMES[color]} team`, color }] });
  }

  function removeTeam(i: number) {
    if (s.teams.length <= 2) return;
    set({ teams: s.teams.filter((_, j) => j !== i) });
  }

  function toggleLevel(l: TabooLevel) {
    const levels = s.levels.includes(l) ? s.levels.filter((x) => x !== l) : [...s.levels, l].sort();
    set({ levels, packIds: null });
  }

  function start() {
    if (!enough) return;
    unlockSound();
    const settings = { ...s, teams: s.teams.map((t, i) => ({ ...t, name: teamName(s, i) })) };
    saveSettings(settings);
    saveDraft(DRAFT_NAME, DRAFT_KEY, deviceId, newGame(settings, cards.length));
    router.push("/taboo/play");
  }

  function discard() {
    clearDraft(DRAFT_NAME);
    setSaved(null);
  }

  return (
    <div lang="en" className="flex flex-col gap-8 pb-10">
      <header className="grid items-center gap-6 sm:grid-cols-[1fr_260px]">
        <div>
          <p className="rise label" style={{ animationDelay: "0ms" }}>A word game for teams</p>
          <h1 className="rise headword mt-1 text-[44px] leading-none" style={{ animationDelay: "60ms" }}>Taboo</h1>
          <p className="rise mt-3 max-w-[420px] text-[18px] leading-relaxed" style={{ animationDelay: "120ms" }}>
            Talk about the word. Don&apos;t say the red words. Your team guesses.
          </p>
        </div>
        <DemoCard />
      </header>

      {saved && (
        <section className="rise card flex flex-col gap-3 p-4 sm:flex-row sm:items-center" style={{ animationDelay: "160ms" }}>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">You have a game</span>
            <span className="block truncate text-[14px] text-mute">
              {saved.settings.teams.map((_, i) => teamName(saved.settings, i)).join(" vs ")} · turn {Math.min(saved.turns.length + 1, totalTurns(saved))} of {totalTurns(saved)}
            </span>
          </span>
          <span className="flex gap-2">
            <button type="button" onClick={discard} className="btn btn-ghost min-h-[44px] px-4 text-[15px]">Delete</button>
            <Link href="/taboo/play" className="btn btn-primary min-h-[44px] px-4 text-[15px]">Continue</Link>
          </span>
        </section>
      )}

      <section className="flex flex-col gap-3" aria-labelledby="how-h">
        <h2 id="how-h" className="rise text-[20px] font-bold" style={{ animationDelay: "180ms" }}>How to play</h2>
        <ol className="grid gap-2 sm:grid-cols-3">
          {HOW.map((h, i) => (
            <li key={h.text} className="rise flex items-start gap-3 rounded-2xl bg-soft px-4 py-3.5" style={{ animationDelay: `${220 + i * 60}ms` }}>
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-paper text-[14px] font-bold text-co">{i + 1}</span>
              <span className="pt-1 text-[15px] leading-snug">{h.text}</span>
            </li>
          ))}
        </ol>
        <ul className="rise flex flex-wrap gap-2 text-[14px] font-semibold" style={{ animationDelay: "420ms" }} aria-label="Points">
          <li className="rounded-lg bg-okbg px-3 py-1.5 text-ok">Correct +1</li>
          <li className="rounded-lg bg-badbg px-3 py-1.5 text-bad">Taboo −1</li>
          <li className="rounded-lg bg-soft px-3 py-1.5 text-mute">Pass 0</li>
        </ul>
      </section>

      <section className="rise card flex flex-col divide-y divide-line" style={{ animationDelay: "460ms" }} aria-label="Game settings">
        <div className="flex flex-col gap-3 p-4 sm:p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[18px] font-bold">Teams</h2>
            <span className="text-[14px] text-mute">{s.teams.length} of 6</span>
          </div>
          <ul className="flex flex-col gap-2">
            {s.teams.map((t, i) => (
              <li key={i} className="tb-row flex items-center gap-2">
                <span className="h-10 w-1.5 shrink-0 rounded-full" style={{ background: TEAM_COLORS[t.color] }} aria-hidden="true" />
                <input
                  className="input"
                  value={t.name}
                  onChange={(e) => setTeam(i, e.target.value)}
                  placeholder={`Team ${i + 1}`}
                  aria-label={`Team ${i + 1} name`}
                  maxLength={24}
                  autoComplete="off"
                />
                <button
                  type="button"
                  onClick={() => removeTeam(i)}
                  disabled={s.teams.length <= 2}
                  className="tap grid h-12 w-12 shrink-0 place-items-center rounded-xl text-mute hover:bg-soft hover:text-ink disabled:opacity-30"
                  aria-label={`Remove ${teamName(s, i)}`}
                >
                  <Icon name="close" size={18} />
                </button>
              </li>
            ))}
          </ul>
          {s.teams.length < 6 && (
            <button type="button" onClick={addTeam} className="tap inline-flex min-h-[44px] items-center gap-2 self-start rounded-xl px-2 text-[15px] font-semibold text-co hover:bg-soft">
              <Icon name="plus" size={18} /> Add a team
            </button>
          )}
        </div>

        <div className="flex flex-col gap-3 p-4 sm:p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[18px] font-bold">Words</h2>
            <span className={`text-[14px] tabular-nums ${enough ? "text-mute" : "text-bad"}`}>{cards.length} words</span>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Word levels">
            {TABOO_LEVELS.map((l) => {
              const on = !s.packIds && s.levels.includes(l);
              return (
                <button key={l} type="button" aria-pressed={on} onClick={() => toggleLevel(l)} className={`tb-opt ${on ? "tb-opt-on" : ""}`}>
                  {l}
                </button>
              );
            })}
            {myPacks.length > 0 && (
              <button
                type="button"
                aria-pressed={!!s.packIds}
                onClick={() => set({ packIds: s.packIds ? null : myPacks.map((p) => p.id) })}
                className={`tb-opt ${s.packIds ? "tb-opt-on" : ""}`}
              >
                My packs
              </button>
            )}
          </div>
          <p className={`text-[14px] ${enough ? "text-mute" : "text-bad"}`}>
            {!enough ? "Pick one more level." : s.packIds ? "Words from your packs." : "Easy words are A1 and A2."}
          </p>
        </div>

        <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-3">
          <Choice label="Time" value={s.seconds} options={[[45, "45 s"], [60, "60 s"], [90, "90 s"], [120, "2 min"]]} onChange={(v) => set({ seconds: v })} />
          <Choice label="Rounds" value={s.rounds} options={[[2, "2"], [3, "3"], [4, "4"], [5, "5"]]} onChange={(v) => set({ rounds: v })} />
          <Choice label="Passes" value={s.passes ?? 0} options={[[1, "1"], [3, "3"], [5, "5"], [0, "Any"]]} onChange={(v) => set({ passes: v === 0 ? null : v })} />
        </div>
      </section>

      <div className="rise flex flex-col gap-2" style={{ animationDelay: "520ms" }}>
        <button type="button" onClick={start} disabled={!enough} className="press btn btn-primary w-full min-h-[56px] text-[18px]">
          {saved ? "Start a new game" : "Start"}
        </button>
        <p className="text-center text-[14px] text-mute">
          {s.rounds} {s.rounds === 1 ? "round" : "rounds"} · about {Math.max(1, Math.round((s.rounds * s.teams.length * (s.seconds + 25)) / 60))} minutes
        </p>
      </div>
    </div>
  );
}

const HOW = [
  { text: "One player looks at the card." },
  { text: "They talk about the word. They don't say the word or the red words." },
  { text: "The team says the word. That is one point." },
];

/** Example cards from the deck, shown one after another at the top. */
const DEMO = ["dog", "birthday", "football", "apple"]
  .map((w) => DECK.find((c) => c.w === w))
  .filter((c): c is (typeof DECK)[number] => !!c);

function DemoCard() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (DEMO.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setI((n) => (n + 1) % DEMO.length), 3200);
    return () => window.clearInterval(id);
  }, []);
  const card = DEMO[i];
  if (!card) return null;
  return (
    <figure className="rise relative mx-auto w-full max-w-[260px] sm:mx-0" style={{ animationDelay: "160ms" }} aria-label={`Example card: ${card.w}`}>
      <span className="tb-stack absolute inset-0 rounded-2xl border border-line bg-soft" aria-hidden="true" />
      <div key={card.w} className="tb-demo card relative flex flex-col items-center overflow-hidden px-5 pb-5 pt-6 text-center" aria-hidden="true">
        <span className="absolute inset-x-0 top-0 h-1 bg-co" />
        <span className="label">Say this</span>
        <span className="headword mt-1 text-[32px] leading-none">{card.w}</span>
        <span className="my-3 h-px w-full bg-line" />
        <span className="text-[12px] font-semibold text-bad">Don&apos;t say</span>
        <span className="mt-1 flex flex-col text-[16px] leading-snug">
          {card.t.map((t, j) => (
            <span key={t} className="tb-word" style={{ animationDelay: `${120 + j * 60}ms` }}>{t}</span>
          ))}
        </span>
      </div>
      <figcaption className="mt-3 flex justify-center gap-1.5" aria-hidden="true">
        {DEMO.map((c, j) => (
          <span key={c.w} className={`h-1.5 rounded-full transition-all duration-300 ${j === i ? "w-5 bg-co" : "w-1.5 bg-line"}`} />
        ))}
      </figcaption>
    </figure>
  );
}

function Choice<T extends number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2">
      <span className="label">{label}</span>
      <div className="grid grid-cols-4 gap-1 rounded-xl bg-soft p-1">
        {options.map(([v, text]) => (
          <button
            key={v}
            type="button"
            aria-pressed={value === v}
            onClick={() => onChange(v)}
            className={`tap min-h-[40px] rounded-lg text-[15px] font-semibold transition-colors ${value === v ? "bg-paper text-ink shadow-sm" : "text-mute hover:text-ink"}`}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}
