"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { totalTurns, type TabooSettings } from "@/lib/engine/taboo";
import { readSettings, TEAM_COLORS, teamName } from "@/lib/taboo/shared";
import { Icon } from "../ui/Icon";
import { ConfirmModal } from "../ui/Modal";
import { Marker } from "../ui/Scribble";
import { BookArt, FanArt, HeroArt, PhoneArt } from "./Art";
import { useSavedGame } from "./parts";

/** The Taboo home: a picture, a game to pick up, and the way to a new game or the rules. */
export default function TabooHome() {
  const { saved, discard } = useSavedGame();
  const [last, setLast] = useState<TabooSettings | null>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    setLast(readSettings());
  }, []);

  return (
    <div lang="en" className="flex flex-col gap-8 pb-10">
      <header className="grid items-center gap-4 sm:grid-cols-[1fr_minmax(0,330px)] sm:gap-6">
        <div>
          <p className="rise label" style={{ animationDelay: "0ms" }}>A word game for teams</p>
          <h1 className="rise headword mt-1 text-[52px] leading-none" style={{ animationDelay: "60ms" }}>
            <Marker delay={450}>Taboo</Marker>
          </h1>
          <p className="rise mt-4 max-w-[400px] text-[18px] leading-relaxed" style={{ animationDelay: "120ms" }}>
            Talk about the word. Don&apos;t say the red words. Your team guesses.
          </p>
        </div>
        <HeroArt className="rise mx-auto w-full max-w-[330px]" />
      </header>

      {saved && (
        <section className="rise card flex flex-col gap-3 border-co/40 p-4 sm:flex-row sm:items-center" style={{ animationDelay: "160ms" }} aria-label="Your game">
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">You have a game</span>
            <span className="block truncate text-[14px] text-mute">
              {saved.settings.teams.map((_, i) => teamName(saved.settings, i)).join(" vs ")} · turn {Math.min(saved.turns.length + 1, totalTurns(saved))} of {totalTurns(saved)}
            </span>
          </span>
          <span className="flex gap-2">
            <button type="button" onClick={() => setAsking(true)} className="btn btn-ghost min-h-[44px] px-4 text-[15px]">Delete</button>
            <Link href="/taboo/play" className="btn btn-primary min-h-[44px] px-4 text-[15px]">Continue</Link>
          </span>
        </section>
      )}
      {asking && (
        <ConfirmModal
          title="Delete this game?"
          text="The teams and scores of this game go away. You can’t get them back."
          icon={<Icon name="trash" size={24} />}
          confirm="Delete game"
          cancel="Keep it"
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            discard();
          }}
        />
      )}

      <nav aria-label="Taboo" className="stagger grid gap-3 sm:grid-cols-2">
        <Link href="/taboo/setup" data-tour="tb-new" className="press tap group relative flex min-h-[148px] items-center gap-3 overflow-hidden rounded-2xl bg-co p-5 text-white dark:text-paper">
          <span className="min-w-0 flex-1">
            <span className="block text-[22px] font-bold leading-tight">New game</span>
            <span className="mt-1 block text-[15px] font-medium leading-snug opacity-90">Make teams, pick words and time.</span>
            {last && (
              <span className="mt-3 flex items-center gap-1.5">
                <span className="sr-only">Last time: {last.teams.length} teams,</span>
                {last.teams.map((t, i) => (
                  <span key={i} aria-hidden="true" className="h-3 w-3 rounded-full ring-2 ring-white/80 dark:ring-paper/60" style={{ background: TEAM_COLORS[t.color] }} />
                ))}
                <span className="ml-1 text-[13px] font-semibold opacity-90">
                  {last.seconds} s · {last.rounds} rounds
                </span>
              </span>
            )}
          </span>
          <span className="grid h-[92px] w-[110px] shrink-0 place-items-center rounded-2xl bg-paper transition-transform duration-300 group-hover:-rotate-3">
            <FanArt className="h-[80px] w-[100px]" />
          </span>
        </Link>

        <Link href="/taboo/how" data-tour="tb-how" className="press tap card group flex min-h-[148px] items-center gap-3 p-5 hover:border-co">
          <span className="min-w-0 flex-1">
            <span className="block text-[22px] font-bold leading-tight">How to play</span>
            <span className="mt-1 block text-[15px] leading-snug text-mute">Three steps, the points and a few tips.</span>
            <span className="mt-3 inline-flex items-center gap-1 text-[14px] font-semibold text-co">
              Read the rules <Icon name="arrow" size={16} />
            </span>
          </span>
          <span className="grid h-[92px] w-[110px] shrink-0 place-items-center rounded-2xl bg-soft transition-transform duration-300 group-hover:rotate-3">
            <BookArt className="h-[80px] w-[100px]" />
          </span>
        </Link>
      </nav>

      <p className="rise flex items-center justify-center gap-2 text-center text-[15px] text-mute" style={{ animationDelay: "320ms" }}>
        <PhoneArt className="h-9 w-9 shrink-0" />
        <span>Best with four or more players. One phone is enough.</span>
      </p>
    </div>
  );
}
