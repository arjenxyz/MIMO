"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { istanbulDate, specialDayById, yearsSince, type SpecialDay } from "@/lib/specialDays";
import { DayWindow } from "./SpecialDayModal";
import { RESPECT_EVENT, RESPECT_SECONDS } from "./RespectMinute";

/** Only what arrives while the page is open counts; a late or replayed message is ignored. */
const FRESH_MS = 30_000;

/**
 * Listens for a national day's window that the developer sends to everyone. Only pages that are open
 * at that moment get it: nothing is stored for later visits.
 */
export function DayBroadcast() {
  const [shown, setShown] = useState<SpecialDay | null>(null);

  useEffect(() => {
    let sb: ReturnType<typeof createClient>;
    try {
      sb = createClient();
    } catch {
      return;
    }
    const channel = sb
      .channel("day-broadcasts")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "day_broadcasts" }, (msg) => {
        const row = msg.new as { day_id?: string; moment?: boolean; sent_at?: string };
        const sent = row.sent_at ? Date.parse(row.sent_at) : 0;
        if (!sent || Math.abs(Date.now() - sent) > FRESH_MS) return;
        if (row.moment) {
          const left = Math.max(5, RESPECT_SECONDS - Math.round((Date.now() - sent) / 1000));
          window.dispatchEvent(new CustomEvent(RESPECT_EVENT, { detail: left }));
          return;
        }
        const day = row.day_id ? specialDayById(row.day_id) : null;
        if (day) setShown(day);
      })
      .subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, []);

  if (!shown) return null;
  const year = istanbulDate().year;
  return <DayWindow day={shown} year={year} years={yearsSince(shown, year)} onClose={() => setShown(null)} />;
}
