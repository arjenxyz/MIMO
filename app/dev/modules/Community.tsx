"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Icon } from "../../ui/Icon";
import { ErrorNote, ModuleHeader, Panel, ago } from "../ui";
import { ChannelsAdmin, RolesAdmin, SettingsAdmin } from "./CommunityAdmin";

type Report = {
  id: number;
  message_id: number | null;
  message_body: string;
  channel: string;
  reported_user: string | null;
  reported_name: string;
  reason: string;
  status: "open" | "closed";
  created_at: string;
};
type Timeout = { user_id: string; until: string; reason: string | null };
type Account = { id: string; name: string };

const TABS = [
  { id: "reports", label: "Reports" },
  { id: "channels", label: "Channels" },
  { id: "roles", label: "Roles" },
  { id: "settings", label: "Bot and settings" },
] as const;
type Tab = (typeof TABS)[number]["id"];

/** The community in one place: reports and mutes, channels, roles and the bot. */
export function Community() {
  const [tab, setTab] = useState<Tab>("reports");
  return (
    <div className="flex flex-col gap-5">
      <ModuleHeader title="Community" lead="Reports, muted members, channels, roles and the MIMO bot. Every change here is written to #audit-log." />
      <div role="tablist" aria-label="Community" className="flex flex-wrap gap-1.5">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`tap min-h-[40px] rounded-full px-4 text-[14.5px] font-semibold ${tab === t.id ? "bg-ink text-paper" : "bg-soft text-mute hover:text-ink"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === "reports" && <Reports />}
      {tab === "channels" && <ChannelsAdmin />}
      {tab === "roles" && <RolesAdmin />}
      {tab === "settings" && <SettingsAdmin />}
    </div>
  );
}

/** Reported chat messages and muted members. */
function Reports() {
  const [reports, setReports] = useState<Report[] | null>(null);
  const [mutes, setMutes] = useState<Timeout[]>([]);
  const [names, setNames] = useState<Account[]>([]);
  const [showClosed, setShowClosed] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const sb = createClient();
    const [r, t, n] = await Promise.all([
      sb.from("chat_reports").select("id,message_id,message_body,channel,reported_user,reported_name,reason,status,created_at").order("created_at", { ascending: false }).limit(200),
      sb.from("chat_timeouts").select("user_id,until,reason").gt("until", new Date().toISOString()),
      sb.rpc("announcement_members"),
    ]);
    if (r.error) setErr("Reports can’t be loaded right now.");
    else setErr(null);
    setReports((r.data as Report[] | null) ?? []);
    setMutes((t.data as Timeout[] | null) ?? []);
    if (Array.isArray(n.data)) setNames(n.data as Account[]);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const nameOf = (id: string | null) => names.find((a) => a.id === id)?.name ?? "A member";
  // One card per message: several reports of the same message read together.
  const groups = useMemo(() => {
    const out = new Map<string, Report[]>();
    for (const r of reports ?? []) {
      if (!showClosed && r.status === "closed") continue;
      const k = r.message_id ? `m${r.message_id}` : `r${r.id}`;
      out.set(k, [...(out.get(k) ?? []), r]);
    }
    return [...out.values()];
  }, [reports, showClosed]);

  async function run(key: string, fn: string, args: Record<string, unknown>) {
    setBusy(key);
    const { error } = await createClient().rpc(fn, args);
    setBusy(null);
    if (error) return setErr(error.message.includes("developer") ? "The developer account can’t be muted." : "That didn’t work. Try again.");
    void load();
  }

  async function closeAll(rs: Report[]) {
    for (const r of rs) if (r.status === "open") await createClient().rpc("chat_close_report", { p_id: r.id });
    void load();
  }

  const open = (reports ?? []).filter((r) => r.status === "open").length;

  return (
    <div className="flex flex-col gap-5">
      <label className="flex items-center gap-2 self-end text-[14px]">
        <input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--co))]" />
        Show closed reports
      </label>
      <ErrorNote>{err}</ErrorNote>
      <Panel title="Reports" aside={reports === null ? "loading…" : `${open} open`}>
        {reports !== null && groups.length === 0 && <p className="text-[15px] text-mute">Nothing to look at. Reported messages show up here.</p>}
        <ul className="flex flex-col gap-3">
          {groups.map((rs) => {
            const r = rs[0];
            const key = String(r.message_id ?? r.id);
            const closed = rs.every((x) => x.status === "closed");
            return (
              <li key={key} className={`rounded-xl border border-line p-3 ${closed ? "opacity-60" : ""}`}>
                <p className="text-[13px] text-mute">
                  <span className="font-semibold text-ink">{r.reported_name}</span> in #{r.channel} · reported {rs.length === 1 ? "once" : `${rs.length} times`} · {ago(r.created_at)}
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words rounded-lg bg-soft px-3 py-2 text-[15px]">{r.message_body}</p>
                <p className="mt-1.5 flex flex-wrap gap-1.5 text-[12.5px]">
                  {[...new Set(rs.map((x) => x.reason))].map((x) => (
                    <span key={x} className="rounded-md bg-warnbg px-1.5 py-0.5 font-semibold text-warn">
                      {x}
                    </span>
                  ))}
                  {!r.message_id && <span className="rounded-md bg-soft px-1.5 py-0.5 text-mute">message already deleted</span>}
                </p>
                {!closed && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {r.message_id && (
                      <button type="button" disabled={busy === key} onClick={() => void run(key, "chat_delete", { p_id: r.message_id }).then(() => closeAll(rs))} className="tap inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-badbg px-3 text-[14px] font-semibold text-bad">
                        <Icon name="trash" size={15} /> Delete message
                      </button>
                    )}
                    {r.reported_user && (
                      <>
                        <button type="button" disabled={busy === key} onClick={() => void run(key, "chat_timeout", { p_user: r.reported_user, p_minutes: 60, p_reason: r.reason })} className="tap inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-soft px-3 text-[14px] font-semibold">
                          <Icon name="lock" size={15} /> Mute 1 hour
                        </button>
                        <button type="button" disabled={busy === key} onClick={() => void run(key, "chat_timeout", { p_user: r.reported_user, p_minutes: 1440, p_reason: r.reason })} className="tap inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-soft px-3 text-[14px] font-semibold">
                          Mute 1 day
                        </button>
                        <button type="button" disabled={busy === key} onClick={() => void run(key, "chat_timeout", { p_user: r.reported_user, p_minutes: 10080, p_reason: r.reason })} className="tap inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-soft px-3 text-[14px] font-semibold">
                          Mute 7 days
                        </button>
                      </>
                    )}
                    <button type="button" onClick={() => void closeAll(rs)} className="tap inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-[14px] font-semibold text-mute hover:bg-soft hover:text-ink">
                      <Icon name="check" size={15} /> Close, it’s fine
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Panel>
      <Panel title="Muted members" aside={`${mutes.length}`}>
        {mutes.length === 0 ? (
          <p className="text-[15px] text-mute">Nobody is muted. A muted member can read but can’t write or react. To keep someone out of MIMO, ban them in Users.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {mutes.map((m) => (
              <li key={m.user_id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line px-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="font-semibold">{nameOf(m.user_id)}</span>
                  <span className="block text-[13px] text-mute">
                    until {new Date(m.until).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    {m.reason ? ` · ${m.reason}` : ""}
                  </span>
                </span>
                <button type="button" disabled={busy === m.user_id} onClick={() => void run(m.user_id, "chat_timeout", { p_user: m.user_id, p_minutes: 0 })} className="tap min-h-[38px] rounded-lg bg-soft px-3 text-[14px] font-semibold">
                  Unmute
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
