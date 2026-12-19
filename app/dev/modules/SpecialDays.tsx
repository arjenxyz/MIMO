"use client";

import { dateLabel, SPECIAL_DAYS } from "@/lib/specialDays";
import { Emblem } from "@/app/ui/special/Emblem";

/** Look at each national day's top bar and window without waiting for the date. */
export function SpecialDays() {
  return (
    <section>
      <h2 className="text-[20px] font-semibold">National days</h2>
      <p className="mt-1 text-[14px] text-mute">
        On these days (Türkiye time) the top bar shows the day instead of “mimo”, and a window opens once a day on each device. Preview opens Today
        as it will look; only you see it.
      </p>
      <ul className="mt-4 divide-y divide-line rounded-2xl border border-line">
        {SPECIAL_DAYS.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <Emblem kind={d.emblem} size={22} />
            <span className="min-w-0 flex-1">
              <span className="block font-medium" lang="tr">
                {dateLabel(d)} · {d.name}
              </span>
              <span className="text-[13px] text-mute">{d.kind === "celebrate" ? "Celebration: flag colours, light confetti" : "Remembrance: calm, no effects"}</span>
            </span>
            <a href={`/?ozel-gun=${d.id}`} className="tap btn btn-ghost min-h-[40px] px-3 text-[14px]">
              Preview
            </a>
            {d.id === "10-kasim" && (
              <a href={`/?ozel-gun=${d.id}&an=1`} className="tap btn btn-ghost min-h-[40px] px-3 text-[14px]">
                09.05 minute
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
