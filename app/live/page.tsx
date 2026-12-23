"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "../ui/Icon";
import { BookArt } from "../taboo/Art";
import { BoardArt, JoinArt } from "./Art";
import { NO_FILL } from "@/lib/noFill";
import { PondPage } from "@/app/ui/pond/PondPage";
import { SCREEN } from "@/lib/pondSpots";

/** The live game home: students join first (there are more of them), then the teacher's two ways in. */
export default function LiveHome() {
  const router = useRouter();
  const [code, setCode] = useState("");

  const ready = code.length === 6;

  return (
    <PondPage title="Live game" note="The word is on a big screen. You answer on your phone. Fast and right gets more points." spot={SCREEN} max={860}>
      <div lang="en" className="flex flex-col gap-9">

      <form autoComplete="off"
        className="rise relative rounded-[26px] border-2 border-transparent bg-hl p-4 shadow-[0_16px_36px_-22px_rgb(13_36_130/0.5)] sm:p-5"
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
            <p className="text-[14px] leading-snug">Type the code on the screen, or scan its QR code.</p>
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <label htmlFor="join-code" className="sr-only">
            Game code
          </label>
          <input {...NO_FILL}
            id="join-code"
            inputMode="numeric"
            placeholder="000000"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className="min-w-0 flex-1 rounded-2xl border-2 border-line bg-paper px-2 py-2 text-center font-mono text-[22px] font-bold tracking-[0.12em] min-[380px]:px-4 min-[380px]:text-[30px] min-[380px]:tracking-[0.3em] tabular-nums placeholder:text-ink/20 focus:outline-none focus:ring-4 focus:ring-co/30"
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

      <section aria-labelledby="host-title" className="flex flex-col gap-2">
        <h2 id="host-title" className="font-show text-[24px] font-bold leading-tight tracking-[-0.02em] first-letter:uppercase">
          host a game
        </h2>
        <nav aria-label="Host a game" className="stagger grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Link
            href="/live/setup"
            className="press tap group flex min-w-0 items-center gap-3 rounded-2xl border-2 border-line bg-paper p-3 hover:bg-soft"
          >
            <span className="grid h-12 w-14 shrink-0 place-items-center rounded-xl bg-co/10 transition-transform duration-300">
              <BoardArt className="h-10 w-12" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">New game</span>
              <span className="block truncate text-[13.5px] text-mute">Pick the words, open it on a big screen</span>
            </span>
            <Icon name="arrow" size={18} className="text-co" />
          </Link>
          <Link
            href="/live/how"
            className="press tap group flex min-w-0 items-center gap-3 rounded-2xl border-2 border-line bg-paper p-3 hover:border-co/50 hover:bg-soft"
          >
            <span className="grid h-12 w-14 shrink-0 place-items-center rounded-xl bg-soft transition-transform duration-300">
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
    </PondPage>
  );
}
