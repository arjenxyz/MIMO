"use client";

import type * as remote from "@/lib/store/remote";
import { ModuleHeader, Panel, ago, clock } from "../ui";

const KIND: Record<string, string> = {
  word: "Word",
  det_read: "Reading passage",
  det_listen: "Listening sentence",
  examples: "Example sentence",
};
const STATUS = [
  { id: "queued", label: "Queued", cls: "bg-soft text-ink" },
  { id: "running", label: "Running", cls: "bg-co/15 text-co" },
  { id: "done", label: "Done", cls: "bg-okbg text-ok" },
  { id: "review", label: "In review", cls: "bg-warnbg text-warn" },
  { id: "failed", label: "Failed", cls: "bg-badbg text-bad" },
] as const;
const NOTE: Record<string, string> = { "daily quota reached": "Daily limit reached" };
const DAILY_CALLS = 150;

export function Production({ status }: { status: remote.DevStatus }) {
  const kinds = [...new Set(status.jobs.map((j) => j.kind))];
  const jobCount = (k: string, s: string) => status.jobs.find((j) => j.kind === k && j.status === s)?.n ?? 0;
  const lastRun = status.runs[0];
  const callsPct = Math.min(100, Math.round((status.calls_today / DAILY_CALLS) * 100));
  const levels = ["a1", "a2", "b1", "b2"].map((lv) => {
    const list = status.packs.filter((p) => p.id.startsWith(`ox3000-${lv}-`));
    return { lv: lv.toUpperCase(), packs: list.length, listed: list.reduce((n, p) => n + p.listed, 0), senses: list.reduce((n, p) => n + p.senses, 0) };
  });

  return (
    <div className="flex flex-col gap-4">
      <ModuleHeader title="Content production" lead="The jobs that write meanings, examples and practice text, and how far each word level is." />

      <Panel title="Runs" aside={`last job ${ago(status.last_work)}`} delay={40}>
        <div className="flex items-baseline justify-between text-[14px]">
          <span>Model calls today</span>
          <span className="tabular-nums text-mute">{status.calls_today} / {DAILY_CALLS}</span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-soft">
          <div className={`fill-x h-full rounded-full ${callsPct >= 100 ? "bg-warn" : "bg-co"}`} style={{ width: `${callsPct}%` }} />
        </div>
        <p className="mt-2 text-[13px] text-mute">
          {status.runs_today} {status.runs_today === 1 ? "run" : "runs"} today{lastRun ? ` · last at ${clock(lastRun.started_at)}` : ""}
        </p>
        <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
          {status.runs.slice(0, 8).map((r) => (
            <li key={r.id} className="flex items-center gap-3 px-3 py-2 text-[14px]">
              <span className={`h-2 w-2 shrink-0 rounded-full ${r.jobs_failed ? "bg-bad" : r.jobs_done ? "bg-ok" : "bg-line"}`} aria-hidden />
              <span className="w-12 shrink-0 tabular-nums">{clock(r.started_at)}</span>
              <span className="min-w-0 flex-1 truncate text-mute">
                {r.note ? NOTE[r.note] ?? r.note : `${r.jobs_done} done${r.jobs_failed ? `, ${r.jobs_failed} failed` : ""}`}
              </span>
              <span className="shrink-0 tabular-nums text-mute">{r.model_calls} calls</span>
            </li>
          ))}
          {!status.runs.length && <li className="px-3 py-3 text-[14px] text-mute">No runs yet.</li>}
        </ul>
      </Panel>

      <Panel title="Queue" delay={80}>
        <div className="flex flex-col gap-3">
          {kinds.map((k) => {
            const total = STATUS.reduce((n, s) => n + jobCount(k, s.id), 0);
            return (
              <div key={k}>
                <div className="flex items-baseline justify-between text-[14px]">
                  <span className="font-semibold">{KIND[k] ?? k}</span>
                  <span className="tabular-nums text-mute">{total}</span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {STATUS.filter((s) => jobCount(k, s.id)).map((s) => (
                    <span key={s.id} className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${s.cls}`}>
                      {s.label} {jobCount(k, s.id)}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
          {!kinds.length && <p className="text-[14px] text-mute">The queue is empty.</p>}
        </div>
      </Panel>

      {status.failures.length > 0 && (
        <Panel title="Recent failures" aside={`${status.failures.length} ${status.failures.length === 1 ? "entry" : "entries"}`} delay={120}>
          <ul className="flex flex-col gap-2">
            {status.failures.map((f, i) => (
              <li key={`${f.kind}-${f.key}-${i}`} className="rounded-xl bg-badbg px-3 py-2 text-[13px] text-bad">
                <p className="font-semibold">
                  {KIND[f.kind] ?? f.kind} · {f.key} · try {f.attempts} · {ago(f.updated_at)}
                </p>
                <p className="mt-0.5 break-words">{f.error}</p>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel title="Words by level" aside={`${status.words.live} of ${status.words.listed} words live`} delay={160}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {levels.map((l) => (
            <div key={l.lv} className="rounded-xl bg-soft px-2 py-2.5 text-center">
              <p className="font-bold">{l.lv}</p>
              <p className="text-[12px] text-mute">{l.packs} packs</p>
              <p className="text-[12px] tabular-nums text-mute">{l.listed} words</p>
              <p className="text-[12px] tabular-nums text-mute">{l.senses} meanings</p>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-mute">
          <span>Word requests waiting: {status.words.requests}</span>
          <span>Problem reports in 7 days: {status.words.reports}</span>
        </div>
      </Panel>
    </div>
  );
}
