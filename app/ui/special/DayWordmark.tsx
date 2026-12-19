"use client";

import { Emblem } from "./Emblem";
import { useSpecialDay } from "./useSpecialDay";

/** "mimo" in the top bar, or on a national day that day's short title with its emblem. */
export function DayWordmark() {
  const now = useSpecialDay();
  if (!now) return <>mimo</>;
  const { day } = now;
  const celebrate = day.kind === "celebrate";
  return (
    <span className="day-mark flex min-w-0 items-center gap-2" title={day.name}>
      <Emblem kind={day.emblem} size={24} wave={celebrate} />
      <span className={`truncate text-[19px] tracking-normal md:text-[20px] ${celebrate ? "day-mark-text" : "text-ink/85"}`}>{day.bar}</span>
      <span className="sr-only">, {day.name}. MIMO</span>
    </span>
  );
}
