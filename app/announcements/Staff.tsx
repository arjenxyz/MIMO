"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import * as admin from "@/lib/admin";
import { KIND_LABEL, STATUS_LABEL, type FeedbackItem, type FeedbackStatus } from "@/lib/feedback";
import { Icon } from "../ui/Icon";

type Sb = ReturnType<typeof createClient>;
const client = (): Sb | null => {
  try {
    return createClient();
  } catch {
    return null;
  }
};

export const STAFF_CHANNELS = ["system-logs", "reports", "suggestions", "audit-log", "tickets"] as const;
export type StaffChannel = (typeof STAFF_CHANNELS)[number];
export const isStaffChannel = (c: string): c is StaffChannel => (STAFF_CHANNELS as readonly string[]).includes(c);

const when = (iso: string) => {
  const d = new Date(iso);
  const today = d.toDateString() === new Date().toDateString();
  return today
    ? d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
};

/** The MIMO bot's card, as in #updates: a coloured edge, a label, a title and details. */
function Card({
  tone,
  label,
  title,
  at,
  children,
  actions,
}: {
  tone: "co" | "ok" | "warn" | "bad" | "mute";
  label: string;
  title: React.ReactNode;
  at: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const edge = { co: "bg-co", ok: "bg-ok", warn: "bg-warn", bad: "bg-bad", mute: "bg-line" }[tone];
  const text = { co: "text-co", ok: "text-ok", warn: "text-warn", bad: "text-bad", mute: "text-mute" }[tone];
  return (
    <li className="mt-3 flex gap-2.5 px-1.5 md:gap-3 md:px-2">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-co text-white md:h-10 md:w-10" aria-hidden="true">
        <Icon name="bolt" size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 leading-tight">
          <span className="font-semibold text-co">MIMO</span>
          <span className="inline-flex items-center gap-0.5 rounded bg-co px-1 text-[10.5px] font-bold uppercase leading-[16px] tracking-wide text-white">
            <Icon name="check" size={11} />
            bot
          </span>
          <time dateTime={at} className="text-[12.5px] text-mute">
            {when(at)}
          </time>
        </p>
        <div className="mt-1.5 max-w-[640px] overflow-hidden rounded-lg bg-soft">
          <div className="flex">
            <span className={`w-1 shrink-0 ${edge}`} aria-hidden="true" />
            <div className="min-w-0 flex-1 px-3.5 py-2.5">
              <p className={`font-hand text-[15px] leading-none ${text}`}>{label}</p>
              <h3 className="mt-1 break-words text-[15.5px] font-semibold leading-snug">{title}</h3>
              {children && <div className="mt-1.5 text-[14px] leading-snug">{children}</div>}
              {actions && <div className="mt-2.5 flex flex-wrap gap-1.5">{actions}</div>}
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}

function Fields({ rows }: { rows: [string, React.ReactNode][] }) {
  const shown = rows.filter(([, v]) => v !== null && v !== undefined && v !== "");
  if (!shown.length) return null;
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[13px]">
      {shown.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-mute">{k}</dt>
          <dd className="min-w-0 break-words">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Act({ onClick, children, tone = "" }: { onClick: () => void; children: React.ReactNode; tone?: string }) {
  return (
    <button type="button" onClick={onClick} className={`tap inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-paper px-2.5 text-[13.5px] font-semibold hover:bg-line ${tone}`}>
      {children}
    </button>
  );
}

type Log = { id: number; at: string; level: "info" | "warn" | "error"; source: string; message: string; detail: Record<string, unknown>; build: string | null };
type Beat = { id: number; checked_at: string; ok: boolean; ms: number | null; error: string | null; source: string };
type Audit = { id: number; action: string; target_name: string | null; target_pattern: string | null; at: string };
type DmReport = { id: number; message_id: number | null; message_body: string; reported_user: string | null; reported_name: string; reason: string; status: "open" | "closed"; created_at: string };
type ChatReport = { id: number; message_id: number | null; message_body: string; channel: string; reported_user: string | null; reported_name: string; reason: string; status: "open" | "closed"; created_at: string };

const AUDIT: Record<string, string> = {
  ban: "Banned",
  unban: "Unbanned",
  delete: "Deleted the account of",
  email_ban: "Blocked an email",
  email_unban: "Unblocked an email",
  mute: "Muted",
  unmute: "Unmuted",
  pin: "Pinned a message by",
  unpin: "Unpinned a message by",
  delete_message: "Deleted a message by",
  close_report: "Closed a report about",
  ticket_close: "Closed a ticket from",
  channel: "Changed the channel",
  role: "Changed the role",
  role_give: "Gave a role to",
  role_take: "Took a role from",
  settings: "Changed the",
  delete_dm: "Deleted a reported direct message by",
};

/** A developer-only channel: each record from the logs as its own card. */
export function StaffFeed({ channel }: { channel: Exclude<StaffChannel, "tickets"> }) {
  const [logs, setLogs] = useState<Log[]>([]);
  const [beats, setBeats] = useState<Beat[]>([]);
  const [audit, setAudit] = useState<Audit[]>([]);
  const [feedback, setFeedback] = useState<FeedbackItem[]>([]);
  const [reports, setReports] = useState<ChatReport[]>([]);
  const [dmReports, setDmReports] = useState<DmReport[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const sb = client();
    if (!sb) return;
    try {
      if (channel === "system-logs") {
        const [l, b] = await Promise.all([
          sb.from("system_logs").select("id,at,level,source,message,detail,build").order("at", { ascending: false }).limit(150),
          sb.from("app_heartbeat").select("id,checked_at,ok,ms,error,source").order("checked_at", { ascending: false }).limit(30),
        ]);
        if (l.error) throw l.error;
        setLogs((l.data as Log[]) ?? []);
        setBeats((b.data as Beat[]) ?? []);
      } else if (channel === "audit-log") {
        const { data, error } = await sb.from("admin_actions").select("id,action,target_name,target_pattern,at").order("at", { ascending: false }).limit(200);
        if (error) throw error;
        setAudit((data as Audit[]) ?? []);
      } else {
        const [f, r, d] = await Promise.all([
          admin.feedback(),
          channel === "reports"
            ? sb.from("chat_reports").select("id,message_id,message_body,channel,reported_user,reported_name,reason,status,created_at").order("created_at", { ascending: false }).limit(200)
            : Promise.resolve({ data: [] as ChatReport[], error: null }),
          channel === "reports"
            ? sb.from("dm_reports").select("id,message_id,message_body,reported_user,reported_name,reason,status,created_at").order("created_at", { ascending: false }).limit(200)
            : Promise.resolve({ data: [] as DmReport[], error: null }),
        ]);
        setFeedback(f ?? []);
        setReports((r.data as ChatReport[]) ?? []);
        setDmReports((d.data as DmReport[]) ?? []);
      }
      setProblem(null);
    } catch {
      setProblem("This feed can’t be loaded right now.");
    }
    setLoaded(true);
  }, [channel]);

  useEffect(() => {
    setLoaded(false);
    void load();
    const sb = client();
    const t = window.setInterval(() => void load(), 60_000);
    const live = sb
      ?.channel(`staff-${channel}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "system_logs" }, () => void load())
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_reports" }, () => void load())
      .on("postgres_changes", { event: "*", schema: "public", table: "dm_reports" }, () => void load())
      .subscribe();
    return () => {
      window.clearInterval(t);
      if (live) void sb?.removeChannel(live);
    };
  }, [channel, load]);

  async function setStatus(f: FeedbackItem, status: FeedbackStatus) {
    try {
      await admin.setFeedback(f.id, status, f.dev_note ?? undefined);
      void load();
    } catch {
      setProblem("That didn’t work. Try again.");
    }
  }
  async function rpc(fn: string, args: Record<string, unknown>) {
    const { error } = (await client()?.rpc(fn, args)) ?? { error: null };
    if (error) setProblem(error.message.includes("developer") ? "The developer account can’t be muted." : "That didn’t work. Try again.");
    void load();
  }

  // Oldest at the top, newest at the bottom, like the other channels.
  const items = useMemo(() => {
    type Item = { at: string; key: string; node: React.ReactNode };
    const out: Item[] = [];
    if (channel === "system-logs") {
      for (const l of logs) {
        const d = l.detail ?? {};
        out.push({
          at: l.at,
          key: `l${l.id}`,
          node: (
            <Card tone={l.level === "error" ? "bad" : l.level === "warn" ? "warn" : "ok"} label={`${l.level} · ${l.source}`} title={l.message} at={l.at}>
              <Fields
                rows={[
                  ...Object.entries(d)
                    .filter(([k]) => k !== "where")
                    .map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)] as [string, React.ReactNode]),
                  ["version", l.build && !("version" in d) ? `v${l.build}` : ""],
                ]}
              />
              {typeof d.where === "string" && d.where && (
                <details className="mt-1.5">
                  <summary className="cursor-pointer text-[13px] font-semibold text-mute">Where it happened</summary>
                  <pre className="mt-1 max-h-[180px] overflow-auto whitespace-pre-wrap rounded-md bg-paper p-2 text-[11.5px] leading-snug">{d.where}</pre>
                </details>
              )}
            </Card>
          ),
        });
      }
      // Checks from before the log existed.
      const firstLog = logs.at(-1)?.at;
      for (const b of beats) {
        if (firstLog && b.checked_at >= firstLog) continue;
        out.push({
          at: b.checked_at,
          key: `b${b.id}`,
          node: (
            <Card tone={b.ok ? "ok" : "bad"} label="database check" title={b.ok ? `Database is up (${b.ms ?? "?"} ms)` : `Database check failed${b.error ? `: ${b.error}` : ""}`} at={b.checked_at}>
              <Fields rows={[["run", b.source === "manual" ? "Check now" : "daily schedule"]]} />
            </Card>
          ),
        });
      }
    } else if (channel === "audit-log") {
      for (const a of audit)
        out.push({
          at: a.at,
          key: `a${a.id}`,
          node: (
            <Card tone={a.action.includes("ban") || a.action.includes("delete") ? "bad" : a.action === "mute" ? "warn" : "co"} label={a.action.replace("_", " ")} title={`${AUDIT[a.action] ?? a.action} ${a.target_name ?? a.target_pattern ?? ""}`.trim()} at={a.at}>
              <Fields rows={[["role", a.action === "role_give" || a.action === "role_take" ? a.target_pattern ?? "" : ""]]} />
            </Card>
          ),
        });
    } else {
      const wanted = channel === "reports" ? ["bug", "word"] : ["idea", "other"];
      for (const f of feedback) {
        if (!wanted.includes(f.kind) || (!showDone && f.status === "resolved")) continue;
        out.push({
          at: f.created_at,
          key: `f${f.id}`,
          node: (
            <Card
              tone={f.status === "resolved" ? "mute" : f.kind === "bug" ? "bad" : f.kind === "word" ? "warn" : "co"}
              label={`${KIND_LABEL[f.kind].toLowerCase()} · ${STATUS_LABEL[f.status].toLowerCase()}`}
              title={<span className="whitespace-pre-wrap font-normal">{f.message}</span>}
              at={f.created_at}
              actions={
                <>
                  {f.status !== "reviewing" && f.status !== "resolved" && <Act onClick={() => void setStatus(f, "reviewing")}>Looking at it</Act>}
                  {f.status !== "resolved" ? (
                    <Act onClick={() => void setStatus(f, "resolved")} tone="text-ok">
                      <Icon name="check" size={14} /> Done
                    </Act>
                  ) : (
                    <Act onClick={() => void setStatus(f, "new")}>Open again</Act>
                  )}
                </>
              }
            >
              <Fields
                rows={[
                  ["word", f.lemma ?? ""],
                  ["page", f.page ?? ""],
                  ["from", f.user_email ? "a signed-in member" : "a guest"],
                  ["device", f.device ?? ""],
                  ["note", f.dev_note ?? ""],
                ]}
              />
            </Card>
          ),
        });
      }
      if (channel === "reports") {
        const groups = new Map<string, ChatReport[]>();
        for (const r of reports) {
          if (!showDone && r.status === "closed") continue;
          const k = r.message_id ? `m${r.message_id}` : `r${r.id}`;
          groups.set(k, [...(groups.get(k) ?? []), r]);
        }
        for (const [k, rs] of groups) {
          const r = rs[rs.length - 1];
          const open = rs.some((x) => x.status === "open");
          out.push({
            at: rs[0].created_at,
            key: k,
            node: (
              <Card
                tone={open ? "bad" : "mute"}
                label={`chat report · #${r.channel}${rs.length > 1 ? ` · ${rs.length} reports` : ""}`}
                title={
                  <span className="font-normal">
                    <span className="font-semibold">{r.reported_name}:</span> <span className="whitespace-pre-wrap">{r.message_body}</span>
                  </span>
                }
                at={rs[0].created_at}
                actions={
                  open ? (
                    <>
                      {r.message_id && (
                        <Act onClick={() => void rpc("chat_delete", { p_id: r.message_id }).then(() => Promise.all(rs.map((x) => rpc("chat_close_report", { p_id: x.id }))))} tone="text-bad">
                          <Icon name="trash" size={14} /> Delete message
                        </Act>
                      )}
                      {r.reported_user && (
                        <>
                          <Act onClick={() => void rpc("chat_timeout", { p_user: r.reported_user, p_minutes: 60, p_reason: r.reason })}>Mute 1 hour</Act>
                          <Act onClick={() => void rpc("chat_timeout", { p_user: r.reported_user, p_minutes: 1440, p_reason: r.reason })}>Mute 1 day</Act>
                        </>
                      )}
                      <Act onClick={() => void Promise.all(rs.map((x) => rpc("chat_close_report", { p_id: x.id })))}>
                        <Icon name="check" size={14} /> It’s fine
                      </Act>
                    </>
                  ) : undefined
                }
              >
                <Fields rows={[["reason", [...new Set(rs.map((x) => x.reason))].join(", ")], ["message", r.message_id ? "" : "already deleted"]]} />
              </Card>
            ),
          });
        }
      }
    }
    if (channel === "reports") {
      const groups = new Map<string, DmReport[]>();
      for (const r of dmReports) {
        if (!showDone && r.status === "closed") continue;
        const k = r.message_id ? `d${r.message_id}` : `dr${r.id}`;
        groups.set(k, [...(groups.get(k) ?? []), r]);
      }
      for (const [k, rs] of groups) {
        const r = rs[rs.length - 1];
        const open = rs.some((x) => x.status === "open");
        out.push({
          at: rs[0].created_at,
          key: k,
          node: (
            <Card
              tone={open ? "bad" : "mute"}
              label={`direct message report${rs.length > 1 ? ` · ${rs.length} reports` : ""}`}
              title={
                <span className="font-normal">
                  <span className="font-semibold">{r.reported_name}:</span> <span className="whitespace-pre-wrap">{r.message_body}</span>
                </span>
              }
              at={rs[0].created_at}
              actions={
                open ? (
                  <>
                    {r.message_id && (
                      <Act onClick={() => void rpc("dm_delete", { p_id: r.message_id }).then(() => Promise.all(rs.map((x) => rpc("dm_close_report", { p_id: x.id }))))} tone="text-bad">
                        <Icon name="trash" size={14} /> Delete message
                      </Act>
                    )}
                    {r.reported_user && (
                      <>
                        <Act onClick={() => void rpc("chat_timeout", { p_user: r.reported_user, p_minutes: 1440, p_reason: r.reason })}>Mute 1 day</Act>
                        <Act onClick={() => void rpc("chat_timeout", { p_user: r.reported_user, p_minutes: 10080, p_reason: r.reason })}>Mute 7 days</Act>
                      </>
                    )}
                    <Act onClick={() => void Promise.all(rs.map((x) => rpc("dm_close_report", { p_id: x.id })))}>
                      <Icon name="check" size={14} /> It’s fine
                    </Act>
                  </>
                ) : undefined
              }
            >
              <Fields rows={[["reason", [...new Set(rs.map((x) => x.reason))].join(", ")], ["only this", "You see the reported message, not the conversation."], ["message", r.message_id ? "" : "already deleted"]]} />
            </Card>
          ),
        });
      }
    }
    return out.sort((a, b) => (a.at < b.at ? -1 : 1));
  }, [channel, logs, beats, audit, feedback, reports, dmReports, showDone]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [items.length]);

  const intro: Record<typeof channel, string> = {
    "system-logs": "Errors on people’s screens and on the server, the daily database check, the word of the day and new versions.",
    reports: "Problem reports, word reports, and reported chat and direct messages. Act on them right here.",
    suggestions: "Ideas people sent from the Report a problem page.",
    "audit-log": "Everything done with the developer and moderator tools: bans, deletes, mutes, pins, roles, channels, settings, closed reports and tickets.",
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-6 md:px-6">
      <div className="flex flex-col items-start gap-1 pb-2 pt-5 md:pt-6">
        <span className="grid h-14 w-14 -rotate-3 place-items-center rounded-2xl bg-co text-white">
          <Icon name="lock" size={26} />
        </span>
        <h2 className="headword mt-2 text-[23px] leading-tight md:text-[28px]">#{channel}</h2>
        <p className="max-w-[600px] text-[14px] text-mute md:text-[15px]">{intro[channel]} Only you can see this channel.</p>
        {(channel === "reports" || channel === "suggestions") && (
          <label className="mt-1 flex items-center gap-2 text-[14px]">
            <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--co))]" />
            Show finished ones too
          </label>
        )}
      </div>
      {problem && (
        <p role="status" className="mb-2 rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad">
          {problem}
        </p>
      )}
      {!loaded ? (
        <p className="py-6 text-[15px] text-mute">Loading…</p>
      ) : items.length === 0 ? (
        <p className="py-6 font-hand text-[20px] text-mute">all quiet here.</p>
      ) : (
        <ol className="flex flex-col">{items.map((i) => <div key={i.key} className="contents">{i.node}</div>)}</ol>
      )}
      <div ref={end} />
    </div>
  );
}

type Ticket = { id: number; user_id: string; user_name: string; subject: string; status: "open" | "closed"; last_from: "user" | "staff"; created_at: string; updated_at: string };
type TicketMessage = { id: number; ticket_id: number; author_name: string; from_staff: boolean; body: string; created_at: string };

const ticketError = (m: string) =>
  m.includes("too many tickets")
    ? "You already have 3 open tickets. Close one, or wait for an answer."
    : m.includes("slow down")
      ? "You’re sending too fast. Wait a little."
      : m.includes("length")
        ? "Write a subject and a message."
        : "That didn’t work. Try again.";

/** Support tickets: a member sees their own, the developer sees all of them. */
export function Tickets({ me, staff, open: openId, onOpened }: { me: string; staff: boolean; open: number | null; onOpened: () => void }) {
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [current, setCurrent] = useState<number | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [creating, setCreating] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [filter, setFilter] = useState<"open" | "all">("open");
  const end = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const sb = client();
    if (!sb) return;
    let q = sb.from("support_tickets").select("id,user_id,user_name,subject,status,last_from,created_at,updated_at").order("updated_at", { ascending: false }).limit(200);
    if (!staff) q = q.eq("user_id", me);
    const { data } = await q;
    setTickets((data as Ticket[]) ?? []);
  }, [me, staff]);
  const loadMessages = useCallback(async (id: number) => {
    const { data } = (await client()?.from("support_messages").select("id,ticket_id,author_name,from_staff,body,created_at").eq("ticket_id", id).order("created_at", { ascending: true })) ?? { data: [] };
    setMessages((data as TicketMessage[]) ?? []);
  }, []);

  useEffect(() => {
    void load();
    const sb = client();
    const live = sb
      ?.channel(`tickets-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "support_tickets" }, () => void load())
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "support_messages" }, (m) => {
        const t = (m.new as { ticket_id?: number }).ticket_id;
        if (t && t === currentRef.current) void loadMessages(t);
      })
      .subscribe();
    return () => {
      if (live) void sb?.removeChannel(live);
    };
  }, [load, loadMessages]);
  const currentRef = useRef<number | null>(null);
  currentRef.current = current;

  useEffect(() => {
    if (openId) {
      setCurrent(openId);
      onOpened();
    }
  }, [openId, onOpened]);
  useEffect(() => {
    if (current) void loadMessages(current);
  }, [current, loadMessages]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const { data, error } = (await client()?.rpc("ticket_open", { p_subject: subject, p_body: body })) ?? { data: null, error: null };
    setBusy(false);
    if (error) return setProblem(ticketError(error.message));
    setProblem(null);
    setCreating(false);
    setSubject("");
    setBody("");
    await load();
    if (typeof data === "number") setCurrent(data);
  }
  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!current || !reply.trim() || busy) return;
    setBusy(true);
    const { error } = (await client()?.rpc("ticket_reply", { p_id: current, p_body: reply })) ?? { error: null };
    setBusy(false);
    if (error) return setProblem(ticketError(error.message));
    setProblem(null);
    setReply("");
    void loadMessages(current);
    void load();
  }
  async function setStatus(status: "open" | "closed") {
    if (!current) return;
    const { error } = (await client()?.rpc("ticket_set_status", { p_id: current, p_status: status })) ?? { error: null };
    if (error) return setProblem(ticketError(error.message));
    void load();
  }

  const ticket = tickets?.find((t) => t.id === current) ?? null;
  const list = (tickets ?? []).filter((t) => filter === "all" || t.status === "open");

  if (ticket)
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 flex-wrap items-center gap-2 px-3 pt-3 md:px-6">
          <button type="button" onClick={() => setCurrent(null)} className="tap inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-[14px] font-medium text-mute hover:bg-soft hover:text-ink">
            <Icon name="back" size={16} /> All tickets
          </button>
          <span className="ml-auto" />
          {ticket.status === "open" ? (
            <button type="button" onClick={() => void setStatus("closed")} className="tap inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-soft px-3 text-[14px] font-semibold">
              <Icon name="check" size={15} /> {staff ? "Close ticket" : "My problem is solved"}
            </button>
          ) : (
            <button type="button" onClick={() => void setStatus("open")} className="tap inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-soft px-3 text-[14px] font-semibold">
              Open again
            </button>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3 md:px-6">
          <h2 className="headword mt-3 text-[22px] leading-tight md:text-[26px]">{ticket.subject}</h2>
          <p className="mt-1 text-[13.5px] text-mute">
            {staff ? `From ${ticket.user_name} · ` : ""}
            {ticket.status === "open" ? "open" : "closed"} · started {when(ticket.created_at)}
          </p>
          <ol className="mt-4 flex flex-col gap-3">
            {messages.map((m) => {
              const mine = staff ? m.from_staff : !m.from_staff;
              return (
                <li key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 ${mine ? "rounded-br-md bg-co text-white" : "rounded-bl-md bg-soft"}`}>
                    <p className={`text-[12px] font-semibold ${mine ? "text-white/80" : "text-mute"}`}>
                      {m.from_staff ? "Arjen · developer" : m.author_name} · {when(m.created_at)}
                    </p>
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-[15.5px] leading-relaxed">{m.body}</p>
                  </div>
                </li>
              );
            })}
          </ol>
          <div ref={end} />
        </div>
        {problem && <p className="mx-3 mb-1 rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad md:mx-6">{problem}</p>}
        <form onSubmit={(e) => void send(e)} className="mx-3 mb-[calc(0.6rem+env(safe-area-inset-bottom))] mt-1 flex items-end gap-2 rounded-xl bg-soft py-1.5 pl-3 pr-1.5 ring-co/40 focus-within:ring-2 md:mx-6 md:mb-5">
          <textarea
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            rows={2}
            maxLength={4000}
            placeholder={staff ? `Answer ${ticket.user_name}` : "Write to the developer"}
            aria-label="Your message"
            className="max-h-[200px] min-h-[44px] flex-1 resize-none bg-transparent py-2 text-[16px] outline-none placeholder:text-mute"
          />
          <button type="submit" disabled={!reply.trim() || busy} aria-label="Send" className="press tap grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-co text-white disabled:opacity-40">
            <Icon name="send" size={18} />
          </button>
        </form>
      </div>
    );

  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-6 md:px-6">
      <div className="flex flex-col items-start gap-1 pb-2 pt-5 md:pt-6">
        <span className={`grid h-14 w-14 -rotate-3 place-items-center rounded-2xl ${staff ? "bg-co text-white" : "bg-hl text-ink"}`}>
          <Icon name="help" size={26} />
        </span>
        <h2 className="headword mt-2 text-[23px] leading-tight md:text-[28px]">{staff ? "#tickets" : "Help from the developer"}</h2>
        <p className="max-w-[600px] text-[14px] text-mute md:text-[15px]">
          {staff ? "Every support ticket. Only you and the person who opened it can see it." : "Write to Arjen about a problem with your account or MIMO. Only you and Arjen can see your tickets."}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {!staff && !creating && (
            <button type="button" onClick={() => setCreating(true)} className="press tap inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-co px-4 font-semibold text-white">
              <Icon name="plus" size={18} /> New ticket
            </button>
          )}
          <div className="inline-flex rounded-full bg-soft p-0.5 text-[13.5px] font-medium">
            {(["open", "all"] as const).map((f) => (
              <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f} className={`tap min-h-[34px] rounded-full px-3 ${filter === f ? "bg-paper shadow-sm" : "text-mute"}`}>
                {f === "open" ? "Open" : "All"}
              </button>
            ))}
          </div>
        </div>
      </div>
      {creating && (
        <form onSubmit={(e) => void create(e)} className="mb-4 flex max-w-[600px] flex-col gap-2 rounded-2xl bg-soft p-3.5">
          <label className="text-[14px] font-semibold" htmlFor="ticket-subject">
            What is it about?
          </label>
          <input id="ticket-subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120} placeholder="For example: my progress is gone" className="min-h-[44px] rounded-xl bg-paper px-3 text-[16px] outline-none ring-co/40 focus:ring-2" />
          <label className="mt-1 text-[14px] font-semibold" htmlFor="ticket-body">
            Tell Arjen what happened
          </label>
          <textarea id="ticket-body" value={body} onChange={(e) => setBody(e.target.value)} rows={5} maxLength={4000} className="rounded-xl bg-paper px-3 py-2 text-[16px] outline-none ring-co/40 focus:ring-2" />
          <p className="text-[13px] text-mute">Don’t write passwords or private things like your address.</p>
          {problem && <p className="rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad">{problem}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreating(false)} className="tap min-h-[42px] rounded-xl px-4 font-semibold text-mute hover:bg-paper">
              Cancel
            </button>
            <button type="submit" disabled={busy || !subject.trim() || !body.trim()} className="press tap min-h-[42px] rounded-xl bg-co px-4 font-semibold text-white disabled:opacity-40">
              Send
            </button>
          </div>
        </form>
      )}
      {tickets === null ? (
        <p className="py-6 text-[15px] text-mute">Loading…</p>
      ) : list.length === 0 ? (
        <p className="py-6 font-hand text-[20px] text-mute">{staff ? "no tickets. all quiet." : "no tickets yet."}</p>
      ) : (
        <ul className="flex max-w-[700px] flex-col gap-2">
          {list.map((t) => {
            const waiting = staff ? t.last_from === "user" && t.status === "open" : t.last_from === "staff" && t.status === "open";
            return (
              <li key={t.id}>
                <button type="button" onClick={() => setCurrent(t.id)} className="tap flex w-full items-center gap-3 rounded-xl bg-soft px-3.5 py-3 text-left hover:bg-line">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${t.status === "closed" ? "bg-line" : waiting ? "bg-co" : "bg-ok"}`} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{t.subject}</span>
                    <span className="block text-[13px] text-mute">
                      {staff ? `${t.user_name} · ` : ""}
                      {t.status === "closed" ? "closed" : waiting ? (staff ? "waiting for you" : "Arjen answered") : staff ? "you answered" : "waiting for Arjen"} · {when(t.updated_at)}
                    </span>
                  </span>
                  <Icon name="chevron" size={18} className="text-mute" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
