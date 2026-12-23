"use client";

import { Emblem } from "./Emblem";
import { useSpecialDay } from "./useSpecialDay";

/** "mimo" in the top bar, or on a national day that day's short title with its emblem. */
export function DayWordmark({ side = false }: { side?: boolean }) {
  const now = useSpecialDay();
  if (!now) return <>mimo</>;
  const { day } = now;
  const celebrate = day.kind === "celebrate";
  return (
    <span className={`day-mark flex min-w-0 items-center ${side ? "gap-1.5" : "gap-2"}`} title={day.name}>
      <span className={side ? "shrink-0" : "shrink-0 max-[359px]:hidden"}>
        <Emblem kind={day.emblem} size={side ? 20 : 24} wave={celebrate} />
      </span>
      <span className={`tracking-normal ${side ? (day.bar.length > 11 ? "text-[15px] leading-[1.1]" : "whitespace-nowrap text-[17px]") : `text-[14px] leading-[1.05] ${day.bar.length > 11 ? "min-[360px]:text-[15px] min-[360px]:leading-[1.1]" : "min-[360px]:whitespace-nowrap min-[360px]:text-[18px]"}`} ${celebrate ? "day-mark-text" : "text-ink/85"}`}>{day.bar}</span>
      <span className="sr-only">, {day.name}. MIMO</span>
    </span>
  );
}
