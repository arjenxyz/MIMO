"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { dateLabel, SPECIAL_DAYS, specialDayById } from "@/lib/specialDays";
import { Emblem } from "@/app/ui/special/Emblem";
import { ConfirmModal } from "@/app/ui/Modal";

type Send = { day: string; moment: boolean; close?: boolean };
type LogRow = { id: number; day_id: string; moment: boolean; sent_email: string | null; sent_at: string };

/** Look at each national day, or show it right now on every open MIMO page. */
export function SpecialDays() {
  const [ask, setAsk] = useState<Send | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [log, setLog] = useState<LogRow[] | null>(null);

  const loadLog = useCallback(async () => {
    const { data } = await createClient().from("day_broadcast_log").select("id,day_id,moment,sent_email,sent_at").order("sent_at", { ascending: false }).limit(10);
    setLog((data as LogRow[] | null) ?? []);
  }, []);
  useEffect(() => {
    void loadLog();
  }, [loadLog]);

  async function send(s: Send) {
    setBusy(true);
    const sb = createClient();
    const { error } = s.close ? await sb.rpc("close_special_day_broadcast") : await sb.rpc("broadcast_special_day", { p_day: s.day, p_moment: s.moment });
    setBusy(false);
    setAsk(null);
    const wait = error?.message.match(/wait (\d+)/);
    setNote(
      error
        ? { ok: false, text: wait ? `One at a time: you can send again in ${wait[1]} seconds.` : error.message === "not allowed" ? "Only the developer account can send this." : `It didn’t go out: ${error.message}` }
        : {
            ok: true,
            text: s.close
              ? "Closed on every open page."
              : s.moment
                ? "The 09:05 minute went to every open page."
                : `${specialDayById(s.day)?.bar ?? s.day} went to every open page.`,
          },
    );
    void loadLog();
  }

  const asked = ask && !ask.close ? specialDayById(ask.day) : null;

  return (
    <section>
      <h2 className="text-[20px] font-semibold">National days</h2>
      <p className="mt-1 text-[14px] text-mute">
        On these days (Türkiye time) the top bar shows the day and its window opens once a day. <b className="text-ink">Preview</b> shows it only to
        you. <b className="text-ink">Send to everyone</b> opens it now on every page that is open; people who come later don’t get it.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-soft/50 px-4 py-3">
        <span className="min-w-0 flex-1 text-[14px] text-mute">Closes a sent window, and the 09:05 minute, on every open page now.</span>
        <button type="button" onClick={() => setAsk({ day: "close", moment: false, close: true })} className="tap btn btn-primary min-h-[40px] px-4 text-[14px]">
          Close for everyone
        </button>
      </div>

      {note && (
        <p role="status" className={`mt-3 rounded-xl px-3 py-2 text-[14px] ${note.ok ? "bg-okbg text-ok" : "bg-badbg text-bad"}`}>
          {note.text}
        </p>
      )}

      <ul className="mt-4 divide-y divide-line rounded-2xl border border-line">
        {SPECIAL_DAYS.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center gap-2 px-4 py-3">
            <Emblem kind={d.emblem} size={22} />
            <span className="min-w-0 flex-1">
              <span className="block font-medium">
                {dateLabel(d)} · {d.title}
              </span>
              <span className="text-[13px] text-mute" lang="tr">
                {d.name} · {d.kind === "celebrate" ? "celebration" : "remembrance"}
              </span>
            </span>
            <a href={`/?ozel-gun=${d.id}`} className="tap btn btn-ghost min-h-[40px] px-3 text-[14px]">
              Preview
            </a>
            <button type="button" onClick={() => setAsk({ day: d.id, moment: false })} className="tap btn btn-ghost min-h-[40px] px-3 text-[14px]">
              Send to everyone
            </button>
            {d.id === "10-kasim" && (
              <>
                <a href={`/?ozel-gun=${d.id}&an=1`} className="tap btn btn-ghost min-h-[40px] px-3 text-[14px]">
                  Preview 09:05
                </a>
                <button type="button" onClick={() => setAsk({ day: d.id, moment: true })} className="tap btn btn-ghost min-h-[40px] px-3 text-[14px]">
                  Send 09:05 to everyone
                </button>
              </>
            )}
          </li>
        ))}
      </ul>

      <h3 className="mt-6 text-[16px] font-semibold">Sent lately</h3>
      {!log ? (
        <p className="mt-2 text-[14px] text-mute">Loading…</p>
      ) : log.length === 0 ? (
        <p className="mt-2 text-[14px] text-mute">Nothing sent yet.</p>
      ) : (
        <ul className="mt-2 text-[14px]">
          {log.map((r) => (
            <li key={r.id} className="flex flex-wrap gap-x-2 border-b border-line py-1.5">
              <span className="tabular-nums text-mute">{new Date(r.sent_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</span>
              <span>{r.day_id === "close" ? "Closed for everyone" : r.moment ? "09:05 minute" : (specialDayById(r.day_id)?.bar ?? r.day_id)}</span>
              <span className="text-mute">by {r.sent_email || "unknown"}</span>
            </li>
          ))}
        </ul>
      )}

      {ask?.close && (
        <ConfirmModal
          tone="plain"
          title="Close for everyone?"
          text="Any national day window you sent, and the 09:05 minute, closes now on every open MIMO page."
          confirm="Close now"
          busy={busy}
          busyLabel="Closing…"
          onConfirm={() => void send(ask)}
          onCancel={() => setAsk(null)}
        />
      )}

      {ask && asked && (
        <ConfirmModal
          tone="plain"
          title={ask.moment ? "Send the 09:05 minute to everyone?" : `Send ${asked.bar} to everyone?`}
          text={
            ask.moment
              ? "Every open MIMO page stops for one minute and can’t close it, lessons and live games too. You can send again after one minute."
              : "Its window opens now on every open MIMO page. You can send again after one minute."
          }
          confirm="Send now"
          busy={busy}
          busyLabel="Sending…"
          onConfirm={() => void send(ask)}
          onCancel={() => setAsk(null)}
        />
      )}
    </section>
  );
}
