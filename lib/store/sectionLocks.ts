"use client";

import { useEffect, useState } from "react";
import { supabase } from "./remote";
import { parseSectionLocks, type SectionLocks } from "@/lib/locks";

const CACHE = "mimo.sectionLocks";

function cached(): SectionLocks {
  try {
    return parseSectionLocks(JSON.parse(localStorage.getItem(CACHE) || "{}"));
  } catch {
    return {};
  }
}

/** Menu sections a developer has locked. Follows changes live and on focus. */
export function useSectionLocks(): SectionLocks {
  const [locks, setLocks] = useState<SectionLocks>({});

  useEffect(() => {
    setLocks(cached());
    const sb = supabase();
    if (!sb) return;
    let live = true;
    const remember = (value: unknown) => {
      if (!live) return;
      const next = parseSectionLocks(value);
      setLocks(next);
      try {
        localStorage.setItem(CACHE, JSON.stringify(next));
      } catch {
        /* private mode */
      }
    };
    let at = 0;
    const load = async () => {
      at = Date.now();
      const { data, error } = await sb.from("app_flags").select("value").eq("key", "module_locks").maybeSingle();
      if (!error) remember(data?.value ?? {});
    };
    void load();
    const onFocus = () => void (Date.now() - at > 5 * 60_000 && load());
    window.addEventListener("focus", onFocus);
    // Each user of this hook needs its own channel: the client refuses a second
    // subscriber on a channel name that is already joined.
    const channel = sb
      .channel(`mimo-section-locks-${Math.random().toString(36).slice(2, 10)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "app_flags", filter: "key=eq.module_locks" }, (payload) => {
        const v = (payload.new as { value?: unknown } | null)?.value;
        if (v !== undefined) remember(v);
      })
      .subscribe((status) => {
        // After a lost connection; the first time it was just read.
        if (status === "SUBSCRIBED" && Date.now() - at > 10_000) void load();
      });
    return () => {
      live = false;
      window.removeEventListener("focus", onFocus);
      void sb.removeChannel(channel);
    };
  }, []);

  return locks;
}
