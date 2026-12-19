"use client";

import { useEffect, useState } from "react";
import { LOCK_LABEL, LOCK_REASONS, type LockReason } from "@/lib/locks";
import { NO_FILL } from "@/lib/noFill";

export function ago(iso: string | null | undefined) {
  if (!iso) return "never";
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 60) return `${d} ${d === 1 ? "day" : "days"} ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function clock(iso: string) {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

export function day(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function ModuleHeader({ title, lead, action }: { title: string; lead?: string; action?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="headword text-[30px] leading-tight md:text-[34px]">{title}</h1>
        {lead && <p className="mt-1 max-w-[60ch] text-[15px] text-mute">{lead}</p>}
      </div>
      {action}
    </header>
  );
}

export function Panel({ title, children, aside, delay = 0 }: { title: string; children: React.ReactNode; aside?: React.ReactNode; delay?: number }) {
  return (
    <section className="rise card p-5" style={{ animationDelay: `${delay}ms` }}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">{title}</h2>
        {aside && <span className="text-[13px] text-mute">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

export function Tile({ value, label, tone = "", delay = 0 }: { value: React.ReactNode; label: string; tone?: string; delay?: number }) {
  return (
    <div className="rise card p-4" style={{ animationDelay: `${delay}ms` }}>
      <p className={`headword text-[30px] leading-none tabular-nums ${tone}`}>{value}</p>
      <p className="mt-1.5 text-[13px] text-mute">{label}</p>
    </div>
  );
}

export function Switch({ on, label, busy, onClick, tone = "bg-co" }: { on: boolean; label: string; busy?: boolean; onClick: () => void; tone?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={busy}
      onClick={onClick}
      className={`tap relative h-8 w-14 shrink-0 rounded-full transition-colors disabled:opacity-60 ${on ? tone : "bg-line"}`}
    >
      <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? "left-7" : "left-1"}`} />
    </button>
  );
}

export function ErrorNote({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="pop rounded-xl bg-badbg px-4 py-3 text-[14px] text-bad">
      {children}
    </p>
  );
}

/** Pick why something is locked, with an optional note learners also see. */
export function LockForm({
  busy,
  initialReason = "updating",
  initialNote = "",
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  busy: boolean;
  initialReason?: LockReason;
  initialNote?: string;
  confirmLabel: string;
  onConfirm: (reason: LockReason, note: string) => void;
  onCancel: () => void;
}) {
  const [reason, setReason] = useState<LockReason>(initialReason);
  const [note, setNote] = useState(initialNote);
  return (
    <div className="pop flex flex-col gap-3">
      <fieldset className="flex flex-col gap-2">
        <legend className="label mb-2">Reason learners see</legend>
        <div className="flex flex-wrap gap-2">
          {LOCK_REASONS.map((r) => (
            <label
              key={r}
              className={`tap cursor-pointer rounded-full border px-3 py-1.5 text-[14px] font-medium transition-colors ${
                reason === r ? "border-co bg-co/10 text-co" : "border-line text-ink hover:bg-soft"
              }`}
            >
              <input type="radio" name="lock-reason" value={r} checked={reason === r} onChange={() => setReason(r)} className="sr-only" />
              {LOCK_LABEL[r]}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex flex-col gap-1.5">
        <span className="label">Note for learners{reason === "other" ? "" : " (optional)"}</span>
        <textarea {...NO_FILL}
          value={note}
          onChange={(e) => setNote(e.target.value.slice(0, 280))}
          rows={2}
          placeholder="For example: New example sentences are being added."
          className="input min-h-[72px] resize-none py-3"
        />
      </label>
      <div className="flex gap-2">
        <button type="button" disabled={busy || (reason === "other" && !note.trim())} onClick={() => onConfirm(reason, note.trim())} className="press btn btn-primary flex-1">
          {busy ? "Saving…" : confirmLabel}
        </button>
        <button type="button" disabled={busy} onClick={onCancel} className="btn btn-ghost">
          Cancel
        </button>
      </div>
    </div>
  );
}

/** Re-render every minute, so "5 min ago" stays true. */
export function useMinuteTick() {
  const [, set] = useState(0);
  useEffect(() => {
    const t = setInterval(() => set((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);
}
