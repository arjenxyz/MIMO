"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { istanbulDate, specialDayById, yearsSince, type SpecialDay } from "@/lib/specialDays";
import { DayWindow } from "./SpecialDayModal";
import { RESPECT_END_EVENT, RESPECT_EVENT, RESPECT_SECONDS } from "./RespectMinute";

/** Only what arrives while the page is open counts; a late or replayed message is ignored. */
const FRESH_MS = 30_000;

/**
 * Listens for a national day's window that the developer sends to everyone. Only pages that are open
 * at that moment get it: nothing is stored for later visits.
 */
export function DayBroadcast() {
  const [shown, setShown] = useState<SpecialDay | null>(null);
  // A check that the line works: pages opened with ?yayin-testi show when a test message arrives. Nobody else sees it.
  const [ping, setPing] = useState<string | null>(null);

  useEffect(() => {
    let sb: ReturnType<typeof createClient>;
    try {
      sb = createClient();
    } catch {
      return;
    }
    const channel = sb
      .channel(`day-broadcasts-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "day_broadcasts" }, (msg) => {
        const row = msg.new as { day_id?: string; moment?: boolean; sent_at?: string };
        const sent = row.sent_at ? Date.parse(row.sent_at) : 0;
        if (row.day_id === "ping") {
          if (new URLSearchParams(window.location.search).has("yayin-testi")) setPing(new Date().toLocaleTimeString("en-GB"));
          return;
        }
        if (!sent || Math.abs(Date.now() - sent) > FRESH_MS) return;
        if (row.day_id === "close") {
          setShown(null);
          window.dispatchEvent(new Event(RESPECT_END_EVENT));
          return;
        }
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

  if (!shown)
    return ping ? (
      <p role="status" className="fixed bottom-3 left-3 z-[90] rounded-xl border border-line bg-paper px-3 py-2 text-[13px] text-ink shadow-sm">
        Broadcast test received at {ping}
      </p>
    ) : null;
  const year = istanbulDate().year;
  return <DayWindow day={shown} year={year} years={yearsSince(shown, year)} onClose={() => setShown(null)} />;
}
