"use client";

import Link from "next/link";
import { useState } from "react";
import { drawDay } from "@/lib/meadow";
import { Icon } from "../Icon";

const H2 = "font-show text-[22px] font-bold leading-tight tracking-[-0.02em]";
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export type WeekDay = { state: "done" | "missed" | "ahead"; today: boolean };

/** This week, Monday to Sunday: a flower for each day with an answer. */
export function WeekRow({ streak, days }: { streak: number; days: WeekDay[] }) {
  return (
    <section>
      <h2 className={H2}>{streak > 0 ? `${streak} ${streak === 1 ? "day" : "days"} in a row` : "This week"}</h2>
      <ol data-perch className="mt-3 grid grid-cols-7 text-center text-[13px] text-mute md:text-[12px] xl:text-[13px]">
        {days.map((d, i) => (
          <li key={DAYS[i]} aria-current={d.today ? "date" : undefined} className={d.today ? "font-bold text-ink" : ""}>
            <svg viewBox="0 0 40 60" className="mx-auto mb-1 block h-[60px] w-10" aria-hidden="true" dangerouslySetInnerHTML={{ __html: drawDay(d.state, i) }} />
            <span aria-hidden="true">{DAYS[i]}</span>
            <span className="sr-only">
              {LONG[i]}: {d.state === "done" ? "you studied" : d.state === "missed" ? "no study" : d.today ? "not yet" : "still to come"}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export type HomeWord = { id: string; word: string; tr: string; /** 0–1: how likely it is still remembered. */ memory: number | null };

/**
 * The weakest words of the day, or the newest ones when nothing is fading. A fading word is about
 * to be asked, so its meaning stays hidden until it is tapped: seeing it first would give the answer away.
 */
export function WordList({ words, fading }: { words: HomeWord[]; fading: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!words.length) return null;
  return (
    <section>
      <h2 className={H2}>{fading ? "Fading words" : "Your newest words"}</h2>
      <ul data-perch className="mt-2.5">
        {words.map((w) => {
          const shown = !fading || open === w.id;
          const pct = w.memory === null ? null : Math.round(w.memory * 100);
          const body = (
            <>
              <span className="min-w-0 flex-1">
                <span className="mr-2 break-words font-show text-[20px] font-bold tracking-[-0.01em]">{w.word}</span>
                {shown ? (
                  <span lang="tr" className="text-[15px] text-mute">
                    {w.tr}
                  </span>
                ) : (
                  <span className="text-[14px] text-mute underline decoration-line decoration-2 underline-offset-4">meaning</span>
                )}
              </span>
              {pct !== null && (
                <span className="flex shrink-0 items-center gap-2 text-[13px] tabular-nums text-mute">
                  <span className="sr-only">Memory: </span>
                  {pct}%
                  <span className="block h-2 w-[72px] md:w-11 lg:w-[72px] overflow-hidden rounded-full bg-[#e6e9f6]" aria-hidden="true">
                    <span className="fill-x block h-full rounded-full bg-co" style={{ width: `${pct}%` }} />
                  </span>
                </span>
              )}
            </>
          );
          const row = "flex min-h-[54px] w-full items-center gap-3 py-2.5 text-left";
          return (
            <li key={w.id} className="border-t border-line">
              {fading ? (
                <button type="button" aria-expanded={shown} onClick={() => setOpen(shown ? null : w.id)} className={`tap ${row}`}>
                  {body}
                </button>
              ) : (
                <div className={row}>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The smaller ways in: the monthly check, a quick review and Taboo. */
export function MoreToDo({ quickHref, roundSize, showQuick, showCheck }: { quickHref: string; roundSize: number; showQuick: boolean; showCheck: boolean }) {
  const rows = [
    showCheck && { href: "/check", title: "Monthly check", note: "30 words, about 5 minutes" },
    showQuick && { href: quickHref, tour: "quick", title: "Quick review", note: `${roundSize} of your hardest words` },
    { href: "/taboo", title: "Taboo", note: "A word game for teams" },
  ].filter(Boolean) as { href: string; tour?: string; title: string; note: string }[];
  return (
    <section className="md:col-span-2 xl:col-span-1">
      <h2 className={H2}>More to do</h2>
      <ul data-perch className="mt-2.5 border-b border-line">
        {rows.map((r) => (
          <li key={r.href} className="border-t border-line">
            <Link href={r.href} data-tour={r.tour} className="tap group flex min-h-[68px] items-center gap-3 py-3">
              <span className="min-w-0 flex-1">
                <span className="block font-show text-[19px] font-bold leading-snug tracking-[-0.01em] group-hover:text-co">{r.title}</span>
                <span className="block text-[15px] leading-snug text-mute">{r.note}</span>
              </span>
              <Icon name="arrow" size={22} className="shrink-0 transition-transform group-hover:translate-x-1 group-hover:text-co" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function HomeLinks() {
  const link = "tap inline-flex min-h-[44px] items-center underline decoration-line decoration-2 underline-offset-4 hover:text-co hover:decoration-co";
  return (
    <footer data-perch className="flex flex-wrap items-center justify-center gap-x-6 text-[15px] text-mute">
      <Link href="/rehber" className={link}>
        How MIMO works
      </Link>
      <Link href="/about" className={link}>
        About MIMO
      </Link>
      <span lang="la" className="inline-flex min-h-[44px] items-center">
        per aspera ad astra
      </span>
    </footer>
  );
}
