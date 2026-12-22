"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CASES, CASE_SECONDS, caseQuestions, caseRoomTitle, caseWords, type DetectiveCase } from "@/lib/live/cases";
import { createRoom, devCaseRoom, LiveError } from "@/lib/live/client";
import { useLearner } from "@/lib/store/LearnerProvider";
import { Icon } from "../ui/Icon";
import { Marker } from "../ui/Scribble";
import { DESK, Face } from "../live/case/parts";

const ERRORS: Record<string, string> = {
  offline: "There is no internet. Try again in a moment.",
  "too many rooms": "Many games are starting right now. Try again in a minute.",
  "not allowed": "Only the developer can open the test room.",
};

/** Pick a case and open it on the big screen. The phones join with the code, as in the live game. */
export default function CasePage() {
  const router = useRouter();
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { developer } = useLearner();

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
    <div lang="en" className="flex flex-col gap-6 pb-10">
      <header>
        <p className="rise label">A live game for a room full of detectives</p>
        <h1 className="rise headword mt-1 text-[40px] leading-none sm:text-[48px]" style={{ animationDelay: "60ms" }}>
          <Marker delay={450}>Detective case</Marker>
        </h1>
        <p className="rise mt-3 max-w-[520px] text-[16px] leading-relaxed text-mute" style={{ animationDelay: "120ms" }}>
          Something is missing, and four people were there. Open a case on a big screen. Everyone joins with their phone, reads the clues and finds
          the thief together.
        </p>
      </header>

      <ol className="rise grid grid-cols-2 gap-2 sm:grid-cols-4" style={{ animationDelay: "160ms" }} aria-label="How a case works">
        {[
          ["1", "Read the story", "and meet the four suspects."],
          ["2", "Find the clues", "Every clue has one new word."],
          ["3", "Clear the suspects", "Who has a good answer?"],
          ["4", "Name the thief", "and close the case."],
        ].map(([n, t, d]) => (
          <li key={n} className="rounded-2xl border-2 border-line bg-paper p-3">
            <span className="font-hand text-[22px] leading-none text-co">{n}.</span>
            <p className="mt-1 font-bold leading-tight">{t}</p>
            <p className="text-[13.5px] leading-snug text-mute">{d}</p>
          </li>
        ))}
      </ol>

      <section aria-labelledby="cases-title" className="flex flex-col gap-3">
        <h2 id="cases-title" className="-rotate-1 font-hand text-[22px] font-semibold leading-none text-co">
          the case files
        </h2>
        {error && (
          <p role="alert" className="rounded-2xl border-2 border-bad bg-badbg px-4 py-3 font-semibold text-bad">
            {error}
          </p>
        )}
        <ul className="stagger grid gap-x-5 gap-y-10 pt-8 md:grid-cols-2 xl:grid-cols-3">
          {CASES.map((c, i) => (
            <li
              key={c.id}
              className={`relative flex flex-col rounded-[20px] rounded-tl-none border-2 p-4 shadow-[4px_5px_0_0_rgba(31,26,20,0.85)] ${i % 2 ? "rotate-[0.6deg]" : "-rotate-[0.6deg]"}`}
              style={{ background: DESK.kraft, borderColor: DESK.paperInk, color: DESK.paperInk }}
            >
              <span
                className="absolute -top-[28px] left-[-2px] rounded-t-xl border-2 border-b-0 px-4 pt-0.5 font-mono text-[13px] font-bold uppercase tracking-widest"
                style={{ background: DESK.kraft, borderColor: DESK.paperInk }}
              >
                Case No. {c.number}
              </span>
              <div className="flex items-start gap-2">
                <h3 className="min-w-0 flex-1 font-serif text-[25px] font-bold leading-tight">{c.title}</h3>
                <span className="rounded-lg border-2 px-2 py-0.5 font-mono text-[13px] font-bold" style={{ borderColor: DESK.paperInk, background: "#fff8" }}>
                  {c.level}
                </span>
              </div>
              <p className="mt-1 text-[14.5px] leading-snug">{c.story[c.story.length - 1]}</p>
              <div className="mt-3 flex gap-1.5">
                {c.suspects.map((s) => (
                  <span key={s.name} className="flex min-w-0 flex-1 flex-col items-center">
                    <Face look={s.look} className="w-full rounded-sm border-2" />
                    <span className="mt-0.5 max-w-full truncate font-hand text-[15px] font-semibold">{s.name}</span>
                  </span>
                ))}
              </div>
              <p className="mt-3 text-[13.5px] leading-snug">
                <span className="font-bold">Words:</span> {caseWords(c).map((w) => w.word).join(", ")}
              </p>
              <p className="text-[13px]" style={{ color: "#7a5a2b" }}>
                about 15 minutes · {c.steps.length} questions
              </p>
              <button
                type="button"
                disabled={opening !== null}
                onClick={() => void open(c)}
                className="btn btn-primary press mt-4 min-h-[52px] gap-2 text-[17px] disabled:opacity-60"
              >
                {opening === c.id ? "Opening…" : "Open the case"} <Icon name="arrow" size={19} />
              </button>
              {developer && (
                <button
                  type="button"
                  disabled={opening !== null}
                  onClick={() => void open(c, true)}
                  className="btn press mt-2 min-h-[44px] gap-2 border-2 border-dashed bg-white/60 text-[15px] disabled:opacity-60"
                  style={{ borderColor: DESK.paperInk, color: DESK.paperInk }}
                >
                  <Icon name="wrench" size={17} /> {opening === `${c.id}:bots` ? "Opening…" : "Test with 40 bots (code 123456)"}
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <Link
        href="/live"
        className="press tap flex items-center gap-3 self-start rounded-2xl border-2 border-line bg-paper px-4 py-3 hover:border-ink/40 hover:bg-soft"
      >
        <Icon name="users" size={20} />
        <span>
          <span className="block font-bold">Joining a case?</span>
          <span className="block text-[13.5px] text-mute">Type the code from the big screen on the Live game page.</span>
        </span>
        <Icon name="arrow" size={18} className="text-mute" />
      </Link>
    </div>
  );
}
