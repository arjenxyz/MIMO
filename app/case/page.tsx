"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CASES, CASE_SECONDS, caseQuestions, caseRoomTitle, caseWords, type DetectiveCase } from "@/lib/live/cases";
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

/** The detective case home: join a case, open one on the big screen, or read how it works. Laid out like the other games. */
export default function CaseHome() {
  const router = useRouter();
  const { developer } = useLearner();
  const [code, setCode] = useState("");
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ready = code.length === 6;

  /** bots: the developer's test room 123456, with 40 bot players. */
  async function open(c: DetectiveCase, bots = false) {
    setOpening(bots ? `${c.id}:bots` : c.id);
    setError(null);
    try {
      const r = await (bots ? devCaseRoom : createRoom)(caseRoomTitle(c), caseQuestions(c), CASE_SECONDS);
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

      <nav aria-label="Open a case" className="flex flex-col gap-2.5">
        <p className="rise tb-hand" style={{ animationDelay: "200ms" }}>
          open a case on the big screen
        </p>
        {error && (
          <p role="alert" className="rounded-2xl border-2 border-bad bg-badbg px-4 py-3 font-semibold text-bad">
            {error}
          </p>
        )}
        <ul className="stagger grid gap-3 sm:grid-cols-2">
          {CASES.map((c, i) => (
            <li key={c.id} className="flex flex-col gap-1.5">
              <button
                type="button"
                disabled={opening !== null}
                onClick={() => void open(c)}
                className="press tap tb-panel group flex min-h-[112px] w-full items-center gap-4 p-3 pr-4 text-left transition-colors hover:bg-hl/30 disabled:opacity-60"
              >
                <span
                  className={`grid h-[84px] w-[84px] shrink-0 grid-cols-2 gap-1 rounded-[18px] border border-ink/70 p-1.5 transition-transform duration-300 ${
                    i % 2 ? "rotate-2 group-hover:-rotate-1" : "-rotate-2 group-hover:rotate-1"
                  }`}
                  style={{ background: DESK.kraft }}
                  aria-hidden="true"
                >
                  {c.suspects.map((s) => (
                    <Face key={s.name} look={s.look} className="h-full w-full rounded-[5px] border" />
                  ))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="font-mono text-[12px] font-bold uppercase tracking-widest text-mute">Case {c.number}</span>
                    <span className="rounded-md border border-ink/60 px-1.5 text-[12px] font-bold">{c.level}</span>
                  </span>
                  <span className="mt-0.5 block text-[18px] font-semibold leading-tight">{c.title}</span>
                  <span className="mt-0.5 block text-[14px] leading-snug text-mute">
                    {opening === c.id ? "Opening…" : `${caseWords(c).length} new words · about 15 minutes`}
                  </span>
                </span>
                <span className="text-co transition-transform group-hover:translate-x-0.5">
                  <Icon name="arrow" size={20} />
                </span>
              </button>
              {developer && (
                <button
                  type="button"
                  disabled={opening !== null}
                  onClick={() => void open(c, true)}
                  className="tap inline-flex min-h-[36px] items-center gap-1.5 self-start rounded-xl px-2 text-[13.5px] font-semibold text-mute hover:bg-soft hover:text-ink disabled:opacity-60"
                >
                  <Icon name="wrench" size={15} /> {opening === `${c.id}:bots` ? "Opening…" : "Test with 40 bots (code 123456)"}
                </button>
              )}
            </li>
          ))}
          <li>
            <Link href="/case/how" className="press tap tb-soft group flex min-h-[112px] items-center gap-4 p-3 pr-4 transition-colors hover:border-ink/50">
              <span className="grid h-[84px] w-[84px] shrink-0 rotate-2 place-items-center rounded-[18px] bg-soft transition-transform duration-300 group-hover:-rotate-1">
                <NotesArt className="h-[60px] w-[74px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[18px] font-semibold leading-tight">How to play</span>
                <span className="mt-0.5 block text-[14px] leading-snug text-mute">The steps, the points and a few tips.</span>
              </span>
              <span className="text-mute transition-transform group-hover:translate-x-0.5">
                <Icon name="arrow" size={20} />
              </span>
            </Link>
          </li>
        </ul>
      </nav>

      <p className="rise flex items-center justify-center gap-2 text-center text-[15px] text-mute" style={{ animationDelay: "320ms" }}>
        <ScreenArt className="h-9 w-9 shrink-0" />
        <span>Best on a big screen. Every player needs a phone.</span>
      </p>
    </div>
  );
}
