"use client";

import Link from "next/link";
import { Squiggle } from "../../ui/Scribble";
import { BookArt, StepGuess, StepLook, StepTalk } from "../Art";
import { DemoCard, SubTop } from "../parts";

const STEPS = [
  { Art: StepLook, title: "Look", text: "One player looks at the card. The team can't see it." },
  { Art: StepTalk, title: "Talk", text: "Talk about the word. Don't say the word or the red words." },
  { Art: StepGuess, title: "Guess", text: "The team says the word. That is one point." },
];

const POINTS = [
  { sign: "+1", name: "Correct", text: "Your team says the word.", cls: "bg-okbg text-ok" },
  { sign: "−1", name: "Taboo", text: "You say a red word.", cls: "bg-badbg text-bad" },
  { sign: "0", name: "Pass", text: "You skip to the next card.", cls: "bg-soft text-mute" },
];

const TIPS = [
  "No pointing and no acting. Only words.",
  "Don't say a part of the word. For \u201cbirthday\u201d, don't say \u201cbirth\u201d.",
  "Don't spell it or say it in Turkish.",
  "Short and easy words are best. Say a lot of small things.",
];

export default function TabooHow() {
  return (
    <div lang="en" className="flex flex-col gap-9 pb-10">
      <SubTop label="The rules" title="How to play" art={<BookArt className="h-[64px] w-[84px]" />} />

      <section aria-label="Steps" className="flex flex-col gap-3">
        <ol className="stagger grid gap-3 sm:grid-cols-3">
          {STEPS.map(({ Art, title, text }, i) => (
            <li key={title} className="card flex items-center gap-4 p-4 sm:flex-col sm:items-start">
              <span className="relative grid h-[72px] w-[72px] shrink-0 place-items-center rounded-2xl bg-soft">
                <Art className="h-14 w-14" />
                <span className="absolute -left-2 -top-2 grid h-7 w-7 place-items-center rounded-full bg-co text-[13px] font-bold text-white">{i + 1}</span>
              </span>
              <span className="min-w-0">
                <span className="block text-[17px] font-bold">{title}</span>
                <span className="mt-0.5 block text-[15px] leading-snug text-mute">{text}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="ex-h" className="grid items-center gap-6 sm:grid-cols-[1fr_260px]">
        <div className="rise" style={{ animationDelay: "200ms" }}>
          <h2 id="ex-h" className="text-[22px] font-bold">
            A card <Squiggle delay={500}>looks like this</Squiggle>
          </h2>
          <p className="mt-3 max-w-[380px] text-[16px] leading-relaxed text-mute">
            The big word is for your team. The red words are taboo: you can&apos;t say them. If you say one, tap Taboo.
          </p>
        </div>
        <DemoCard />
      </section>

      <section aria-labelledby="pts-h" className="flex flex-col gap-3">
        <h2 id="pts-h" className="text-[22px] font-bold">Points</h2>
        <ul className="stagger grid gap-2 sm:grid-cols-3">
          {POINTS.map((p) => (
            <li key={p.name} className="card flex items-center gap-3 p-3.5">
              <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl font-serif text-[20px] font-bold tabular-nums ${p.cls}`}>{p.sign}</span>
              <span className="min-w-0">
                <span className="block font-bold">{p.name}</span>
                <span className="block text-[14px] leading-snug text-mute">{p.text}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="text-[15px] text-mute">Every team plays the same number of turns. The most points wins.</p>
      </section>

      <section aria-labelledby="tips-h" className="flex flex-col gap-3">
        <h2 id="tips-h" className="text-[22px] font-bold">Good to know</h2>
        <ul className="stagger flex flex-col gap-2">
          {TIPS.map((t) => (
            <li key={t} className="flex items-start gap-3 rounded-xl bg-soft px-4 py-3 text-[15px] leading-snug">
              <svg viewBox="0 0 20 20" className="mt-0.5 h-5 w-5 shrink-0 text-co" aria-hidden="true">
                <path d="M10 2.5Q11.4 8.6 17.5 10 11.4 11.4 10 17.5 8.6 11.4 2.5 10 8.6 8.6 10 2.5Z" fill="currentColor" />
              </svg>
              <span>{t}</span>
            </li>
          ))}
        </ul>
      </section>

      <Link href="/taboo/setup" className="press btn btn-primary w-full min-h-[56px] text-[18px]">
        Set up a game
      </Link>
    </div>
  );
}
