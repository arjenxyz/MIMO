"use client";

import { useState } from "react";
import { BADGE_ART } from "@/lib/badgeArt";
import { BADGE_TEXT, type Badge, type BadgeId } from "@/lib/journey";
import { Art } from "../ui/pond/bits";
import { Icon } from "../ui/Icon";
import { POND_H2 } from "../ui/pond/PondPage";

function Medal({ badge, size }: { badge: Badge; size: number }) {
  const { art, box, colour } = BADGE_ART[badge.id];
  return (
    <span className="grid shrink-0 place-items-center overflow-hidden rounded-full" style={{ width: size, height: size, background: badge.won ? colour : "#eceef6" }}>
      <Art art={art} box={box} s={(size * 0.84) / Math.max(box[2], box[3])} className={badge.won ? "" : "opacity-50 brightness-75 grayscale"} />
    </span>
  );
}

/** All badges in a small grid. A press on one tells how it is won. */
export function Badges({ badges }: { badges: Badge[] }) {
  const next = badges.filter((b) => !b.won).sort((a, b) => b.now / b.goal - a.now / a.goal)[0];
  const [open, setOpen] = useState<BadgeId | null>(null);
  const shown = badges.find((b) => b.id === open) ?? next ?? badges[badges.length - 1];
  const text = BADGE_TEXT[shown.id];
  return (
    <section id="badges" aria-labelledby="badges-h" className="rise scroll-mt-20">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="badges-h" className={POND_H2}>
          Badges
        </h2>
        <p className="text-[15px] text-mute">
          {badges.filter((b) => b.won).length} of {badges.length}
        </p>
      </div>
      <ul className="mt-3 grid grid-cols-4 gap-x-1 gap-y-2 sm:grid-cols-6">
        {badges.map((b) => (
          <li key={b.id}>
            <button
              type="button"
              aria-pressed={shown.id === b.id}
              aria-label={`${BADGE_TEXT[b.id].name}, ${b.won ? "won" : "not won yet"}`}
              onClick={() => setOpen(b.id)}
              className={`tap flex w-full flex-col items-center gap-1.5 rounded-2xl px-0.5 py-2 transition-colors ${shown.id === b.id ? "bg-[#dfe9ff]" : "hover:bg-soft"}`}
            >
              <Medal badge={b} size={62} />
              <span className={`text-center text-[13px] font-semibold leading-tight ${b.won ? "" : "text-mute"}`}>{BADGE_TEXT[b.id].name}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-center gap-4 rounded-[22px] bg-[#dfe9ff] p-3.5" aria-live="polite">
        <Medal badge={{ ...shown, won: true }} size={54} />
        <div className="min-w-0 flex-1">
          <p className="font-show text-[18px] font-bold leading-tight">{!open && next ? `Next: ${text.name}` : text.name}</p>
          <p className="text-[15px] leading-snug">{text.how}</p>
          {shown.won ? (
            <p className="mt-1 flex items-center gap-1 text-[14px] font-semibold text-co">
              <Icon name="check" size={15} /> {shown.on ? `Won on ${shown.on.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}` : "You have it."}
            </p>
          ) : (
            <div className="mt-1.5 flex items-center gap-2.5">
              <span className="h-2 max-w-[260px] flex-1 overflow-hidden rounded-full bg-white">
                <span className="block h-full rounded-full bg-co" style={{ width: `${(shown.now / shown.goal) * 100}%` }} />
              </span>
              <span className="text-[14px] font-semibold tabular-nums">
                {shown.now.toLocaleString("en")} / {shown.goal.toLocaleString("en")}
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
