"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useLearner } from "@/lib/store/LearnerProvider";
import { saveDraft } from "@/lib/store/draft";
import {
  defaultSettings, filterDeck, newGame, TABOO_LEVELS, TEAM_NAMES,
  type TabooLevel, type TabooSettings,
} from "@/lib/engine/taboo";
import { DECK, DRAFT_KEY, DRAFT_NAME, readSettings, saveSettings, TEAM_COLORS, teamName } from "@/lib/taboo/shared";
import { unlockSound } from "@/lib/taboo/sound";
import { Icon } from "../../ui/Icon";
import { FanArt } from "../Art";
import { SubTop, useSavedGame } from "../parts";
import { NO_FILL } from "@/lib/noFill";

/** A game needs enough cards that no team sees the same word twice. */
const MIN_CARDS = 30;

export default function TabooNewGame() {
  const router = useRouter();
  const { deviceId, packs } = useLearner();
  const [s, setS] = useState<TabooSettings>(defaultSettings);
  const { saved } = useSavedGame();

  useEffect(() => {
    setS(readSettings());
  }, []);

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

  return (
    <div lang="en" className="flex flex-col gap-8 pb-10">
      <SubTop label="Get ready" title="New game" art={<FanArt className="h-[64px] w-[84px]" />} />

      {saved && (
        <p className="rise flex items-start gap-2 rounded-xl bg-warnbg px-4 py-3 text-[15px]" style={{ animationDelay: "100ms" }}>
          <span className="mt-0.5 text-warn"><Icon name="info" size={18} /></span>
          <span className="min-w-0 flex-1">
            A new game replaces the game you have now.{" "}
            <Link href="/taboo/play" className="font-semibold text-co underline-offset-2 hover:underline">Continue it</Link>
          </span>
        </p>
      )}

      <section className="rise card flex flex-col divide-y divide-line" style={{ animationDelay: "140ms" }} aria-label="Game settings">
        <div className="flex flex-col gap-3 p-4 sm:p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[18px] font-bold">Teams</h2>
            <span className="text-[14px] text-mute">{s.teams.length} of 6</span>
          </div>
          <ul className="flex flex-col gap-2">
            {s.teams.map((t, i) => (
              <li key={i} className="tb-row flex items-center gap-2">
                <span className="h-10 w-1.5 shrink-0 rounded-full" style={{ background: TEAM_COLORS[t.color] }} aria-hidden="true" />
                <input {...NO_FILL}
                  className="input"
                  value={t.name}
                  onChange={(e) => setTeam(i, e.target.value)}
                  placeholder={`Team ${i + 1}`}
                  aria-label={`Team ${i + 1} name`}
                  maxLength={24}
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

      <div className="rise flex flex-col gap-2" style={{ animationDelay: "200ms" }}>
        <button type="button" onClick={start} disabled={!enough} className="press btn btn-primary w-full min-h-[56px] text-[18px]">
          {saved ? "Start a new game" : "Start"}
        </button>
        <p className="text-center text-[14px] text-mute">
          {s.rounds} {s.rounds === 1 ? "round" : "rounds"} · about {Math.max(1, Math.round((s.rounds * s.teams.length * (s.seconds + 25)) / 60))} minutes
        </p>
        <Link href="/taboo/how" className="tap mx-auto inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-[15px] font-semibold text-co hover:bg-soft">
          New to Taboo? How to play
        </Link>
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
