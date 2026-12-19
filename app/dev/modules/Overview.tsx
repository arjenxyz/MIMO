"use client";

import type * as remote from "@/lib/store/remote";
import type { AdminPack, AdminUser } from "@/lib/admin";
import type { SectionLocks } from "@/lib/locks";
import { Icon } from "../../ui/Icon";
import { ModuleHeader, Panel, Tile, ago, day } from "../ui";
import type { ModuleId } from "../modules";
import { StatusBox } from "./StatusBox";
import { TestRoom } from "./TestRoom";

export function Overview({
  status,
  users,
  packs,
  locks,
  maintenanceOn,
  go,
}: {
  status: remote.DevStatus;
  users: AdminUser[] | null;
  packs: AdminPack[] | null;
  locks: SectionLocks;
  maintenanceOn: boolean;
  go: (m: ModuleId) => void;
}) {
  const lockedSections = Object.keys(locks).length;
  const hidden = packs?.filter((p) => p.hidden).length ?? 0;
  const lockedPacks = packs?.filter((p) => p.locked).length ?? 0;
  const newest = (users ?? []).slice(0, 5);
  const week = Date.now() - 7 * 86400000;
  const newThisWeek = (users ?? []).filter((u) => Date.parse(u.created_at) > week).length;

  const states = [
    {
      id: "maintenance" as const,
      label: "Maintenance",
      value: maintenanceOn ? "On" : "Off",
      warn: maintenanceOn,
      note: maintenanceOn ? "Others see the maintenance page" : "Everyone can use MIMO",
    },
    {
      id: "practice" as const,
      label: "Practice",
      value: status.practice_open ? "Open" : "Closed",
      warn: false,
      note: status.practice_open ? "Open to everyone" : "Only you see the passages",
    },
    {
      id: "sections" as const,
      label: "Menu sections",
      value: lockedSections ? `${lockedSections} locked` : "All open",
      warn: lockedSections > 0,
      note: lockedSections ? "Learners see the reason" : "Nothing is locked",
    },
    {
      id: "packs" as const,
      label: "Packs",
      value: packs ? `${packs.length - hidden} shown` : "…",
      warn: lockedPacks > 0,
      note: packs ? `${hidden} hidden · ${lockedPacks} locked` : "Loading",
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <ModuleHeader title="Overview" lead="Where MIMO stands right now. Each card opens its module." />

      <StatusBox />
      <TestRoom />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile value={status.learners.accounts} label="accounts" delay={40} />
        <Tile value={newThisWeek} label="new this week" tone={newThisWeek ? "text-ok" : ""} delay={80} />
        <Tile value={status.learners.active_7d} label="active in 7 days" delay={120} />
        <Tile value={status.learners.reviews_7d} label="answers in 7 days" delay={160} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {states.map((s, i) => (
          <button
            key={s.id}
            type="button"
            onClick={() => go(s.id)}
            className={`rise press tap card flex items-center justify-between gap-3 p-4 text-left transition-colors hover:bg-soft ${s.warn ? "border-warn/40" : ""}`}
            style={{ animationDelay: `${200 + i * 40}ms` }}
          >
            <span className="min-w-0">
              <span className="block text-[13px] text-mute">{s.label}</span>
              <span className={`block font-serif text-[22px] font-bold leading-tight ${s.warn ? "text-warn" : ""}`}>{s.value}</span>
              <span className="block truncate text-[13px] text-mute">{s.note}</span>
            </span>
            <Icon name="arrow" size={18} className="shrink-0 text-mute" />
          </button>
        ))}
      </div>

      <Panel title="Newest accounts" aside={users ? `${users.length} in total` : undefined} delay={380}>
        {!users ? (
          <p className="text-[14px] text-mute">Loading…</p>
        ) : newest.length ? (
          <ul className="flex flex-col">
            {newest.map((u) => (
              <li key={u.id} className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
                <Avatar user={u} size={34} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold">{u.name ?? u.email ?? "No name"}</span>
                  <span className="block truncate text-[13px] text-mute">Joined {day(u.created_at)}</span>
                </span>
                <span className="shrink-0 text-[13px] text-mute">{ago(u.last_review ?? u.last_sign_in_at)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[14px] text-mute">Nobody has signed up yet.</p>
        )}
        <button type="button" onClick={() => go("users")} className="tap mt-3 inline-flex items-center gap-1 text-[14px] font-semibold underline-offset-2 hover:underline">
          All accounts <Icon name="arrow" size={16} />
        </button>
      </Panel>

      <Panel title="Words" aside={`${status.words.live} of ${status.words.listed} live`} delay={420}>
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-[14px] text-mute">
          <span>Word requests waiting: {status.words.requests}</span>
          <span>Problem reports in 7 days: {status.words.reports}</span>
          <span>Last content added {ago(status.det.last_added)}</span>
        </div>
      </Panel>
    </div>
  );
}

export function Avatar({ user, size = 40 }: { user: Pick<AdminUser, "avatar" | "name" | "email">; size?: number }) {
  const initial = (user.name ?? user.email ?? "?").trim().charAt(0).toUpperCase();
  return user.avatar ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={user.avatar}
      alt=""
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      className="shrink-0 rounded-full border border-line object-cover"
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-full bg-co/15 font-semibold text-co"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {initial}
    </span>
  );
}
