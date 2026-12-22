"use client";

import Link from "next/link";
import { M_POINTS } from "@/lib/live/mystery";
import { CHOICE_STYLE } from "@/lib/live/client";
import { LiveSubTop } from "../../live/parts";
import { NotesArt } from "../Art";

const STEPS = [
  { title: "Open", text: "Someone opens a new case on a big screen. Pick the English level and the number of teams. Every case is new." },
  { title: "Read", text: "The story, the house, the four people and their things come on the screen. Phones join with the code." },
  { title: "Your clues", text: "Your phone puts you in a team and shows your team’s clues. Other teams have other clues!" },
  { title: "Talk", text: "Read your clues to the other teams. Mark ✓ and ✗ in your notes to see who was where." },
  { title: "Answer", text: "Seven steps: a word, reading a clue, who was where, who had what, and at the end: who took it?" },
  { title: "See why", text: "After each answer, the screen shows which clues prove it. Then it goes into the house plan." },
];

const POINTS = [
  { sign: String(M_POINTS.vocab), name: "A word", text: "Know the Turkish for a word from the case.", cls: "bg-hl text-ink" },
  { sign: String(M_POINTS.reading), name: "Reading or thinking", text: "Find the same meaning, or work out who was where.", cls: "bg-okbg text-ok" },
  { sign: String(M_POINTS.final), name: "Name the thief", text: "Choose the right person at the end.", cls: "bg-co/15 text-co" },
];

const TIPS = [
  "Points come from right answers, not from fast fingers. Take your time and read.",
  "Small words matter: not, or, upstairs, next to, neither… nor. One word can change the answer.",
  "Use your notes: if a person was in the kitchen, they were not in the other three rooms.",
  "A guess can be right, but the clues are always enough to be sure. Find the proof!",
  "At the end, the screen shows a report: words, reading, logic and solving.",
  "Up to 60 players can join one case.",
];

export default function CaseHow() {
  return (
    <div lang="en" className="flex flex-col gap-9 pb-10">
      <LiveSubTop label="The rules" title="How to play" art={<NotesArt className="h-[64px] w-[84px]" />} back={{ href: "/case", label: "Detective case" }} />

      <section aria-label="Steps">
        <ol className="stagger grid gap-3 sm:grid-cols-2">
          {STEPS.map(({ title, text }, i) => (
            <li key={title} className="card flex items-start gap-4 p-4">
              <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl border-2 border-ink text-[22px] ${CHOICE_STYLE[i % 4].bg}`} aria-hidden="true">
                {CHOICE_STYLE[i % 4].shape}
              </span>
              <span className="min-w-0">
                <span className="block text-[17px] font-bold">
                  {i + 1}. {title}
                </span>
                <span className="mt-0.5 block text-[15px] leading-snug text-mute">{text}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="pts-h" className="flex flex-col gap-3">
        <h2 id="pts-h" className="text-[22px] font-bold">
          Points
        </h2>
        <ul className="stagger grid gap-2 sm:grid-cols-3">
          {POINTS.map((p) => (
            <li key={p.name} className="card flex items-center gap-3 p-3.5">
              <span className={`grid h-12 min-w-12 shrink-0 place-items-center rounded-xl px-1.5 font-serif text-[17px] font-bold tabular-nums ${p.cls}`}>{p.sign}</span>
              <span className="min-w-0">
                <span className="block font-bold">{p.name}</span>
                <span className="block text-[14px] leading-snug text-mute">{p.text}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="text-[15px] text-mute">A wrong answer gets 0, and you lose nothing. The most points wins.</p>
      </section>

      <section aria-labelledby="tips-h" className="flex flex-col gap-3">
        <h2 id="tips-h" className="text-[22px] font-bold">
          Good to know
        </h2>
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

      <Link href="/case" className="press btn btn-primary min-h-[56px] w-full text-[18px]">
        Open a case
      </Link>
    </div>
  );
}
