"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { M_LEVELS, M_SECONDS, TEAMS, makeMystery, mysteryQuestions, mysteryTitle, newSeed, type MLevel } from "@/lib/live/mystery";
import { createRoom, devCaseRoom, LiveError } from "@/lib/live/client";
import { useLearner } from "@/lib/store/LearnerProvider";
import { NO_FILL } from "@/lib/noFill";
import { Icon } from "../ui/Icon";
import { Marker } from "../ui/Scribble";
import { JoinArt } from "../live/Art";
import { DESK, Face } from "../live/case/parts";
import { CaseHeroArt, NotesArt, ScreenArt } from "./Art";

const ERRORS: Record<string, string> = {
  offline: "There is no internet. Try again in a moment.",
  "too many rooms": "Many games are starting right now. Try again in a minute.",
  "not allowed": "Only the developer can open the test room.",
};

const LEVEL_NOTE: Record<MLevel, string> = {
  A1: "short clues, “not in”",
  A2: "upstairs, downstairs, “or”",
  B1: "more steps to think",
  B2: "“neither… nor”, “next to”",
};

/** The detective case home: join a case, open one on the big screen, or read how it works. Laid out like the other games. */
export default function CaseHome() {
  const router = useRouter();
  const { developer } = useLearner();
  const [code, setCode] = useState("");
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ready = code.length === 6;
  // Faces for the card: the same four every time, so the page doesn't jump.
  const preview = useMemo(() => makeMystery(7, "A1", 1), []);

  const [level, setLevel] = useState<MLevel>("A2");
  const [teams, setTeams] = useState(2);

  /** A new mystery, made from a random number. bots: the developer's test room 123456, with 40 bot players. */
  async function open(bots = false) {
    setOpening(bots ? "bots" : "room");
    setError(null);
    try {
      const seed = newSeed();
      const m = makeMystery(seed, level, teams);
      const r = await (bots ? devCaseRoom : createRoom)(mysteryTitle(seed, level, teams), mysteryQuestions(m), M_SECONDS);
      router.push(`/live/host?room=${r.room}#${r.key}`);
    } catch (e) {
      setError(ERRORS[e instanceof LiveError ? e.message : ""] ?? "The case didn’t open. Try again.");
      setOpening(null);
    }
  }

  return (
    <div lang="en" className="flex flex-col gap-8 pb-10">
      <header className="grid items-center gap-4 sm:grid-cols-[1fr_minmax(0,330px)] sm:gap-6">
        <div>
          <p className="rise label">A mystery for the whole room</p>
          <h1 className="rise headword mt-1 text-[44px] leading-none sm:text-[52px]" style={{ animationDelay: "60ms" }}>
            <Marker delay={450}>Detective case</Marker>
          </h1>
          <p className="rise mt-4 max-w-[420px] text-[18px] leading-relaxed text-mute" style={{ animationDelay: "120ms" }}>
            Something is gone. Read the clues, learn the words and find the thief together.
          </p>
        </div>
        <CaseHeroArt className="rise mx-auto w-full max-w-[330px]" />
      </header>

      <form
        autoComplete="off"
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
              Join a case
            </h2>
            <p className="text-[14px] leading-snug">Type the code on the big screen, or scan its QR code.</p>
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <label htmlFor="case-code" className="sr-only">
            Case code
          </label>
          <input
            {...NO_FILL}
            id="case-code"
            inputMode="numeric"
            placeholder="000000"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className="min-w-0 flex-1 rounded-2xl border-2 border-ink bg-paper px-4 py-2 text-center font-mono text-[30px] font-bold tracking-[0.3em] tabular-nums placeholder:text-ink/20 focus:outline-none focus:ring-4 focus:ring-co/30"
          />
          <button type="submit" disabled={!ready} className="btn btn-primary press min-h-[60px] shrink-0 gap-1.5 px-5 text-[18px] disabled:opacity-50">
            Join <Icon name="arrow" size={20} />
          </button>
        </div>
      </form>

      <section aria-labelledby="open-title" className="flex flex-col gap-2.5">
        <p id="open-title" className="rise tb-hand" style={{ animationDelay: "200ms" }}>
          open a new case on the big screen
        </p>
        {error && (
          <p role="alert" className="rounded-2xl border-2 border-bad bg-badbg px-4 py-3 font-semibold text-bad">
            {error}
          </p>
        )}
        <div className="rise tb-panel flex flex-col gap-4 p-4 sm:p-5" style={{ animationDelay: "240ms" }}>
          <div className="flex items-center gap-4">
            <span className="grid h-[84px] w-[84px] shrink-0 -rotate-2 grid-cols-2 gap-1 rounded-[18px] border border-ink/70 p-1.5" style={{ background: DESK.kraft }} aria-hidden="true">
              {preview.people.map((p) => (
                <Face key={p.name} look={p.look} className="h-full w-full rounded-[5px] border" />
              ))}
            </span>
            <p className="min-w-0 text-[16px] leading-snug">
              Every case is <b>new</b>: four people, four rooms, one thief. Each team gets <b>different clues</b>, so the room has to talk to solve it.
            </p>
          </div>

          <fieldset>
            <legend className="text-[15px] font-bold">English level</legend>
            <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {M_LEVELS.map((l) => (
                <button
                  key={l}
                  type="button"
                  aria-pressed={level === l}
                  onClick={() => setLevel(l)}
                  className={`tap press flex min-h-[64px] flex-col items-start justify-center rounded-2xl border-2 px-3 py-1.5 text-left ${level === l ? "border-ink bg-hl shadow-[2px_3px_0_0_rgb(var(--ink)/0.9)]" : "border-line bg-paper hover:border-ink/50"}`}
                >
                  <span className="text-[18px] font-bold leading-none">{l}</span>
                  <span className="mt-1 text-[12.5px] leading-tight text-mute">{LEVEL_NOTE[l]}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-[15px] font-bold">Teams</legend>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {[1, 2, 3, 4].map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={teams === t}
                  onClick={() => setTeams(t)}
                  className={`tap press flex min-h-[48px] items-center gap-1.5 rounded-2xl border-2 px-3.5 text-[16px] font-bold ${teams === t ? "border-ink bg-hl shadow-[2px_3px_0_0_rgb(var(--ink)/0.9)]" : "border-line bg-paper hover:border-ink/50"}`}
                >
                  <span className="flex gap-0.5" aria-hidden="true">
                    {TEAMS.slice(0, t).map((x) => (
                      <span key={x.name} className={`h-3 w-3 rounded-full ${x.cls}`} />
                    ))}
                  </span>
                  {t}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[13.5px] text-mute">
              {teams === 1 ? "Everyone sees every clue. Good for a small group." : `The phones split into ${teams} teams by themselves. Each team gets only part of the clues.`}
            </p>
          </fieldset>

          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
            <button type="button" disabled={opening !== null} onClick={() => void open()} className="btn btn-primary cta-sheen press min-h-[58px] gap-2 px-6 text-[18px] disabled:opacity-60">
              {opening === "room" ? "Opening…" : "Open a new case"} <Icon name="arrow" size={20} />
            </button>
            <span className="text-[14px] text-mute sm:ml-2">7 steps · about 20 minutes</span>
          </div>
          {developer && (
            <button
              type="button"
              disabled={opening !== null}
              onClick={() => void open(true)}
              className="tap inline-flex min-h-[36px] items-center gap-1.5 self-start rounded-xl px-2 text-[13.5px] font-semibold text-mute hover:bg-soft hover:text-ink disabled:opacity-60"
            >
              <Icon name="wrench" size={15} /> {opening === "bots" ? "Opening…" : "Test with 40 bots (code 123456)"}
            </button>
          )}
        </div>

        <Link href="/case/how" className="press tap tb-soft group flex min-h-[96px] items-center gap-4 p-3 pr-4 transition-colors hover:border-ink/50">
          <span className="grid h-[72px] w-[72px] shrink-0 rotate-2 place-items-center rounded-[18px] bg-soft transition-transform duration-300 group-hover:-rotate-1">
            <NotesArt className="h-[52px] w-[64px]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[18px] font-semibold leading-tight">How to play</span>
            <span className="mt-0.5 block text-[14px] leading-snug text-mute">The steps, the points and a few tips.</span>
          </span>
          <span className="text-mute transition-transform group-hover:translate-x-0.5">
            <Icon name="arrow" size={20} />
          </span>
        </Link>
      </section>

      <p className="rise flex items-center justify-center gap-2 text-center text-[15px] text-mute" style={{ animationDelay: "320ms" }}>
        <ScreenArt className="h-9 w-9 shrink-0" />
        <span>Best on a big screen. Every player needs a phone.</span>
      </p>
    </div>
  );
}
