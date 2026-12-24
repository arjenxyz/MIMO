"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { Icon } from "../../ui/Icon";
import { Switch } from "../../ui/SettingsParts";

export const input = "min-h-[46px] w-full rounded-xl border border-line bg-[rgb(247_248_252)] px-3 text-[15.5px] outline-none transition-colors focus:border-co focus:bg-paper";
const base = "tap inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 text-[14.5px] font-semibold disabled:opacity-45";
export const btn = { main: `${base} bg-co text-white`, soft: `${base} bg-soft hover:bg-line`, bad: `${base} bg-badbg text-bad` };

/** Unsaved changes: the sheet asks before it leaves a page, and the bar shakes when it can't. */
export const Guard = createContext<{ setDirty: (on: boolean) => void; shake: number; leave: (run: () => void) => void }>({ setDirty: () => {}, shake: 0, leave: (run) => run() });

export function Page({ title, lead, back, action, children }: { title: string; lead?: React.ReactNode; back?: { label: string; onClick: () => void }; action?: React.ReactNode; children: React.ReactNode }) {
  const { leave } = useContext(Guard);
  return (
    <div>
      {back && (
        <button type="button" onClick={() => leave(back.onClick)} className="tap -ml-2 mb-1 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2 text-[14.5px] font-semibold text-mute hover:text-ink">
          <Icon name="back" size={16} /> {back.label}
        </button>
      )}
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-[260px]">
          <h2 className="headword break-words text-[26px] leading-tight md:text-[30px]">{title}</h2>
          {lead && <p className="mt-1 max-w-[56ch] text-[15px] leading-snug text-mute">{lead}</p>}
        </div>
        {action}
      </div>
      <div className="mt-6">{children}</div>
    </div>
  );
}

/** One part of a page, with a thin line above it. */
export function Block({ title, note, children, aside }: { title?: string; note?: React.ReactNode; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="border-t border-line py-6 first:border-0 first:pt-0" aria-label={title}>
      {title && (
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-show text-[18px] font-bold leading-tight">{title}</h3>
            {note && <p className="mt-0.5 text-[14px] leading-snug text-mute">{note}</p>}
          </div>
          {aside && <span className="shrink-0 text-[14px] tabular-nums text-mute">{aside}</span>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Toggle({ title, note, on, onClick, disabled }: { title: string; note: React.ReactNode; on: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <p className="text-[16px] font-semibold leading-snug">{title}</p>
        <p className="mt-0.5 text-[14px] leading-snug text-mute">{note}</p>
      </div>
      <Switch on={on} label={title} onClick={onClick} disabled={disabled} />
    </div>
  );
}

export function Field({ label, note, children }: { label: string; note?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[14px] font-semibold">{label}</span>
      {children}
      {note && <span className="mt-1.5 block text-[13.5px] text-mute">{note}</span>}
    </label>
  );
}

export function Problem({ children }: { children: React.ReactNode }) {
  return children ? (
    <p role="alert" className="mb-4 rounded-xl bg-badbg px-4 py-3 text-[14.5px] text-bad">
      {children}
    </p>
  ) : null;
}

export function Empty({ icon, children }: { icon: Parameters<typeof Icon>[0]["name"]; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2.5 rounded-2xl bg-[rgb(247_248_252)] px-5 py-9 text-center">
      <Icon name={icon} size={26} className="text-co" />
      <p className="max-w-[40ch] text-[15px] leading-snug text-mute">{children}</p>
    </div>
  );
}

export function Face({ name, avatar, size = 38 }: { name: string; avatar?: string | null; size?: number }) {
  return avatar ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={avatar} alt="" width={size} height={size} referrerPolicy="no-referrer" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden="true" className="grid shrink-0 place-items-center rounded-full bg-co/15 font-semibold text-co" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

export function Search({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className="relative">
      <Icon name="search" size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mute" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={label} aria-label={label} autoComplete="off" className={`${input} pl-10`} />
    </div>
  );
}

/** Two small arrows that move a row. */
export function Arrows({ name, first, last, onMove }: { name: string; first: boolean; last: boolean; onMove: (by: number) => void }) {
  return (
    <span className="flex shrink-0">
      {([-1, 1] as const).map((by) => (
        <button key={by} type="button" disabled={by < 0 ? first : last} onClick={() => onMove(by)} aria-label={`Move ${name} ${by < 0 ? "up" : "down"}`} className="tap grid h-11 w-9 place-items-center rounded-lg text-mute hover:bg-soft hover:text-ink disabled:opacity-25">
          <Icon name="chevron" size={16} className={by < 0 ? "-rotate-90" : "rotate-90"} />
        </button>
      ))}
    </span>
  );
}

/** "You have changes" at the foot of the page, until they are saved or taken back. */
export function SaveBar({ dirty, can = true, onReset, onSave }: { dirty: boolean; can?: boolean; onReset: () => void; onSave: () => Promise<void> }) {
  const { setDirty, shake } = useContext(Guard);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setDirty(dirty);
    return () => setDirty(false);
  }, [dirty, setDirty]);
  if (!dirty) return null;
  return (
    <div className="pointer-events-none sticky bottom-3 z-10 mt-4 md:bottom-5">
      <div key={shake} role="status" className={`pointer-events-auto flex items-center gap-2 rounded-2xl py-2 pl-4 pr-2 text-white shadow-[0_8px_28px_rgb(var(--ink)/0.28)] ${shake ? "dock-shake bg-bad" : "rise bg-[#15171e]"}`}>
        <p className="min-w-0 flex-1 text-[14.5px] font-medium leading-snug">{shake ? "Save or reset first." : "You have changes."}</p>
        <button type="button" disabled={busy} onClick={onReset} className="tap min-h-[42px] rounded-xl px-3 text-[14.5px] font-semibold hover:bg-white/10">
          Reset
        </button>
        <button
          type="button"
          disabled={busy || !can}
          onClick={() => {
            setBusy(true);
            void onSave().finally(() => setBusy(false));
          }}
          className="tap min-h-[42px] rounded-xl bg-hl px-4 text-[14.5px] font-bold text-[#15171e] disabled:opacity-50"
        >
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
    </div>
  );
}
