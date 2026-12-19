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
          <p className="rise mt-4 max-w-[400px] text-[18px] leading-relaxed text-mute" style={{ animationDelay: "120ms" }}>
            Talk about the word. Don&apos;t say the red words. Your team guesses.
          </p>
        </div>
        <HeroArt className="rise mx-auto w-full max-w-[330px]" />
      </header>

      {saved && (
        <section className="rise tb-panel flex flex-col gap-3 bg-hl/40 p-4 sm:flex-row sm:items-center sm:p-5" style={{ animationDelay: "160ms" }} aria-label="Your game">
          <span className="min-w-0 flex-1">
            <span className="tb-hand block">you have a game</span>
            <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[16px] font-medium">
              {saved.settings.teams.map((t, i) => (
                <span key={i} className="inline-flex items-center gap-1.5">
                  {i > 0 && <span className="mr-0.5 text-[14px] font-normal text-mute">vs</span>}
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: TEAM_COLORS[t.color] }} aria-hidden="true" />
                  {teamName(saved.settings, i)}
                </span>
              ))}
            </span>
            <span className="mt-0.5 block text-[14px] text-mute">
              Turn {Math.min(saved.turns.length + 1, totalTurns(saved))} of {totalTurns(saved)}
            </span>
          </span>
          <span className="flex gap-2">
            <button type="button" onClick={() => setAsking(true)} className="btn min-h-[44px] border border-line bg-paper px-4 text-[15px] font-medium text-mute hover:text-ink">
              Delete
            </button>
            <Link href="/taboo/play" className="btn btn-primary min-h-[44px] px-5 text-[15px]">
              Continue
            </Link>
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

      <nav aria-label="Taboo" className="flex flex-col gap-2.5">
        <p className="rise tb-hand" style={{ animationDelay: "200ms" }}>
          play with your friends
        </p>
        <div className="stagger grid gap-3 sm:grid-cols-2">
          <Link
            href="/taboo/setup"
            data-tour="tb-new"
            className="press tap tb-panel group flex min-h-[96px] items-center gap-4 p-3 pr-4 transition-colors hover:bg-hl/30"
          >
            <span className="grid h-[72px] w-[84px] shrink-0 -rotate-2 place-items-center rounded-[18px] border border-ink/70 bg-hl transition-transform duration-300 group-hover:rotate-1">
              <FanArt className="h-[58px] w-[72px]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[18px] font-semibold leading-tight">New game</span>
              <span className="mt-0.5 block text-[14px] leading-snug text-mute">Make teams, pick words and time.</span>
              {last && (
                <span className="mt-1.5 flex items-center gap-1.5">
                  <span className="sr-only">Last time: {last.teams.length} teams,</span>
                  {last.teams.map((t, i) => (
                    <span key={i} aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: TEAM_COLORS[t.color] }} />
                  ))}
                  <span className="ml-1 text-[13px] text-mute">
                    {last.seconds} s · {last.rounds} rounds
                  </span>
                </span>
              )}
            </span>
            <span className="text-co transition-transform group-hover:translate-x-0.5">
              <Icon name="arrow" size={20} />
            </span>
          </Link>

          <Link href="/taboo/how" data-tour="tb-how" className="press tap tb-soft group flex min-h-[96px] items-center gap-4 p-3 pr-4 transition-colors hover:border-ink/50">
            <span className="grid h-[72px] w-[84px] shrink-0 rotate-2 place-items-center rounded-[18px] bg-soft transition-transform duration-300 group-hover:-rotate-1">
              <BookArt className="h-[58px] w-[72px]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[18px] font-semibold leading-tight">How to play</span>
              <span className="mt-0.5 block text-[14px] leading-snug text-mute">Three steps, the points and a few tips.</span>
            </span>
            <span className="text-mute transition-transform group-hover:translate-x-0.5">
              <Icon name="arrow" size={20} />
            </span>
          </Link>
        </div>
      </nav>

      <p className="rise flex items-center justify-center gap-2 text-center text-[15px] text-mute" style={{ animationDelay: "320ms" }}>
        <PhoneArt className="h-9 w-9 shrink-0" />
        <span>Best with four or more players. One phone is enough.</span>
      </p>
    </div>
  );
}
