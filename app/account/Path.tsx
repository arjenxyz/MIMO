"use client";

import { useMemo, useState } from "react";
import { calendar, type Journey } from "@/lib/journey";
import { POND_H2 } from "../ui/pond/PondPage";

const WEEKS = 16;
const SHADES = ["#e6eaf6", "#b5c5ff", "#7490f5", "#2f55e0", "#16329c"];
const shade = (n: number) => (n === 0 ? 0 : n < 10 ? 1 : n < 30 ? 2 : n < 60 ? 3 : 4);
const long = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const short = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const count = (n: number, one: string) => `${n.toLocaleString("en")} ${n === 1 ? one : `${one}s`}`;

/** The way so far: a few facts and a calendar of the last weeks. */
export function Path({ journey }: { journey: Journey }) {
  const weeks = useMemo(() => calendar(journey.perDay, WEEKS), [journey.perDay]);
  const [day, setDay] = useState<{ date: Date; n: number } | null>(null);
  const best = journey.bestWeek;
  const end = best && new Date(best.from.getFullYear(), best.from.getMonth(), best.from.getDate() + 6);
  const facts: [string, string, string?][] = [
    ["Your first day", journey.since ? long(journey.since) : "Not yet"],
    ["Days you studied", journey.days.toLocaleString("en")],
    ["Answers", journey.answers.toLocaleString("en")],
    ["Longest row", count(journey.bestStreak, "day")],
    ["Best week", best ? count(best.answers, "answer") : "Not yet", best && end ? `${short(best.from)} – ${short(end)}` : undefined],
  ];
  return (
    <section id="path" aria-labelledby="path-h" className="rise flex scroll-mt-20 flex-col rounded-[30px] bg-white p-5 ring-1 ring-line md:p-6">
      <h2 id="path-h" className={POND_H2}>
        Your way so far
      </h2>
      <dl className="mt-2 divide-y divide-line">
        {facts.map(([k, v, more]) => (
          <div key={k} className="flex items-baseline justify-between gap-3 py-2.5">
            <dt className="text-[15px] text-mute">{k}</dt>
            <dd className="text-right font-show text-[17px] font-bold leading-tight">
              {v}
              {more && <span className="block font-sans text-[13px] font-normal text-mute">{more}</span>}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-auto pt-3">
        <div className="flex gap-[3px]" role="group" aria-label={`Your last ${WEEKS} weeks`} onMouseLeave={() => setDay(null)}>
          {weeks.map((w, i) => (
            <div key={i} className="flex flex-1 flex-col gap-[3px]">
              {w.map((d, j) => (
                <span
                  key={j}
                  title={d ? `${short(d.date)}: ${count(d.n, "answer")}` : undefined}
                  onMouseEnter={() => d && setDay(d)}
                  onClick={() => d && setDay(d)}
                  className="block aspect-square rounded-[4px]"
                  style={{ background: d ? SHADES[shade(d.n)] : "transparent", outline: d && day?.date.getTime() === d.date.getTime() ? "2px solid #15171e" : undefined }}
                />
              ))}
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-between gap-3 text-[13px] text-mute">
          <span aria-live="polite">{day ? `${short(day.date)}: ${count(day.n, "answer")}` : `The last ${WEEKS} weeks`}</span>
          <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
            less
            {SHADES.map((c) => (
              <span key={c} className="h-3 w-3 rounded-[3px]" style={{ background: c }} />
            ))}
            more
          </span>
        </div>
      </div>
    </section>
  );
}
