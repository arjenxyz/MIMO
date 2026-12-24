"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import * as admin from "@/lib/admin";
import { linkParts } from "@/lib/announcements";
import { KIND_LABEL, STATUS_LABEL, type FeedbackItem, type FeedbackStatus } from "@/lib/feedback";
import { Icon } from "../ui/Icon";
import { EmoteText } from "./Emote";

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

const TONE = {
  co: { dot: "bg-co", text: "text-co" },
  ok: { dot: "bg-ok", text: "text-ok" },
  warn: { dot: "bg-warn", text: "text-warn" },
  bad: { dot: "bg-bad", text: "text-bad" },
  mute: { dot: "bg-line", text: "text-mute" },
} as const;
type Tone = keyof typeof TONE;

const clockOf = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/** A day as people say it: today, yesterday, or the date. */
function dayLabel(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (d.toDateString() === now.toDateString()) return "today";
  if (d.toDateString() === y.toDateString()) return "yesterday";
  return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }).toLowerCase();
}

/** One record in a staff list, in the same style as the rows on the Progress page. */
function Card({ tone, label, title, at, children, actions }: { tone: Tone; label: string; title: React.ReactNode; at: string; children?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <li className="flex gap-3 px-4 py-3.5 md:px-5">
      <span className={`mt-[7px] h-2.5 w-2.5 shrink-0 rounded-full ${TONE[tone].dot}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-2">
          <span className={`min-w-0 truncate text-[12px] font-bold uppercase tracking-[0.06em] ${TONE[tone].text}`}>{label}</span>
          <time dateTime={at} className="ml-auto shrink-0 text-[12.5px] tabular-nums text-mute">
            {clockOf(at)}
          </time>
        </p>
        <div className="mt-0.5 break-words text-[15.5px] font-medium leading-snug">{title}</div>
        {children && <div className="mt-2">{children}</div>}
        {actions && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}
      </div>
    </li>
  );
}

function Fields({ rows }: { rows: [string, React.ReactNode][] }) {
  const shown = rows.filter(([, v]) => v !== null && v !== undefined && v !== "");
  if (!shown.length) return null;
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-xl bg-soft px-3 py-2 text-[13.5px]">
      {shown.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-mute">{k}</dt>
          <dd className="min-w-0 break-words">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Act({ onClick, children, tone = "plain" }: { onClick: () => void; children: React.ReactNode; tone?: "plain" | "bad" | "good" }) {
  const look = tone === "bad" ? "bg-badbg text-bad hover:brightness-95" : tone === "good" ? "btn-hl" : "border border-line bg-paper hover:bg-soft";
  return (
    <button type="button" onClick={onClick} className={`press tap inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-[14px] font-semibold ${look}`}>
      {children}
    </button>
  );
}

/** The big numbers at the top of a staff channel, like the Progress page. */
function Tiles({ tiles }: { tiles: { value: React.ReactNode; label: string; tone?: Tone }[] }) {
  return (
    <div className="grid grid-cols-3 gap-2.5 md:gap-3">
      {tiles.map((t) => (
        <div key={t.label} className="card p-3.5 md:p-4">
          <p className={`headword text-[26px] leading-none tabular-nums md:text-[30px] ${t.tone && t.tone !== "mute" ? TONE[t.tone].text : ""}`}>{t.value}</p>
          <p className="mt-1 text-[12.5px] leading-snug text-mute md:text-[13px]">{t.label}</p>
        </div>
      ))}
    </div>
  );
}

function Chips<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`tap min-h-[36px] rounded-full px-3.5 text-[14px] font-semibold ${value === o.id ? "bg-ink text-paper" : "bg-soft text-mute hover:text-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** The top of a staff page: a small note, the title and what it is for. */
function StaffHead({ title, lead, note = "only you can see this", children }: { title: string; lead: string; note?: string; children?: React.ReactNode }) {
  return (
    <header className="flex flex-col gap-3 pb-4 pt-5 md:pt-7">
      <div>
        <p className="inline-flex items-center gap-1.5 text-[14px] first-letter:uppercase leading-none text-co">
          <Icon name="lock" size={14} /> {note}
        </p>
        <h2 className="headword mt-1.5 text-[26px] leading-tight md:text-[32px]">{title}</h2>
        <p className="mt-1 max-w-[620px] text-[14.5px] leading-snug text-mute md:text-[15px]">{lead}</p>
      </div>
      {children}
    </header>
  );
}

type Log = { id: number; at: string; level: "info" | "warn" | "error"; source: string; message: string; detail: Record<string, unknown>; build: string | null };
type Beat = { id: number; checked_at: string; ok: boolean; ms: number | null; error: string | null; source: string };
type Audit = { id: number; action: string; target_name: string | null; target_pattern: string | null; done_by_email: string | null; at: string };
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
  watch_close: "Closed the watch room of",
  close_report: "Closed a report about",
  ticket_close: "Closed a ticket from",
  channel: "Changed the channel",
  channel_new: "Made the channel",
  channel_delete: "Deleted the channel",
  category: "Saved the category",
  category_delete: "Deleted the category",
  role: "Changed the role",
  role_give: "Gave a role to",
  role_take: "Took a role from",
  settings: "Changed the",
  delete_dm: "Deleted a reported direct message by",
};

const AUDIT_KIND: Record<string, "mod" | "accounts" | "setup"> = {
  ban: "accounts",
  unban: "accounts",
  delete: "accounts",
  email_ban: "accounts",
  email_unban: "accounts",
  mute: "mod",
  unmute: "mod",
  pin: "mod",
  unpin: "mod",
  delete_message: "mod",
  watch_close: "mod",
  close_report: "mod",
  ticket_close: "mod",
  delete_dm: "mod",
  channel: "setup",
  channel_new: "setup",
  channel_delete: "setup",
  category: "setup",
  category_delete: "setup",
  role: "setup",
  role_give: "setup",
  role_take: "setup",
  settings: "setup",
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
  const [level, setLevel] = useState<"all" | "error" | "warn" | "info">("all");
  const [kind, setKind] = useState<"all" | "mod" | "accounts" | "setup">("all");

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
        const { data, error } = await sb.from("admin_actions").select("id,action,target_name,target_pattern,done_by_email,at").order("at", { ascending: false }).limit(200);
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
        if (level !== "all" && l.level !== level) continue;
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
        if (!(level === "all" || (level === "error" && !b.ok) || (level === "info" && b.ok))) continue;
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
      for (const a of audit) {
        if (kind !== "all" && AUDIT_KIND[a.action] !== kind) continue;
        out.push({
          at: a.at,
          key: `a${a.id}`,
          node: (
            <Card tone={a.action.includes("ban") || a.action.includes("delete") ? "bad" : a.action === "mute" ? "warn" : "co"} label={a.action.replace("_", " ")} title={`${AUDIT[a.action] ?? a.action} ${a.target_name ?? a.target_pattern ?? ""}`.trim()} at={a.at}>
              <Fields rows={[["role", a.action === "role_give" || a.action === "role_take" ? a.target_pattern ?? "" : ""], ["by", a.done_by_email === "justo" ? "JUSTO" : a.done_by_email === "mimo bot" ? "MIMO bot" : ""], ["for", a.done_by_email === "justo" || a.done_by_email === "mimo bot" ? a.target_pattern ?? "" : ""]]} />
            </Card>
          ),
        });
      }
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
              title={
                <span className="whitespace-pre-wrap break-words font-normal">
                  {linkParts(f.message).map((p, i) =>
                    p.href ? (
                      <a key={i} href={p.href} target="_blank" rel="noopener noreferrer" className="font-semibold text-co underline underline-offset-2">
                        {p.text}
                      </a>
                    ) : (
                      p.text
                    ),
                  )}
                </span>
              }
              at={f.created_at}
              actions={
                <>
                  {f.status !== "reviewing" && f.status !== "resolved" && <Act onClick={() => void setStatus(f, "reviewing")}>Looking at it</Act>}
                  {f.status !== "resolved" ? (
                    <Act onClick={() => void setStatus(f, "resolved")} tone="good">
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
                label={`${r.channel === "profile" ? "member report" : `chat report · #${r.channel}`}${rs.length > 1 ? ` · ${rs.length} reports` : ""}`}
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
                        <Act onClick={() => void rpc("chat_delete", { p_id: r.message_id }).then(() => Promise.all(rs.map((x) => rpc("chat_close_report", { p_id: x.id }))))} tone="bad">
                          <Icon name="trash" size={14} /> Delete message
                        </Act>
                      )}
                      {r.reported_user && (
                        <>
                          <Act onClick={() => void rpc("chat_timeout", { p_user: r.reported_user, p_minutes: 60, p_reason: r.reason })}>Mute 1 hour</Act>
                          <Act onClick={() => void rpc("chat_timeout", { p_user: r.reported_user, p_minutes: 1440, p_reason: r.reason })}>Mute 1 day</Act>
                        </>
                      )}
                      <Act tone="good" onClick={() => void Promise.all(rs.map((x) => rpc("chat_close_report", { p_id: x.id })))}>
                        <Icon name="check" size={14} /> It’s fine
                      </Act>
                    </>
                  ) : undefined
                }
              >
                <Fields rows={[["reason", [...new Set(rs.map((x) => x.reason))].join(", ")], ["message", r.message_id || r.channel === "profile" ? "" : "already deleted"]]} />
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
                      <Act onClick={() => void rpc("dm_delete", { p_id: r.message_id }).then(() => Promise.all(rs.map((x) => rpc("dm_close_report", { p_id: x.id }))))} tone="bad">
                        <Icon name="trash" size={14} /> Delete message
                      </Act>
                    )}
                    {r.reported_user && (
                      <>
                        <Act onClick={() => void rpc("chat_timeout", { p_user: r.reported_user, p_minutes: 1440, p_reason: r.reason })}>Mute 1 day</Act>
                        <Act onClick={() => void rpc("chat_timeout", { p_user: r.reported_user, p_minutes: 10080, p_reason: r.reason })}>Mute 7 days</Act>
                      </>
                    )}
                    <Act tone="good" onClick={() => void Promise.all(rs.map((x) => rpc("dm_close_report", { p_id: x.id })))}>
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
    return out.sort((a, b) => (a.at < b.at ? 1 : -1));
  }, [channel, logs, beats, audit, feedback, reports, dmReports, showDone, level, kind]);

  // Newest first, one card per day.
  const days = useMemo(() => {
    const out: { day: string; list: typeof items }[] = [];
    for (const i of items) {
      const d = dayLabel(i.at);
      if (out.at(-1)?.day === d) out[out.length - 1].list.push(i);
      else out.push({ day: d, list: [i] });
    }
    return out;
  }, [items]);

  const tiles = useMemo(() => {
    const dayAgo = Date.now() - 86_400_000;
    const recent = logs.filter((l) => Date.parse(l.at) > dayAgo);
    if (channel === "system-logs") {
      const beat = beats[0];
      const hours = beat ? Math.round((Date.now() - Date.parse(beat.checked_at)) / 3_600_000) : null;
      return [
        { value: recent.filter((l) => l.level === "error").length, label: "errors, last 24 hours", tone: "bad" as Tone },
        { value: recent.filter((l) => l.level === "warn").length, label: "warnings, last 24 hours", tone: "warn" as Tone },
        {
          value: beat ? (beat.ok ? "up" : "down") : "–",
          label: beat ? `database, checked ${hours === 0 ? "this hour" : `${hours} h ago`}` : "database, not checked yet",
          tone: (beat ? (beat.ok ? "ok" : "bad") : "mute") as Tone,
        },
      ];
    }
    if (channel === "reports") {
      const chatOpen = new Set(reports.filter((r) => r.status === "open").map((r) => r.message_id ?? `r${r.id}`)).size;
      const dmOpen = new Set(dmReports.filter((r) => r.status === "open").map((r) => r.message_id ?? `r${r.id}`)).size;
      return [
        { value: feedback.filter((f) => (f.kind === "bug" || f.kind === "word") && f.status !== "resolved").length, label: "problems and words", tone: "bad" as Tone },
        { value: chatOpen, label: "chat messages", tone: "warn" as Tone },
        { value: dmOpen, label: "direct messages", tone: "warn" as Tone },
      ];
    }
    if (channel === "suggestions") {
      const ideas = feedback.filter((f) => f.kind === "idea" || f.kind === "other");
      return [
        { value: ideas.filter((f) => f.status === "new").length, label: "new ideas", tone: "co" as Tone },
        { value: ideas.filter((f) => f.status === "reviewing").length, label: "looking at them" },
        { value: ideas.filter((f) => f.status === "resolved").length, label: "done", tone: "ok" as Tone },
      ];
    }
    const today = new Date().toDateString();
    return [
      { value: audit.filter((a) => new Date(a.at).toDateString() === today).length, label: "actions today", tone: "co" as Tone },
      { value: audit.filter((a) => Date.parse(a.at) > Date.now() - 7 * 86_400_000).length, label: "in the last 7 days" },
      { value: audit.filter((a) => AUDIT_KIND[a.action] === "accounts").length, label: "account actions, all time", tone: "bad" as Tone },
    ];
  }, [channel, logs, beats, reports, dmReports, feedback, audit]);

  const head: Record<typeof channel, { title: string; lead: string }> = {
    "system-logs": { title: "System logs", lead: "Errors on people’s screens and on the server, the daily database check, the word of the day and new versions." },
    reports: { title: "Reports", lead: "Problem reports, word reports, and reported chat and direct messages. Act on them right here." },
    suggestions: { title: "Suggestions", lead: "Ideas people sent from the Report a problem page." },
    "audit-log": { title: "Audit log", lead: "Everything done with the developer and moderator tools: bans, deletes, mutes, pins, roles, channels, settings, closed reports and tickets." },
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-8 md:px-6">
      <div className="mx-auto flex max-w-[760px] flex-col gap-4">
        <StaffHead title={head[channel].title} lead={head[channel].lead}>
          <Tiles tiles={tiles} />
          {channel === "system-logs" && (
            <Chips
              label="Show"
              value={level}
              onChange={setLevel}
              options={[
                { id: "all", label: "Everything" },
                { id: "error", label: "Errors" },
                { id: "warn", label: "Warnings" },
                { id: "info", label: "Info" },
              ]}
            />
          )}
          {(channel === "reports" || channel === "suggestions") && (
            <Chips
              label="Show"
              value={showDone ? "all" : "open"}
              onChange={(v) => setShowDone(v === "all")}
              options={[
                { id: "open", label: "Still open" },
                { id: "all", label: "Finished ones too" },
              ]}
            />
          )}
          {channel === "audit-log" && (
            <Chips
              label="Show"
              value={kind}
              onChange={setKind}
              options={[
                { id: "all", label: "Everything" },
                { id: "mod", label: "Chat" },
                { id: "accounts", label: "Accounts" },
                { id: "setup", label: "Channels and roles" },
              ]}
            />
          )}
        </StaffHead>
        {problem && (
          <p role="status" className="rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad">
            {problem}
          </p>
        )}
        {!loaded ? (
          <p className="py-6 text-[15px] text-mute">Loading…</p>
        ) : items.length === 0 ? (
          <div className="card flex flex-col items-center gap-1 px-4 py-10 text-center">
            <Icon name="check" size={28} className="text-ok" />
            <p className="text-[18px] first-letter:uppercase text-mute">all quiet here.</p>
          </div>
        ) : (
          days.map((d) => (
            <section key={d.day} aria-label={d.day}>
              <h3 className="mb-1.5 px-1 font-show text-[24px] font-bold leading-tight tracking-[-0.02em] first-letter:uppercase text-mute">{d.day}</h3>
              <ol className="card divide-y divide-line overflow-hidden">{d.list.map((i) => <Fragment key={i.key}>{i.node}</Fragment>)}</ol>
            </section>
          ))
        )}
      </div>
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

  const stateOf = (t: Ticket) => {
    const waiting = staff ? t.last_from === "user" : t.last_from === "staff";
    if (t.status === "closed") return { text: "closed", look: "bg-soft text-mute", dot: "bg-line" };
    if (waiting) return { text: staff ? "waiting for you" : "Arjen answered", look: "bg-co text-white", dot: "bg-co" };
    return { text: staff ? "you answered" : "waiting for Arjen", look: "bg-okbg text-ok", dot: "bg-ok" };
  };

  if (ticket) {
    const st = stateOf(ticket);
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3 md:px-6">
          <div className="mx-auto max-w-[760px]">
            <div className="flex flex-wrap items-center gap-2 pt-3">
              <button type="button" onClick={() => setCurrent(null)} className="tap inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3 text-[14px] font-medium text-mute hover:bg-soft hover:text-ink">
                <Icon name="back" size={16} /> All tickets
              </button>
            </div>
            <header className="card mt-2 p-4 md:p-5">
              <p className="text-[14px] first-letter:uppercase leading-none text-co">{staff ? `ticket from ${ticket.user_name}` : "your ticket"}</p>
              <h2 className="headword mt-1.5 break-words text-[23px] leading-tight md:text-[28px]">{ticket.subject}</h2>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold ${st.look}`}>{st.text}</span>
                <span className="text-[13px] text-mute">started {when(ticket.created_at)}</span>
                <span className="ml-auto" />
                {ticket.status === "open" ? (
                  <button type="button" onClick={() => void setStatus("closed")} className="press tap btn-hl inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-[14px] font-semibold">
                    <Icon name="check" size={15} /> {staff ? "Close ticket" : "My problem is solved"}
                  </button>
                ) : (
                  <button type="button" onClick={() => void setStatus("open")} className="press tap btn-ghost inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-[14px] font-semibold">
                    <Icon name="refresh" size={15} /> Open again
                  </button>
                )}
              </div>
            </header>
            <ol className="mt-4 flex flex-col gap-3">
              {messages.map((m) => {
                const mine = staff ? m.from_staff : !m.from_staff;
                return (
                  <li key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 ${mine ? "rounded-br-md bg-co text-white" : "rounded-bl-md border border-line bg-paper"}`}>
                      <p className={`text-[12px] font-semibold ${mine ? "text-white/80" : "text-mute"}`}>
                        {m.from_staff ? "Arjen · developer" : m.author_name} · {when(m.created_at)}
                      </p>
                      <p className="mt-0.5 whitespace-pre-wrap break-words text-[15.5px] leading-relaxed">
                        <EmoteText text={m.body} />
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
            {ticket.status === "closed" && <p className="mt-4 text-center text-[15px] first-letter:uppercase text-mute">this ticket is closed. open it again to write more.</p>}
            <div ref={end} />
          </div>
        </div>
        {problem && <p className="mx-3 mb-1 rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad md:mx-6">{problem}</p>}
        {ticket.status === "open" && (
          <form onSubmit={(e) => void send(e)} className="mx-3 mb-[calc(0.6rem+env(safe-area-inset-bottom))] mt-1 flex items-end gap-2 rounded-2xl border border-line bg-paper py-1.5 pl-3.5 pr-1.5 focus-within:border-co focus-within:ring-2 focus-within:ring-co/20 md:mx-6 md:mb-5">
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
        )}
      </div>
    );
  }

  const all = tickets ?? [];
  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-8 md:px-6">
      <div className="mx-auto flex max-w-[760px] flex-col gap-4">
        <StaffHead
          title={staff ? "Support tickets" : "Help from the developer"}
          note={staff ? "only you can see this" : "only you and Arjen see this"}
          lead={staff ? "Every support ticket. Only you and the person who opened it can see it." : "Write to Arjen about a problem with your account or MIMO. You get a notification when Arjen answers."}
        >
          {staff && (
            <Tiles
              tiles={[
                { value: all.filter((t) => t.status === "open" && t.last_from === "user").length, label: "waiting for you", tone: "co" },
                { value: all.filter((t) => t.status === "open" && t.last_from === "staff").length, label: "you answered", tone: "ok" },
                { value: all.filter((t) => t.status === "closed").length, label: "closed" },
              ]}
            />
          )}
          <div className="flex flex-wrap items-center gap-2">
            {!staff && !creating && (
              <button type="button" onClick={() => setCreating(true)} className="press tap inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-co px-4 font-semibold text-white">
                <Icon name="plus" size={18} /> New ticket
              </button>
            )}
            <Chips
              label="Show"
              value={filter}
              onChange={setFilter}
              options={[
                { id: "open", label: "Open" },
                { id: "all", label: "All tickets" },
              ]}
            />
          </div>
        </StaffHead>
        {creating && (
          <form onSubmit={(e) => void create(e)} className="card flex flex-col gap-3 p-4 md:p-5">
            <div>
              <p className="text-[14px] first-letter:uppercase leading-none text-co">new ticket</p>
              <h3 className="headword mt-1 text-[21px] leading-tight">What can Arjen help with?</h3>
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="label">What is it about?</span>
              <input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120} placeholder="For example: my progress is gone" className="input" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="label">Tell Arjen what happened</span>
              <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} maxLength={4000} className="input py-3" />
            </label>
            <p className="text-[13px] text-mute">Don’t write passwords or private things like your address.</p>
            {problem && <p className="rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad">{problem}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCreating(false)} className="tap min-h-[44px] rounded-xl px-4 font-semibold text-mute hover:bg-soft">
                Cancel
              </button>
              <button type="submit" disabled={busy || !subject.trim() || !body.trim()} className="press tap min-h-[44px] rounded-xl bg-co px-5 font-semibold text-white disabled:opacity-40">
                Send
              </button>
            </div>
          </form>
        )}
        {tickets === null ? (
          <p className="py-6 text-[15px] text-mute">Loading…</p>
        ) : list.length === 0 ? (
          <div className="card flex flex-col items-center gap-1 px-4 py-10 text-center">
            <Icon name="help" size={28} className="text-co" />
            <p className="text-[18px] first-letter:uppercase text-mute">{staff ? "no tickets. all quiet." : "no tickets yet."}</p>
          </div>
        ) : (
          <ul className="card divide-y divide-line overflow-hidden">
            {list.map((t) => {
              const st = stateOf(t);
              return (
                <li key={t.id}>
                  <button type="button" onClick={() => setCurrent(t.id)} className="tap flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-soft md:px-5">
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${st.dot}`} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15.5px] font-semibold">{t.subject}</span>
                      <span className="block text-[13px] text-mute">
                        {staff ? `${t.user_name} · ` : ""}
                        {when(t.updated_at)}
                        <span className="sm:hidden"> · {st.text}</span>
                      </span>
                    </span>
                    <span className={`hidden shrink-0 rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold sm:inline-flex ${st.look}`}>{st.text}</span>
                    <Icon name="chevron" size={18} className="shrink-0 text-mute" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
