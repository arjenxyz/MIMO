"use client";

import Link from "next/link";
import { CHOICE_STYLE } from "@/lib/live/client";
import { BookArt } from "../../taboo/Art";
import { LiveSubTop } from "../parts";

const STEPS = [
  { title: "Open", text: "Someone opens a game on a big screen. It shows a code and a QR code." },
  { title: "Join", text: "Players scan the QR code, or type the code and a nickname on the play page." },
  { title: "Answer", text: "A word comes on the screen. Tap its Turkish meaning on your phone before the time ends." },
  { title: "See", text: "The screen shows the answer and the fastest players, then the next word comes by itself." },
];

const POINTS = [
  { sign: "1000", name: "Right and fast", text: "A right answer at once gets up to 1000 points.", cls: "bg-okbg text-ok" },
  { sign: "500", name: "Right but slow", text: "A right answer at the last second still gets 500.", cls: "bg-hl text-ink" },
  { sign: "0", name: "Wrong or no answer", text: "A wrong answer or no answer gets 0. You lose nothing.", cls: "bg-soft text-mute" },
];

const TIPS = [
  "You can answer one time. You can't change it.",
  "Points go down a little every second, so be quick, but be right first.",
  "No word comes twice in one game.",
  "If your phone goes off line, open the page again. You come back with your points.",
  "The game screen can remove a bad nickname. That phone can't come back to this game.",
  "Up to 60 players can join one game.",
  "The game needs its big screen. If that screen closes, the game ends for everyone.",
];

export default function LiveHow() {
  return (
    <div lang="en" className="flex flex-col gap-9 pb-10">
      <LiveSubTop label="The rules" title="How it works" art={<BookArt className="h-[64px] w-[84px]" />} />

      <section aria-label="Steps">
        <ol className="stagger grid gap-3 sm:grid-cols-2">
          {STEPS.map(({ title, text }, i) => (
            <li key={title} className="card flex items-start gap-4 p-4">
              <span
                className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl border-2 border-ink text-[22px] ${CHOICE_STYLE[i].bg}`}
                aria-hidden="true"
              >
                {CHOICE_STYLE[i].shape}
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
              <span
                className={`grid h-12 min-w-12 shrink-0 place-items-center rounded-xl px-1.5 font-serif text-[17px] font-bold tabular-nums ${p.cls}`}
              >
                {p.sign}
              </span>
              <span className="min-w-0">
                <span className="block font-bold">{p.name}</span>
                <span className="block text-[14px] leading-snug text-mute">{p.text}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="text-[15px] text-mute">
          The most points wins. After each word you see the three fastest right answers. The full ranking comes at the end.
        </p>
      </section>

      <section aria-labelledby="end-h" className="flex flex-col gap-2">
        <h2 id="end-h" className="text-[22px] font-bold">
          At the end
        </h2>
        <p className="max-w-[560px] text-[16px] leading-relaxed text-mute">
          The screen shows the winners on a podium, the full list and the fastest hands of the game. Every phone shows its own place and points. Then
          you can play again with the same words or start a new game.
        </p>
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

      <Link href="/live/setup" className="press btn btn-primary min-h-[56px] w-full text-[18px]">
        Set up a game
      </Link>
    </div>
  );
}
