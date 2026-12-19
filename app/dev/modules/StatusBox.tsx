"use client";

import { useCallback, useEffect, useState } from "react";
import * as remote from "@/lib/store/remote";
import { Icon } from "../../ui/Icon";
import { ago, clock, day } from "../ui";

/** The daily database check that keeps Supabase awake: the last result and a button to run it now. */
export function StatusBox() {
  const [rows, setRows] = useState<remote.Heartbeat[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setRows(await remote.devHeartbeat(7));
    } catch {
      setErr("The checks couldn’t be read.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function checkNow() {
    setBusy(true);
    setErr(null);
    try {
      const r = await remote.runHeartbeat();
      if (!r.saved) setErr("The check ran but wasn’t saved. Is SUPABASE_SECRET_KEY set on Vercel?");
      else if (r.discord === null) setErr("Saved. Discord got nothing: DISCORD_WEBHOOK_URL isn’t set on Vercel.");
      else if (r.discord < 200 || r.discord >= 300) setErr(`Saved. Discord answered ${r.discord || "nothing"}.`);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "The check failed.");
    } finally {
      setBusy(false);
    }
  }

  const last = rows?.[0];
  const quiet = last ? Date.now() - Date.parse(last.checked_at) > 36 * 3600000 : false;
  const tone = !last ? "bg-soft text-mute" : !last.ok ? "bg-badbg text-bad" : quiet ? "bg-warnbg text-warn" : "bg-okbg text-ok";
  const state = !rows ? "…" : !last ? "No check yet" : !last.ok ? "Down" : quiet ? "Late" : "Up";

  return (
    <section className="rise card p-5" aria-labelledby="status-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className={`rounded-lg px-2.5 py-1 text-[14px] font-semibold ${tone}`}>{state}</span>
          <div className="min-w-0">
            <h2 id="status-title" className="font-semibold">
              Status
            </h2>
            <p className="text-[13px] text-mute">
              {last
                ? `Last check ${ago(last.checked_at)} · ${day(last.checked_at)} ${clock(last.checked_at)}${last.ms !== null ? ` · ${last.ms} ms` : ""} · ${
                    last.source === "manual" ? "by hand" : "daily"
                  } · Discord ${last.discord && last.discord >= 200 && last.discord < 300 ? "sent" : "not sent"}`
                : "A check runs every day at 09:00 (Türkiye) and keeps the database awake."}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void checkNow()}
          disabled={busy}
          className="tap press inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-line px-3 text-[14px] font-medium hover:bg-soft disabled:opacity-50"
        >
          <Icon name="refresh" size={16} className={busy ? "animate-spin" : ""} /> {busy ? "Checking…" : "Check now"}
        </button>
      </div>
      {last && !last.ok && last.error && <p className="mt-3 rounded-lg bg-badbg p-3 text-[13.5px] text-bad">{last.error}</p>}
      {rows && rows.length > 1 && (
        <ol className="mt-3 flex gap-1.5" aria-label="Last checks, newest first">
          {rows.map((r) => (
            <li
              key={r.id}
              title={`${day(r.checked_at)} ${clock(r.checked_at)} · ${r.ok ? "OK" : "Error"}`}
              className={`h-2.5 flex-1 rounded-full ${r.ok ? "bg-ok" : "bg-bad"}`}
            />
          ))}
        </ol>
      )}
      {err && (
        <p className="mt-3 text-[13.5px] text-bad" role="alert">
          {err}
        </p>
      )}
    </section>
  );
}
