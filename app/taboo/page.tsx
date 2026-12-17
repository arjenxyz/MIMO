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
    <div lang="en" className="flex flex-col gap-6 pb-10">
      <header className="rise">
        <h1 className="headword text-[34px]">Taboo</h1>
        <p className="mt-1 max-w-[560px] text-[16px] leading-relaxed text-mute">
          A word game for the class, on one phone or the board. Teams take turns. One player describes the word on the card
          without saying it or any word under it, and their team guesses.
        </p>
      </header>

      {saved && (
        <section className="rise card flex flex-col gap-3 p-4 sm:flex-row sm:items-center" style={{ animationDelay: "60ms" }}>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">A game is still open on this device</span>
            <span className="block text-[14px] text-mute">
              {saved.settings.teams.map((_, i) => teamName(saved.settings, i)).join(" vs ")} · turn {Math.min(saved.turns.length + 1, totalTurns(saved))} of {totalTurns(saved)}
            </span>
          </span>
          <span className="flex gap-2">
            <button type="button" onClick={discard} className="btn btn-ghost min-h-[44px] px-4 text-[15px]">Discard</button>
            <Link href="/taboo/play" className="btn btn-primary min-h-[44px] px-4 text-[15px]">Continue</Link>
          </span>
        </section>
      )}

      <ol className="rise grid gap-2 sm:grid-cols-3" style={{ animationDelay: "90ms" }} aria-label="How to play">
        {[
          ["Describe", "Explain the word in English. Don't say it, or any word under it."],
          ["Score", "Correct is +1. Saying a taboo word is −1. Pass skips the card."],
          ["Win", "After the last round, the team with the most points wins."],
        ].map(([t, d], i) => (
          <li key={t} className="flex gap-3 rounded-2xl bg-soft px-4 py-3">
            <span className="font-serif text-[22px] font-bold leading-none text-co">{i + 1}</span>
            <span>
              <span className="block font-semibold">{t}</span>
              <span className="block text-[14px] leading-snug text-mute">{d}</span>
            </span>
          </li>
        ))}
      </ol>

      <section className="rise flex flex-col gap-3" style={{ animationDelay: "140ms" }} aria-labelledby="teams-h">
        <div className="flex items-baseline justify-between">
          <h2 id="teams-h" className="text-[20px] font-bold">Teams</h2>
          <span className="text-[14px] text-mute">{s.teams.length} of 6</span>
        </div>
        <ul className="flex flex-col gap-2">
          {s.teams.map((t, i) => (
            <li key={i} className="tb-row flex items-center gap-2">
              <span className="h-10 w-2 shrink-0 rounded-full" style={{ background: TEAM_COLORS[t.color] }} aria-hidden="true" />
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
          <button type="button" onClick={addTeam} className="btn btn-ghost self-start">
            <Icon name="plus" size={18} /> Add a team
          </button>
        )}
      </section>

      <section className="rise flex flex-col gap-3" style={{ animationDelay: "190ms" }} aria-labelledby="cards-h">
        <div className="flex items-baseline justify-between">
          <h2 id="cards-h" className="text-[20px] font-bold">Cards</h2>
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
        <p className="text-[14px] text-mute">
          {s.packIds
            ? `Words from your ${myPacks.length === 1 ? "pack" : `${myPacks.length} packs`} on the Oxford 3000 list.`
            : "Words from the Oxford 3000 at the levels you pick."}
          {!enough && " Pick more levels to have enough cards for a game."}
        </p>
      </section>

      <section className="rise grid gap-4 sm:grid-cols-3" style={{ animationDelay: "240ms" }}>
        <Choice label="Time for each turn" value={s.seconds} options={[[45, "45 s"], [60, "60 s"], [90, "90 s"], [120, "2 min"]]} onChange={(v) => set({ seconds: v })} />
        <Choice label="Rounds" value={s.rounds} options={[[2, "2"], [3, "3"], [4, "4"], [5, "5"]]} onChange={(v) => set({ rounds: v })} />
        <Choice label="Passes in a turn" value={s.passes ?? 0} options={[[1, "1"], [3, "3"], [5, "5"], [0, "Any"]]} onChange={(v) => set({ passes: v === 0 ? null : v })} />
      </section>

      <div className="rise flex flex-col gap-2" style={{ animationDelay: "290ms" }}>
        <button type="button" onClick={start} disabled={!enough} className="sheen btn btn-primary w-full text-[17px]">
          {saved ? "Start a new game" : "Start the game"}
        </button>
        <p className="text-center text-[13px] text-mute">
          {s.teams.length} teams · {s.rounds * s.teams.length} turns · about {Math.round((s.rounds * s.teams.length * (s.seconds + 25)) / 60)} minutes
        </p>
      </div>
    </div>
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
