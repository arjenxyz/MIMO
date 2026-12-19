"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LIVE_CURRENT } from "@/lib/live/client";
import { Icon } from "../ui/Icon";
import { Marker } from "../ui/Scribble";
import { BookArt } from "../taboo/Art";
import { BoardArt, JoinArt, LiveHeroArt } from "./Art";

/** The live game home: students join first (there are more of them), then the teacher's two ways in. */
export default function LiveHome() {
  const router = useRouter();
  const [current, setCurrent] = useState<string | null>(null);
  const [code, setCode] = useState("");

  useEffect(() => {
    try {
      setCurrent(sessionStorage.getItem(LIVE_CURRENT));
    } catch {
      // No storage: nothing to go back to.
    }
  }, []);

  const ready = code.length === 6;

  return (
    <div lang="en" className="flex flex-col gap-6 pb-10">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0">
          <p className="rise label">A quiz for the whole class</p>
          <h1 className="rise headword mt-1 text-[40px] leading-none sm:text-[48px]" style={{ animationDelay: "60ms" }}>
            <Marker delay={450}>Live game</Marker>
          </h1>
          <p className="rise mt-3 max-w-[420px] text-[16px] leading-relaxed text-mute" style={{ animationDelay: "120ms" }}>
            The word is on the board. You answer on your phone. Fast and right gets more points.
          </p>
        </div>
        <LiveHeroArt className="rise w-[120px] sm:w-[220px]" />
      </header>

      <form
        className="rise relative -rotate-[0.6deg] rounded-[26px] border-2 border-ink bg-hl p-4 shadow-[5px_6px_0_0_rgb(var(--ink)/0.9)] sm:p-5"
        style={{ animationDelay: "160ms" }}
        aria-labelledby="join-title"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) router.push(`/play?code=${code}`);
        }}
      >
        <div className="flex items-center gap-3">
          <JoinArt className="h-12 w-14 shrink-0" />
          <div className="min-w-0">
            <h2 id="join-title" className="text-[22px] font-bold leading-tight">
              Join a game
            </h2>
            <p className="text-[14px] leading-snug">Type the code on the board, or scan its QR code.</p>
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <label htmlFor="join-code" className="sr-only">
            Game code
          </label>
          <input
            id="join-code"
            inputMode="numeric"
            autoComplete="off"
            placeholder="000000"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className="min-w-0 flex-1 rounded-2xl border-2 border-ink bg-paper px-4 py-2 text-center font-mono text-[30px] font-bold tracking-[0.3em] tabular-nums placeholder:text-ink/20 focus:outline-none focus:ring-4 focus:ring-co/30"
          />
          <button
            type="submit"
            disabled={!ready}
            className="btn btn-primary press min-h-[60px] shrink-0 gap-1.5 px-5 text-[18px] disabled:opacity-50"
          >
            Join <Icon name="arrow" size={20} />
          </button>
        </div>
      </form>

      {current && (
        <section
          className="rise flex items-center gap-3 rounded-2xl border-2 border-co/40 bg-paper p-3"
          style={{ animationDelay: "200ms" }}
          aria-label="Your game"
        >
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">You have a game open</span>
            <span className="block text-[13.5px] text-mute">The students are still in it.</span>
          </span>
          <Link href={`/live/host?room=${current}`} className="btn btn-primary min-h-[44px] px-4 text-[15px]">
            Back to the game
          </Link>
        </section>
      )}

      <section aria-labelledby="teacher-title" className="flex flex-col gap-2">
        <h2 id="teacher-title" className="-rotate-1 font-hand text-[21px] font-semibold leading-none text-co">
          for the teacher
        </h2>
        <nav aria-label="For the teacher" className="stagger grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Link href="/live/setup" className="press tap group flex min-w-0 items-center gap-3 rounded-2xl border-2 border-ink bg-paper p-3 hover:bg-soft">
            <span className="grid h-12 w-14 shrink-0 place-items-center rounded-xl bg-co/10 transition-transform duration-300 group-hover:-rotate-3">
              <BoardArt className="h-10 w-12" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">New game</span>
              <span className="block truncate text-[13.5px] text-mute">Pick the words, open it on the board</span>
            </span>
            <Icon name="arrow" size={18} className="text-co" />
          </Link>
          <Link
            href="/live/how"
            className="press tap group flex min-w-0 items-center gap-3 rounded-2xl border-2 border-line bg-paper p-3 hover:border-ink/40 hover:bg-soft"
          >
            <span className="grid h-12 w-14 shrink-0 place-items-center rounded-xl bg-soft transition-transform duration-300 group-hover:rotate-3">
              <BookArt className="h-10 w-12" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">How it works</span>
              <span className="block truncate text-[13.5px] text-mute">Points, the fastest and the end</span>
            </span>
            <Icon name="arrow" size={18} className="text-mute" />
          </Link>
        </nav>
      </section>
    </div>
  );
}
