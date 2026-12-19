"use client";

import { useEffect, useMemo, useState } from "react";
import * as admin from "@/lib/admin";
import { KIND_LABEL, STATUS_LABEL, type FeedbackItem, type FeedbackStatus } from "@/lib/feedback";
import { Icon } from "../../ui/Icon";
import { ErrorNote, ModuleHeader, ago, day } from "../ui";
import { NO_FILL } from "@/lib/noFill";

const FILTERS = [
  { id: "new", label: "New" },
  { id: "reviewing", label: "Reviewing" },
  { id: "resolved", label: "Resolved" },
  { id: "all", label: "All" },
] as const;
type Filter = (typeof FILTERS)[number]["id"];

const KIND_TONE: Record<FeedbackItem["kind"], string> = {
  bug: "bg-badbg text-bad",
  idea: "bg-okbg text-ok",
  word: "bg-warnbg text-warn",
  other: "bg-soft text-ink",
};
const STATUS_TONE: Record<FeedbackStatus, string> = { new: "bg-co text-white", reviewing: "bg-warnbg text-warn", resolved: "bg-okbg text-ok" };

/** A short name for a browser string, so a card shows "Chrome on Android", not the whole user agent. */
function browserName(ua?: string) {
  if (!ua) return null;
  const b = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : "Browser";
  const os = /Android/.test(ua)
    ? "Android"
    : /iPhone|iPad/.test(ua)
      ? "iOS"
      : /Windows/.test(ua)
        ? "Windows"
        : /Mac OS X/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : null;
  return os ? `${b} on ${os}` : b;
}

export function Reports({
  items,
  error,
  onChange,
  notify,
  onNotify,
}: {
  items: FeedbackItem[] | null;
  error: string | null;
  onChange: (item: FeedbackItem) => void;
  notify: NotificationPermission | "unsupported";
  onNotify: () => void;
}) {
  const [filter, setFilter] = useState<Filter>("new");
  const counts = useMemo(() => {
    const c: Record<Filter, number> = { new: 0, reviewing: 0, resolved: 0, all: 0 };
    for (const f of items ?? []) {
      c[f.status] += 1;
      c.all += 1;
    }
    return c;
  }, [items]);
  const list = useMemo(() => (items ?? []).filter((f) => filter === "all" || f.status === filter), [items, filter]);

  return (
    <div className="flex flex-col gap-4">
      <ModuleHeader title="Reports" lead="Bugs, ideas and word reports that learners send from the app. New ones show up here as they arrive." />

      {notify !== "granted" && notify !== "unsupported" && (
        <div className="rise card flex flex-wrap items-center gap-3 p-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-soft">
            <Icon name="flag" size={19} />
          </span>
          <p className="min-w-0 flex-1 text-[14.5px]">
            {notify === "denied"
              ? "This browser blocks notifications from MIMO. Allow them in the site settings to hear about new reports while this panel is open."
              : "Get a notification on this computer when a new report comes in while this panel is open."}
          </p>
          {notify === "default" && (
            <button type="button" onClick={onNotify} className="tap btn btn-primary min-h-[40px] px-4 text-[14px]">
              Notify me
            </button>
          )}
        </div>
      )}

      <div role="tablist" aria-label="Filter reports" className="flex gap-1 overflow-x-auto rounded-xl bg-soft p-1 [scrollbar-width:none]">
        {FILTERS.map((f) => {
          const on = f.id === filter;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setFilter(f.id)}
              className={`tap flex min-h-[38px] flex-1 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 text-[14px] font-medium transition-colors ${
                on ? "bg-paper text-ink shadow-sm" : "text-mute hover:text-ink"
              }`}
            >
              {f.label}
              <span className={`rounded-md px-1.5 text-[12px] tabular-nums ${f.id === "new" && counts.new ? "bg-co text-white" : "text-mute"}`}>
                {counts[f.id]}
              </span>
            </button>
          );
        })}
      </div>

      <ErrorNote>{error}</ErrorNote>

      {!items && !error ? (
        <p className="py-10 text-center text-mute">Loading reports…</p>
      ) : items && list.length === 0 ? (
        <div className="card flex flex-col items-center gap-1 px-6 py-12 text-center">
          <p className="font-hand text-[22px] text-co">all clear ✦</p>
          <p className="text-[14.5px] text-mute">
            {filter === "new" ? "No new reports. Nice." : `Nothing under ${FILTERS.find((f) => f.id === filter)?.label}.`}
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((f, i) => (
            <ReportCard key={f.id} item={f} delay={Math.min(i, 8) * 40} onChange={onChange} />
          ))}
        </ul>
      )}
    </div>
  );
}

function ReportCard({ item, delay, onChange }: { item: FeedbackItem; delay: number; onChange: (item: FeedbackItem) => void }) {
  const [busy, setBusy] = useState<FeedbackStatus | "note" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState(item.dev_note ?? "");
  const [openNote, setOpenNote] = useState(false);
  useEffect(() => setNote(item.dev_note ?? ""), [item.dev_note]);

  async function set(status: FeedbackStatus, withNote = false) {
    setBusy(withNote ? "note" : status);
    setErr(null);
    try {
      await admin.setFeedback(item.id, status, withNote ? note : undefined);
      onChange({ ...item, status, dev_note: withNote && note.trim() ? note.trim() : item.dev_note, updated_at: new Date().toISOString() });
      if (withNote) setOpenNote(false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy(null);
    }
  }

  const c = item.context ?? {};
  // A word report keeps the meaning's id in target; its word is easier to read.
  const what = item.source === "entry_report" ? (item.lemma ?? item.target) : item.target;
  const device = [c.screen, browserName(c.browser), c.version ? `v${c.version}` : null, c.language].filter(Boolean).join(" · ");

  return (
    <li className={`rise card p-4 sm:p-5 ${item.status === "new" ? "ring-2 ring-co/25" : ""}`} style={{ animationDelay: `${delay}ms` }}>
      <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
        <span className={`rounded-md px-2 py-0.5 font-semibold ${KIND_TONE[item.kind]}`}>{KIND_LABEL[item.kind]}</span>
        <span className={`rounded-md px-2 py-0.5 font-medium ${STATUS_TONE[item.status]}`}>{STATUS_LABEL[item.status]}</span>
        {item.source === "entry_report" && <span className="text-mute">from the word report button</span>}
        <span className="ml-auto text-mute" title={day(item.created_at)}>
          {ago(item.created_at)}
        </span>
      </div>

      <p className="mt-3 whitespace-pre-wrap break-words text-[15.5px] leading-relaxed">{item.message}</p>

      <dl className="mt-3 grid gap-x-4 gap-y-1 text-[13.5px] sm:grid-cols-[auto_minmax(0,1fr)]">
        {what && (
          <>
            <dt className="text-mute">Word or pack</dt>
            <dd className="break-words font-medium">{what}</dd>
          </>
        )}
        {c.field && (
          <>
            <dt className="text-mute">Part</dt>
            <dd>{c.field}</dd>
          </>
        )}
        {item.page && (
          <>
            <dt className="text-mute">Page</dt>
            <dd className="break-all">{item.page}</dd>
          </>
        )}
        <dt className="text-mute">From</dt>
        <dd className="break-all">{item.user_email ?? <span className="text-mute">a guest</span>}</dd>
        {device && (
          <>
            <dt className="text-mute">Device</dt>
            <dd className="break-words" title={c.browser}>
              {device}
            </dd>
          </>
        )}
      </dl>

      {item.dev_note && !openNote && (
        <p className="mt-3 rounded-xl bg-soft px-3 py-2 text-[13.5px]">
          <span className="font-hand text-[16px] text-co">your note: </span>
          {item.dev_note}
        </p>
      )}

      {openNote && (
        <div className="mt-3 flex flex-col gap-2">
          <label className="sr-only" htmlFor={`note-${item.id}`}>
            Note
          </label>
          <textarea {...NO_FILL}
            id={`note-${item.id}`}
            rows={2}
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="input py-2 text-[14px]"
            placeholder="What you found or did, for yourself"
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy !== null || !note.trim()}
              onClick={() => void set(item.status, true)}
              className="tap btn btn-primary min-h-[38px] px-3 text-[13.5px]"
            >
              {busy === "note" ? "Saving…" : "Save note"}
            </button>
            <button type="button" onClick={() => setOpenNote(false)} className="tap btn btn-ghost min-h-[38px] px-3 text-[13.5px]">
              Cancel
            </button>
          </div>
        </div>
      )}

      {err && (
        <div className="mt-3">
          <ErrorNote>{err}</ErrorNote>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
        {(["new", "reviewing", "resolved"] as const).map((s) => (
          <button
            key={s}
            type="button"
            disabled={busy !== null || item.status === s}
            onClick={() => void set(s)}
            aria-pressed={item.status === s}
            className={`tap inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-[13.5px] font-medium transition-colors disabled:cursor-default ${
              item.status === s ? STATUS_TONE[s] : "bg-soft text-ink hover:bg-line"
            }`}
          >
            {s === "resolved" && <Icon name="check" size={15} />}
            {busy === s ? "…" : STATUS_LABEL[s]}
          </button>
        ))}
        {!openNote && (
          <button
            type="button"
            onClick={() => setOpenNote(true)}
            className="tap ml-auto inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 text-[13.5px] text-mute hover:text-ink"
          >
            <Icon name="edit" size={15} /> {item.dev_note ? "Edit note" : "Add note"}
          </button>
        )}
      </div>
    </li>
  );
}
