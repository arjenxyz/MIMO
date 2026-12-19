"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import * as remote from "@/lib/store/remote";
import { Icon } from "../../ui/Icon";
import { useAppStatus } from "../../ui/AppGate";
import { ModuleHeader, Switch, clock } from "../ui";
import { NO_FILL } from "@/lib/noFill";

/** Maintenance switch: on shows everyone else the maintenance page, with an optional note. */
export function Maintenance() {
  const { maintenance, setMaintenanceLocal, check } = useAppStatus();
  const [confirming, setConfirming] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const on = maintenance.on;

  // The panel reads the switch straight from the database, not only the polled copy.
  useEffect(() => {
    remote.maintenanceState().then(setMaintenanceLocal).catch(() => {});
  }, [setMaintenanceLocal]);

  async function set(next: boolean) {
    setBusy(true);
    setErr(null);
    try {
      setMaintenanceLocal(await remote.setMaintenance(next, next ? note : undefined));
      setConfirming(false);
      setNote("");
      void check();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not change it.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <ModuleHeader title="Maintenance" lead="Close MIMO for everyone but you while you work on it, and look at the maintenance and update screens." />
      <section className={`rise relative overflow-hidden rounded-3xl border p-5 ${on ? "border-warn/40 bg-warnbg" : "border-line bg-paper"}`}>
        <div className="relative flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className={`inline-flex items-center gap-1.5 text-[14px] ${on ? "text-warn" : "text-mute"}`}>
              {on && <span className="pulse-dot h-2 w-2 rounded-full bg-warn" aria-hidden />}
              Maintenance mode
            </p>
            <p className={`font-serif text-[26px] font-bold leading-tight ${on ? "text-warn" : ""}`}>{on ? "On" : "Off"}</p>
            <p className="mt-1 text-[14px] text-mute">
              {on
                ? `Others see the maintenance page${maintenance.since ? ` · since ${clock(maintenance.since)}` : ""}. You can still use the site.`
                : "When it's on, everyone but you sees the maintenance page; open pages switch within a minute."}
            </p>
          </div>
          <Switch on={on} label="Maintenance mode" busy={busy} tone="bg-warn" onClick={() => (on ? void set(false) : setConfirming((c) => !c))} />
        </div>
        {on && maintenance.message && (
          <p className="relative mt-3 rounded-xl bg-paper/70 px-3 py-2 text-[14px]">
            <span className="text-mute">Note: </span>
            {maintenance.message}
          </p>
        )}
        {!on && confirming && (
          <div className="pop relative mt-4 flex flex-col gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="label">Note for learners (optional)</span>
              <textarea {...NO_FILL}
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, 280))}
                rows={2}
                placeholder="For example: New packs are on the way. Back in 20 minutes."
                className="input min-h-[72px] resize-none py-3"
              />
            </label>
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={() => void set(true)} className="press btn flex-1 bg-warn text-paper hover:brightness-95">
                {busy ? "Turning on…" : "Start maintenance"}
              </button>
              <button type="button" disabled={busy} onClick={() => setConfirming(false)} className="btn btn-ghost">
                Cancel
              </button>
            </div>
          </div>
        )}
        {err && <p className="relative mt-3 rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad">{err}</p>}
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link href="/?bakim-onizleme" className="rise press card flex items-center justify-between gap-3 p-4 hover:bg-soft" style={{ animationDelay: "60ms" }}>
          <span>
            <span className="block font-semibold">Preview the maintenance page</span>
            <span className="block text-[13px] text-mute">Only you see it; nothing turns on.</span>
          </span>
          <Icon name="arrow" size={18} className="shrink-0 text-mute" />
        </Link>
        <Link href="/?guncelleme-onizleme" className="rise press card flex items-center justify-between gap-3 p-4 hover:bg-soft" style={{ animationDelay: "100ms" }}>
          <span>
            <span className="block font-semibold">Preview the update window</span>
            <span className="block text-[13px] text-mute">Shows what learners see after a new version.</span>
          </span>
          <Icon name="arrow" size={18} className="shrink-0 text-mute" />
        </Link>
      </div>
    </div>
  );
}
