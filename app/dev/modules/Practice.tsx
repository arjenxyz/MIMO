"use client";

import Link from "next/link";
import { useState } from "react";
import * as remote from "@/lib/store/remote";
import { Icon } from "../../ui/Icon";
import { ErrorNote, ModuleHeader, Panel, Switch, Tile, ago } from "../ui";

export function Practice({ status, reload }: { status: remote.DevStatus; reload: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const open = status.practice_open;
  const days = status.det.by_day;
  const max = Math.max(1, ...days.map((d) => d.read + d.listen));

  async function toggle() {
    setBusy(true);
    setErr(null);
    try {
      await remote.setPracticeOpen(!open);
      await reload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not change it.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <ModuleHeader title="Practice" lead="Reading passages and listening sentences, and who can see them." />
      <ErrorNote>{err}</ErrorNote>

      <section className={`rise relative overflow-hidden rounded-3xl p-5 ${open ? "bg-okbg text-ok" : "bg-co text-white dark:text-paper"}`}>
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[14px]">Practice section</p>
            <p className="font-serif text-[26px] font-bold leading-tight">{open ? "Open to everyone" : "Closed"}</p>
            <p className="mt-1 text-[14px]">{open ? "Everyone sees the passages." : "Only you see them; others can try the examples."}</p>
          </div>
          <Switch on={open} label="Practice open to everyone" busy={busy} tone={open ? "bg-ok" : "bg-white/30"} onClick={() => void toggle()} />
        </div>
        <Link href="/practice" className="mt-4 inline-flex items-center gap-1 text-[14px] font-semibold underline-offset-2 hover:underline">
          Go to Practice <Icon name="arrow" size={16} />
        </Link>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile value={status.det.passages} label="reading passages" delay={40} />
        <Tile value={status.det.sentences} label="listening sentences" delay={80} />
        <Tile value={status.det.today} label="added today" tone={status.det.today ? "text-ok" : ""} delay={120} />
        <Tile value={ago(status.det.last_added)} label="last added" delay={160} />
      </div>

      <Panel title="Last 14 days" aside="passages and sentences added" delay={200}>
        <div className="flex h-32 items-end gap-1.5" role="img" aria-label={days.map((d) => `${d.day}: ${d.read} passages, ${d.listen} sentences`).join("; ")}>
          {days.map((d, i) => (
            <div key={d.day} className="flex h-full flex-1 flex-col justify-end">
              <span className="mb-1 text-center text-[11px] tabular-nums text-mute">{d.read + d.listen || ""}</span>
              <div className="fill-y w-full rounded-t-sm bg-hl" style={{ height: `${(d.listen / max) * 100}%`, animationDelay: `${i * 30}ms` }} />
              <div className="fill-y w-full bg-co" style={{ height: `${(d.read / max) * 100}%`, borderRadius: d.listen ? 0 : "2px 2px 0 0", animationDelay: `${i * 30}ms` }} />
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-1.5">
          {days.map((d, i) => (
            <span key={d.day} className="flex-1 text-center text-[10px] text-mute">{i % 2 === 1 ? new Date(`${d.day}T12:00:00`).getDate() : ""}</span>
          ))}
        </div>
        <div className="mt-3 flex gap-4 text-[13px] text-mute">
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-co" />Reading</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-hl" />Listening</span>
        </div>
      </Panel>

      <Panel title="Recently added" delay={240}>
        <ul className="flex flex-col gap-2">
          {status.det.recent.map((d) => (
            <li key={d.id} className="rounded-xl bg-soft px-3 py-2">
              <p className="text-[12px] text-mute">
                {d.kind === "read_complete" ? "Reading" : "Listening"} · {d.set_date ?? "no date"}{d.topic ? ` · ${d.topic}` : ""}
              </p>
              {d.title && <p className="font-semibold">{d.title}</p>}
              <p className="line-clamp-2 text-[14px] text-ink/80">{d.body.replace(/\[\[([^:\]]+):\d+\]\]/g, "$1")}</p>
            </li>
          ))}
          {!status.det.recent.length && <p className="text-[14px] text-mute">Nothing yet.</p>}
        </ul>
      </Panel>
    </div>
  );
}
