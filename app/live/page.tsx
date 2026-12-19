"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LIVE_CURRENT } from "@/lib/live/client";
import { Icon } from "../ui/Icon";
import { Marker } from "../ui/Scribble";
import { BookArt } from "../taboo/Art";
import { BoardArt, JoinArt, LiveHeroArt } from "./Art";

/** The live game home: a picture, a game to go back to, and the way to a new game, the rules or joining. */
export default function LiveHome() {
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    try {
      setCurrent(sessionStorage.getItem(LIVE_CURRENT));
    } catch {
      // No storage: nothing to go back to.
    }
  }, []);

  return (
    <div lang="en" className="flex flex-col gap-8 pb-10">
      <header className="grid items-center gap-4 sm:grid-cols-[1fr_minmax(0,330px)] sm:gap-6">
        <div>
          <p className="rise label">A quiz for the whole class</p>
          <h1 className="rise headword mt-1 text-[52px] leading-none" style={{ animationDelay: "60ms" }}>
            <Marker delay={450}>Live game</Marker>
          </h1>
          <p className="rise mt-4 max-w-[420px] text-[18px] leading-relaxed" style={{ animationDelay: "120ms" }}>
            The word is on the board. Students answer on their phones. Fast and right answers get more points.
          </p>
        </div>
        <LiveHeroArt className="rise mx-auto w-full max-w-[330px]" />
      </header>

      {current && (
        <section
          className="rise card flex flex-col gap-3 border-co/40 p-4 sm:flex-row sm:items-center"
          style={{ animationDelay: "160ms" }}
          aria-label="Your game"
        >
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">You have a game open</span>
            <span className="block text-[14px] text-mute">Go back to the board. The students are still in it.</span>
          </span>
          <Link href={`/live/host?room=${current}`} className="btn btn-primary min-h-[44px] px-4 text-[15px]">
            Back to the game
          </Link>
        </section>
      )}

      <nav aria-label="Live game" className="stagger grid gap-3 sm:grid-cols-2">
        <Link
          href="/live/setup"
          className="press tap group relative flex min-h-[148px] items-center gap-3 overflow-hidden rounded-2xl bg-co p-5 text-white dark:text-paper"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-[22px] font-bold leading-tight">New game</span>
            <span className="mt-1 block text-[15px] font-medium leading-snug opacity-90">Choose the words, the questions and the time.</span>
          </span>
          <span className="grid h-[92px] w-[110px] shrink-0 place-items-center rounded-2xl bg-paper transition-transform duration-300 group-hover:-rotate-3">
            <BoardArt className="h-[76px] w-[96px]" />
          </span>
        </Link>

        <Link href="/live/how" className="press tap card group flex min-h-[148px] items-center gap-3 p-5 hover:border-co">
          <span className="min-w-0 flex-1">
            <span className="block text-[22px] font-bold leading-tight">How it works</span>
            <span className="mt-1 block text-[15px] leading-snug text-mute">Joining, points, the fastest players and the end.</span>
            <span className="mt-3 inline-flex items-center gap-1 text-[14px] font-semibold text-co">
              Read the rules <Icon name="arrow" size={16} />
            </span>
          </span>
          <span className="grid h-[92px] w-[110px] shrink-0 place-items-center rounded-2xl bg-soft transition-transform duration-300 group-hover:rotate-3">
            <BookArt className="h-[80px] w-[100px]" />
          </span>
        </Link>
      </nav>

      <Link href="/play" className="rise press tap card group flex items-center gap-4 p-4 hover:border-co" style={{ animationDelay: "300ms" }}>
        <JoinArt className="h-14 w-16 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Are you a student?</span>
          <span className="block text-[14px] text-mute">Join a game with the code on the board.</span>
        </span>
        <Icon name="arrow" size={20} className="text-co" />
      </Link>
    </div>
  );
}
