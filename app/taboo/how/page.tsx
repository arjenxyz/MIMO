"use client";

import Link from "next/link";
import { Squiggle } from "../../ui/Scribble";
import { BookArt, StepGuess, StepLook, StepTalk } from "../Art";
import { DemoCard, HandHead, SubTop } from "../parts";

const STEPS = [
  { Art: StepLook, title: "Look", text: "One player looks at the card. The team can't see it." },
  { Art: StepTalk, title: "Talk", text: "Talk about the word. Don't say the word or the red words." },
  { Art: StepGuess, title: "Guess", text: "The team says the word. That is one point." },
];

const POINTS = [
  { sign: "+1", name: "Correct", text: "Your team says the word.", cls: "border-ok/40 bg-okbg text-ok" },
  { sign: "−1", name: "Taboo", text: "You say a red word.", cls: "border-bad/40 bg-badbg text-bad" },
  { sign: "0", name: "Pass", text: "You skip to the next card.", cls: "border-line bg-soft text-mute" },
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
      <SubTop label="The rules" title="How to play" art={<BookArt className="h-[60px] w-[76px]" />} />

      <section aria-labelledby="steps-h" className="flex flex-col gap-3">
        <HandHead id="steps-h">three steps</HandHead>
        <ol className="stagger grid gap-3 sm:grid-cols-3">
          {STEPS.map(({ Art, title, text }, i) => (
            <li key={title} className="tb-soft flex items-center gap-4 p-4 sm:flex-col sm:items-start">
              <span className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-[18px] bg-soft" style={{ rotate: `${[-2, 2, -1][i]}deg` }}>
                <Art className="h-14 w-14" />
              </span>
              <span className="min-w-0">
                <span className="flex items-baseline gap-2">
                  <span className="font-hand text-[22px] leading-none text-co">{i + 1}.</span>
                  <span className="text-[17px] font-semibold">{title}</span>
                </span>
                <span className="mt-1 block text-[15px] leading-snug text-mute">{text}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="ex-h" className="grid items-center gap-8 sm:grid-cols-[1fr_260px]">
        <div className="rise" style={{ animationDelay: "200ms" }}>
          <h2 id="ex-h" className="text-[22px] font-semibold">
            A card <Squiggle delay={500}>looks like this</Squiggle>
          </h2>
          <p className="mt-3 max-w-[380px] text-[16px] leading-relaxed text-mute">
            The big word is for your team. The red words are taboo: you can&apos;t say them. If you say one, tap Taboo.
          </p>
        </div>
        <DemoCard />
      </section>

      <section aria-labelledby="pts-h" className="flex flex-col gap-3">
        <HandHead id="pts-h">the points</HandHead>
        <ul className="stagger grid gap-2 sm:grid-cols-3">
          {POINTS.map((p) => (
            <li key={p.name} className="tb-soft flex items-center gap-3 p-3.5">
              <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-[14px] border font-serif text-[20px] font-semibold tabular-nums ${p.cls}`}>
                {p.sign}
              </span>
              <span className="min-w-0">
                <span className="block font-semibold">{p.name}</span>
                <span className="block text-[14px] leading-snug text-mute">{p.text}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="text-[15px] text-mute">Every team plays the same number of turns. The most points wins.</p>
      </section>

      <section aria-labelledby="tips-h" className="flex flex-col gap-3">
        <HandHead id="tips-h">good to know</HandHead>
        <ul className="stagger flex flex-col gap-2">
          {TIPS.map((t) => (
            <li key={t} className="flex items-start gap-3 rounded-[18px] border border-dashed border-line px-4 py-3 text-[15px] leading-snug">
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
