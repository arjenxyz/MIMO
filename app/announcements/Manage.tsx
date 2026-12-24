"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { DEFAULT_SETTINGS, chatError, readSettings, type ChatChannelRow, type CommunitySettings, type MemberRole, type Role } from "@/lib/chat";
import { Icon } from "../ui/Icon";
import { ErrorNote, Panel, Switch } from "../dev/ui";
import { ModerationAdmin } from "./Moderation";
import { REASON_NAME, type Reason } from "@/lib/bot";

type Account = { id: string; name: string; avatar: string | null; developer: boolean };

const input = "min-h-[40px] w-full rounded-lg border border-line bg-paper px-2.5 text-[15px] outline-none focus:border-co";
const small = "tap inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-[14px] font-semibold";

function useData() {
  const [channels, setChannels] = useState<ChatChannelRow[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [given, setGiven] = useState<MemberRole[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [settings, setSettings] = useState<CommunitySettings>(DEFAULT_SETTINGS);
  const load = useCallback(async () => {
    const sb = createClient();
    const [c, r, g, a, s] = await Promise.all([
      sb.from("chat_channels").select("id,name,topic,position,archived,read_role,write_role").order("position").order("id"),
      sb.from("chat_roles").select("id,name,color,position,can_pin,can_moderate").order("position"),
      sb.from("chat_member_roles").select("user_id,role_id"),
      sb.rpc("announcement_members"),
      sb.from("app_flags").select("value").eq("key", "community_settings").maybeSingle(),
    ]);
    setChannels((c.data as ChatChannelRow[]) ?? []);
    setRoles((r.data as Role[]) ?? []);
    setGiven((g.data as MemberRole[]) ?? []);
    if (Array.isArray(a.data)) setAccounts(a.data as Account[]);
    setSettings(readSettings((s.data as { value?: unknown } | null)?.value));
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  return { channels, roles, given, accounts, settings, load };
}

async function call(fn: string, args: Record<string, unknown>): Promise<string | null> {
  const { error } = await createClient().rpc(fn, args);
  return error ? chatError(error.message) : null;
}

function RoleSelect({ value, roles, onChange, label }: { value: number | null; roles: Role[]; onChange: (v: number | null) => void; label: string }) {
  return (
    <label className="flex flex-col gap-1 text-[13px] font-semibold text-mute">
      {label}
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)} className={input}>
        <option value="">Every signed-in member</option>
        {roles.map((r) => (
          <option key={r.id} value={r.id}>
            Only {r.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Channels: add, rename, reorder, archive, and who may read or write. */
export function ChannelsAdmin({ edit }: { edit?: string | null }) {
  const { channels, roles, load } = useData();
  const [draft, setDraft] = useState<ChatChannelRow | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // Opened from a channel's gear or the + beside Community: start editing straight away.
  const started = useRef(false);
  useEffect(() => {
    if (started.current || !edit) return;
    if (edit === "new") {
      started.current = true;
      setIsNew(true);
      setDraft({ id: "", name: "", topic: "", position: (channels.at(-1)?.position ?? 0) + 1, archived: false, read_role: null, write_role: null });
      return;
    }
    const c = channels.find((x) => x.id === edit);
    if (c) {
      started.current = true;
      setIsNew(false);
      setDraft({ ...c });
    }
  }, [edit, channels]);
  async function save() {
    if (!draft) return;
    const e = await call("channel_save", {
      p_id: draft.id,
      p_name: draft.name,
      p_topic: draft.topic,
      p_position: draft.position,
      p_archived: draft.archived,
      p_read_role: draft.read_role,
      p_write_role: draft.write_role,
    });
    if (e) return setErr(e);
    setErr(null);
    setDraft(null);
    void load();
  }
  async function move(c: ChatChannelRow, by: number) {
    const list = channels.filter((x) => !x.archived);
    const i = list.findIndex((x) => x.id === c.id);
    const j = i + by;
    if (j < 0 || j >= list.length) return;
    const other = list[j];
    await call("channel_save", { ...args(c), p_position: other.position === c.position ? other.position + by : other.position });
    await call("channel_save", { ...args(other), p_position: c.position });
    void load();
  }
  const args = (c: ChatChannelRow) => ({ p_id: c.id, p_name: c.name, p_topic: c.topic, p_position: c.position, p_archived: c.archived, p_read_role: c.read_role, p_write_role: c.write_role });
  const roleName = (id: number | null) => (id === null ? "everyone signed in" : `only ${roles.find((r) => r.id === id)?.name ?? "a removed role"}`);
  return (
    <Panel
      title="Channels"
      aside={
        <button
          type="button"
          onClick={() => {
            setIsNew(true);
            setDraft({ id: "", name: "", topic: "", position: (channels.at(-1)?.position ?? 0) + 1, archived: false, read_role: null, write_role: null });
          }}
          className={`${small} bg-co text-white`}
        >
          <Icon name="plus" size={15} /> New channel
        </button>
      }
    >
      <ErrorNote>{err}</ErrorNote>
      <ul className="flex flex-col gap-2">
        {channels.map((c) => (
          <li key={c.id} className={`flex flex-wrap items-center gap-2 rounded-xl border border-line px-3 py-2 ${c.archived ? "opacity-60" : ""}`}>
            <Icon name="hash" size={17} className="text-mute" />
            <span className="min-w-[200px] flex-1">
              <span className="font-semibold">{c.name}</span>
              {c.archived && <span className="ml-2 text-[12.5px] text-mute">archived</span>}
              <span className="block text-[13px] text-mute">
                read: {roleName(c.read_role)} · write: {roleName(c.write_role)}
              </span>
            </span>
            <span className="ml-auto flex items-center gap-1">
            {!c.archived && (
              <>
                <button type="button" onClick={() => void move(c, -1)} aria-label="Move up" className="tap grid h-9 w-9 place-items-center rounded-lg hover:bg-soft">
                  <Icon name="chevron" size={16} className="-rotate-90" />
                </button>
                <button type="button" onClick={() => void move(c, 1)} aria-label="Move down" className="tap grid h-9 w-9 place-items-center rounded-lg hover:bg-soft">
                  <Icon name="chevron" size={16} className="rotate-90" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                setIsNew(false);
                setDraft({ ...c });
              }}
              className={`${small} bg-soft`}
            >
              <Icon name="edit" size={15} /> Edit
            </button>
            </span>
          </li>
        ))}
      </ul>
      {draft && (
        <div className="mt-3 flex flex-col gap-2 rounded-xl bg-soft p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-[13px] font-semibold text-mute">
              Name
              <input
                value={draft.name}
                onChange={(e) => {
                  const name = e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+/, "").slice(0, 30);
                  setDraft({ ...draft, name, id: isNew ? name : draft.id });
                }}
                placeholder="for example: book-club"
                className={input}
              />
            </label>
            <label className="flex flex-col gap-1 text-[13px] font-semibold text-mute">
              Topic
              <input value={draft.topic} onChange={(e) => setDraft({ ...draft, topic: e.target.value.slice(0, 200) })} className={input} />
            </label>
            <RoleSelect label="Who can read" value={draft.read_role} roles={roles} onChange={(v) => setDraft({ ...draft, read_role: v })} />
            <RoleSelect label="Who can write" value={draft.write_role} roles={roles} onChange={(v) => setDraft({ ...draft, write_role: v })} />
          </div>
          {!isNew && (
            <label className="flex items-center gap-2 text-[14px]">
              <input type="checkbox" checked={draft.archived} onChange={(e) => setDraft({ ...draft, archived: e.target.checked })} className="h-4 w-4 accent-[rgb(var(--co))]" />
              Archived: hidden from the list, its messages are kept
            </label>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDraft(null)} className={`${small} text-mute hover:bg-paper`}>
              Cancel
            </button>
            <button type="button" disabled={draft.name.length < 2} onClick={() => void save()} className={`${small} bg-co text-white disabled:opacity-40`}>
              Save
            </button>
          </div>
        </div>
      )}
    </Panel>
  );
}

/** Roles: colour, what they may do, and who has them. */
export function RolesAdmin() {
  const { roles, given, accounts, load } = useData();
  const [draft, setDraft] = useState<(Omit<Role, "id"> & { id: number | null }) | null>(null);
  const [members, setMembers] = useState<number | null>(null);
  const [q, setQ] = useState("");
  const [err, setErr] = useState<string | null>(null);
  async function save() {
    if (!draft) return;
    const e = await call("role_save", { p_id: draft.id, p_name: draft.name, p_color: draft.color, p_position: draft.position, p_can_pin: draft.can_pin, p_can_moderate: draft.can_moderate });
    if (e) return setErr(e);
    setErr(null);
    setDraft(null);
    void load();
  }
  const people = accounts.filter((a) => !a.developer && a.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 30);
  return (
    <Panel
      title="Roles"
      aside={
        <button
          type="button"
          onClick={() => setDraft({ id: null, name: "", color: "#3b5bdb", position: roles.length + 1, can_pin: false, can_moderate: false })}
          className={`${small} bg-co text-white`}
        >
          <Icon name="plus" size={15} /> New role
        </button>
      }
    >
      <ErrorNote>{err}</ErrorNote>
      {roles.length === 0 && <p className="text-[15px] text-mute">No roles yet. A role gives members a colour and, if you want, the power to pin or moderate.</p>}
      <ul className="flex flex-col gap-2">
        {roles.map((r) => {
          const count = given.filter((g) => g.role_id === r.id).length;
          return (
            <li key={r.id} className="rounded-xl border border-line px-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="h-4 w-4 shrink-0 rounded-full" style={{ backgroundColor: r.color }} aria-hidden="true" />
                <span className="min-w-[200px] flex-1">
                  <span className="font-semibold" style={{ color: r.color }}>
                    {r.name}
                  </span>
                  <span className="block text-[13px] text-mute">
                    {count} {count === 1 ? "member" : "members"} · {r.can_moderate ? "can delete messages and mute" : r.can_pin ? "can pin messages" : "colour only"}
                  </span>
                </span>
                <span className="ml-auto flex items-center gap-1.5">
                <button type="button" onClick={() => setMembers(members === r.id ? null : r.id)} className={`${small} bg-soft`}>
                  <Icon name="users" size={15} /> Members
                </button>
                <button type="button" onClick={() => setDraft({ ...r })} className={`${small} bg-soft`}>
                  <Icon name="edit" size={15} /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!window.confirm(`Remove the role “${r.name}”? Members keep their accounts; they only lose this role.`)) return;
                    void call("role_delete", { p_id: r.id }).then((e) => (e ? setErr(e) : load()));
                  }}
                  aria-label={`Remove ${r.name}`}
                  className="tap grid h-9 w-9 place-items-center rounded-lg text-bad hover:bg-badbg"
                >
                  <Icon name="trash" size={16} />
                </button>
                </span>
              </div>
              {members === r.id && (
                <div className="mt-2 rounded-lg bg-soft p-2">
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search members" aria-label="Search members" className={`${input} mb-2`} />
                  <ul className="flex max-h-[260px] flex-col gap-0.5 overflow-y-auto">
                    {people.map((a) => {
                      const has = given.some((g) => g.user_id === a.id && g.role_id === r.id);
                      return (
                        <li key={a.id}>
                          <label className="flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg px-2 text-[14.5px] hover:bg-paper">
                            <input
                              type="checkbox"
                              checked={has}
                              onChange={() => void call("role_give", { p_user: a.id, p_role: r.id, p_on: !has }).then((e) => (e ? setErr(e) : load()))}
                              className="h-4 w-4 accent-[rgb(var(--co))]"
                            />
                            {a.name}
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {draft && (
        <div className="mt-3 flex flex-col gap-2 rounded-xl bg-soft p-3">
          <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
            <label className="flex flex-col gap-1 text-[13px] font-semibold text-mute">
              Name
              <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value.slice(0, 30) })} placeholder="for example: Helper" className={input} />
            </label>
            <label className="flex flex-col gap-1 text-[13px] font-semibold text-mute">
              Colour
              <input type="color" value={draft.color} onChange={(e) => setDraft({ ...draft, color: e.target.value })} className="h-10 w-16 cursor-pointer rounded-lg border border-line bg-paper" />
            </label>
            <label className="flex flex-col gap-1 text-[13px] font-semibold text-mute">
              Order
              <input type="number" value={draft.position} onChange={(e) => setDraft({ ...draft, position: Number(e.target.value) || 0 })} className={`${input} w-20`} />
            </label>
          </div>
          <label className="flex items-center gap-2 text-[14px]">
            <input type="checkbox" checked={draft.can_pin} onChange={(e) => setDraft({ ...draft, can_pin: e.target.checked })} className="h-4 w-4 accent-[rgb(var(--co))]" />
            Can pin messages
          </label>
          <label className="flex items-center gap-2 text-[14px]">
            <input type="checkbox" checked={draft.can_moderate} onChange={(e) => setDraft({ ...draft, can_moderate: e.target.checked })} className="h-4 w-4 accent-[rgb(var(--co))]" />
            Can moderate: delete messages, mute members, see reports in the chat
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDraft(null)} className={`${small} text-mute hover:bg-paper`}>
              Cancel
            </button>
            <button type="button" disabled={!draft.name.trim()} onClick={() => void save()} className={`${small} bg-co text-white disabled:opacity-40`}>
              Save
            </button>
          </div>
        </div>
      )}
    </Panel>
  );
}

/** The bot and the welcome line. */
export function SettingsAdmin() {
  const { settings, load } = useData();
  const [draft, setDraft] = useState<CommunitySettings | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const s = draft ?? settings;
  async function save(next: CommunitySettings) {
    setDraft(next);
    const e = await call("community_settings_save", { p: next });
    if (e) return setErr(e);
    setErr(null);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2000);
    void load();
  }
  return (
    <Panel title="Bot and community settings" aside={saved ? "saved" : undefined}>
      <ErrorNote>{err}</ErrorNote>
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <span>
            <span className="font-semibold">Word of the day</span>
            <span className="block text-[13px] text-mute">The bot posts one Oxford 3000 word in #word-of-the-day.</span>
          </span>
          <Switch on={s.wotd_on} label="Word of the day" onClick={() => void save({ ...s, wotd_on: !s.wotd_on })} />
        </div>
        <div className="flex items-center justify-between gap-3">
          <span>
            <span className="font-semibold">Question of the day</span>
            <span className="block text-[13px] text-mute">After the word, the bot asks for a sentence with it in #english-practice, or in #general while that channel is closed.</span>
          </span>
          <Switch on={s.question_on && s.wotd_on} label="Question of the day" onClick={() => void save({ ...s, question_on: !s.question_on })} />
        </div>
        <label className="flex items-center justify-between gap-3">
          <span>
            <span className="font-semibold">Time (Turkey)</span>
            <span className="block text-[13px] text-mute">The daily schedule runs at 9:00; a later time posts when someone opens MIMO after it.</span>
          </span>
          <select value={s.wotd_hour} onChange={(e) => void save({ ...s, wotd_hour: Number(e.target.value) })} className="min-h-[40px] rounded-lg border border-line bg-paper px-2">
            {Array.from({ length: 24 }, (_, h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, "0")}:00
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center justify-between gap-3">
          <span>
            <span className="font-semibold">Update notes</span>
            <span className="block text-[13px] text-mute">The bot posts in #updates when a new version is live.</span>
          </span>
          <Switch on={s.updates_on} label="Update notes" onClick={() => void save({ ...s, updates_on: !s.updates_on })} />
        </div>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Welcome line in #general</span>
          <textarea value={s.welcome} onChange={(e) => setDraft({ ...s, welcome: e.target.value.slice(0, 500) })} rows={3} placeholder="For example: Welcome! Say hello and tell us which words you’re learning." className="rounded-lg border border-line bg-paper px-2.5 py-2 text-[15px] outline-none focus:border-co" />
          <span className="flex justify-end">
            <button type="button" onClick={() => void save(s)} className={`${small} bg-co text-white`}>
              Save the welcome line
            </button>
          </span>
        </label>
      </div>
    </Panel>
  );
}

type Timeout = { user_id: string; until: string; reason: string | null };

/** Who is muted now, and a way to unmute. Reported messages live in #reports. */
export function MutesAdmin() {
  const { accounts } = useData();
  const [mutes, setMutes] = useState<Timeout[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(async () => {
    const { data } = await createClient().from("chat_timeouts").select("user_id,until,reason").gt("until", new Date().toISOString());
    setMutes((data as Timeout[] | null) ?? []);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const nameOf = (id: string) => accounts.find((a) => a.id === id)?.name ?? "A member";
  const why = (r: string) => (r.startsWith("MIMO bot: ") ? `MIMO bot, ${REASON_NAME[r.slice(10) as Reason] ?? "blocked messages"}` : r);
  return (
    <Panel title="Muted members" aside={`${mutes.length}`}>
      <ErrorNote>{err}</ErrorNote>
      {mutes.length === 0 ? (
        <p className="text-[15px] text-mute">Nobody is muted. A muted member can read but can’t write or react. Mute someone from a message’s menu or from #reports.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {mutes.map((m) => (
            <li key={m.user_id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line px-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="font-semibold">{nameOf(m.user_id)}</span>
                <span className="block text-[13px] text-mute">
                  until {new Date(m.until).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  {m.reason ? ` · ${why(m.reason)}` : ""}
                </span>
              </span>
              <button
                type="button"
                onClick={() => void call("chat_timeout", { p_user: m.user_id, p_minutes: 0 }).then((e) => (e ? setErr(e) : load()))}
                className={`${small} bg-soft`}
              >
                Unmute
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** A member's roles, ticked on and off from their profile card. */
export function RolePicker({ user }: { user: string }) {
  const { roles, given, load } = useData();
  const [err, setErr] = useState<string | null>(null);
  if (!roles.length) return <p className="text-[13.5px] text-mute">No roles yet. Make one in Community settings.</p>;
  return (
    <div>
      <ErrorNote>{err}</ErrorNote>
      <div className="flex flex-wrap gap-1.5">
        {roles.map((r) => {
          const has = given.some((g) => g.user_id === user && g.role_id === r.id);
          return (
            <button
              key={r.id}
              type="button"
              aria-pressed={has}
              onClick={() => void call("role_give", { p_user: user, p_role: r.id, p_on: !has }).then((e) => (e ? setErr(e) : load()))}
              className={`tap inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-[13.5px] font-semibold ${has ? "border-transparent text-white" : "border-line bg-paper text-ink hover:bg-soft"}`}
              style={has ? { backgroundColor: r.color } : undefined}
            >
              {has ? <Icon name="check" size={13} /> : <span className="h-2 w-2 rounded-full" style={{ backgroundColor: r.color }} aria-hidden="true" />}
              {r.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const SETTINGS_TABS = [
  { id: "channels", label: "Channels", icon: "hash" },
  { id: "roles", label: "Roles", icon: "users" },
  { id: "bot", label: "Bot and settings", icon: "bolt" },
  { id: "guard", label: "Moderation", icon: "eye" },
  { id: "mutes", label: "Muted members", icon: "lock" },
] as const;
export type SettingsTab = (typeof SETTINGS_TABS)[number]["id"];

/** Community settings, opened from the channel list, like a chat app's server settings. */
export function CommunitySettingsSheet({ tab: first, edit, onClose }: { tab: SettingsTab; edit?: string | null; onClose: () => void }) {
  const [tab, setTab] = useState<SettingsTab>(first);
  const closeBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeBtn.current?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label="Community settings" className="fixed inset-0 z-[70] flex flex-col bg-paper md:flex-row">
      <aside className="shrink-0 border-line bg-[rgb(247_248_252)] px-3 pb-2 pt-3 md:flex md:w-[260px] md:flex-col md:border-r md:px-4 md:pt-6">
        <div className="flex items-center gap-2 md:block">
          <div className="min-w-0 flex-1">
            <p className="text-[14px] first-letter:uppercase leading-none text-co">only you can change this</p>
            <h2 className="headword mt-1 text-[22px] leading-tight md:text-[24px]">Community settings</h2>
          </div>
          <button ref={closeBtn} type="button" onClick={onClose} aria-label="Close settings" className="tap grid h-10 w-10 shrink-0 place-items-center rounded-full bg-paper text-ink shadow-[0_1px_2px_rgb(var(--ink)/0.08)] md:hidden">
            <Icon name="close" size={20} />
          </button>
        </div>
        <nav aria-label="Settings" className="-mx-1 mt-3 flex gap-1 overflow-x-auto px-1 pb-1 md:mt-5 md:flex-col md:overflow-visible">
          {SETTINGS_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-current={tab === t.id ? "page" : undefined}
              className={`tap flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl px-3 text-left text-[15px] ${tab === t.id ? "bg-ink/[0.07] font-semibold text-ink" : "text-mute hover:bg-ink/[0.04] hover:text-ink"}`}
            >
              <Icon name={t.icon} size={17} />
              {t.label}
            </button>
          ))}
        </nav>
        <p className="mt-auto hidden text-[13px] leading-snug text-mute md:block">Every change is written to #audit-log. Reported messages are in #reports.</p>
      </aside>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-10 pt-3 md:px-8 md:pt-6">
        <div className="mx-auto flex max-w-[760px] flex-col gap-4">
          <div className="hidden justify-end md:flex">
            <button type="button" onClick={onClose} className="tap inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-line px-3.5 text-[14px] font-semibold hover:bg-soft">
              <Icon name="close" size={16} /> Close
              <span className="text-[12px] font-normal text-mute">Esc</span>
            </button>
          </div>
          {tab === "channels" && <ChannelsAdmin edit={edit} />}
          {tab === "roles" && <RolesAdmin />}
          {tab === "bot" && <SettingsAdmin />}
          {tab === "guard" && <ModerationAdmin />}
          {tab === "mutes" && <MutesAdmin />}
        </div>
      </div>
    </div>
  );
}
