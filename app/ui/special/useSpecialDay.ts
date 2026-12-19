"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useLearner } from "@/lib/store/LearnerProvider";
import { isNineOFive, istanbulDate, specialDayById, specialDayOn, yearsSince, type SpecialDay } from "@/lib/specialDays";

export type DayNow = { day: SpecialDay; years: number | null; year: number; preview: boolean; moment: boolean };

/**
 * Today's national day in Türkiye's time, if there is one. The developer can look at any of them
 * with ?ozel-gun=<id> (and &an for the 09.05 minute of 10 Kasım).
 */
export function useSpecialDay(): DayNow | null {
  const path = usePathname();
  const { developer } = useLearner();
  const [now, setNow] = useState<DayNow | null>(null);

  useEffect(() => {
    const read = () => {
      const t = istanbulDate();
      const q = developer ? new URLSearchParams(window.location.search) : null;
      const pid = q?.get("ozel-gun");
      const pday = pid ? specialDayById(pid) : null;
      if (pday) {
        setNow({ day: pday, years: yearsSince(pday, t.year), year: t.year, preview: true, moment: pday.id === "10-kasim" && q!.has("an") });
        return;
      }
      const day = specialDayOn(t.month, t.day);
      setNow(day ? { day, years: yearsSince(day, t.year), year: t.year, preview: false, moment: isNineOFive(t) } : null);
    };
    read();
    const id = window.setInterval(read, 20_000);
    return () => window.clearInterval(id);
  }, [developer, path]);

  return now;
}
