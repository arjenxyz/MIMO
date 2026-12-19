"use client";

import { useMemo, useState } from "react";
import type { AdminUser } from "@/lib/admin";
import { Icon } from "../../ui/Icon";
import { ModuleHeader, ago, day } from "../ui";
import { Avatar } from "./Overview";
import { NO_FILL } from "@/lib/noFill";

const SORTS = [
  { id: "new", label: "Newest" },
  { id: "active", label: "Last active" },
  { id: "answers", label: "Most answers" },
] as const;
type Sort = (typeof SORTS)[number]["id"];

const PROVIDER: Record<string, string> = { google: "Google", email: "ArjenHub", github: "GitHub", discord: "Discord", linkedin_oidc: "LinkedIn" };

function lastActive(u: AdminUser) {
  return Math.max(u.last_review ? Date.parse(u.last_review) : 0, u.last_sign_in_at ? Date.parse(u.last_sign_in_at) : 0);
}

export function Users({ users, reload }: { users: AdminUser[] | null; reload: () => void }) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("new");
  const [open, setOpen] = useState<string | null>(null);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const rows = (users ?? []).filter(
      (u) => !needle || (u.email ?? "").toLowerCase().includes(needle) || (u.name ?? "").toLowerCase().includes(needle),
    );
    return [...rows].sort((a, b) =>
      sort === "new"
        ? Date.parse(b.created_at) - Date.parse(a.created_at)
        : sort === "active"
          ? lastActive(b) - lastActive(a)
          : b.reviews - a.reviews,
    );
  }, [users, q, sort]);

  return (
    <div className="flex flex-col gap-4">
      <ModuleHeader
        title="Users"
        lead="Everyone who signed up, with their photo, when they joined and what they have done. Nothing here changes an account."
        action={
          <button type="button" onClick={reload} className="tap btn btn-ghost min-h-[40px] px-3 text-[14px]">
            <Icon name="refresh" size={16} /> Refresh
          </button>
        }
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Search by name or email</span>
          <Icon name="search" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mute" />
          <input {...NO_FILL} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or email" className="input pl-10" />
        </label>
        <div role="radiogroup" aria-label="Sort" className="flex gap-1 rounded-xl bg-soft p-1">
          {SORTS.map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={sort === s.id}
              onClick={() => setSort(s.id)}
              className={`tap min-h-[40px] flex-1 whitespace-nowrap rounded-lg px-3 text-[14px] font-medium transition-colors ${
                sort === s.id ? "bg-paper text-ink shadow-sm" : "text-mute hover:text-ink"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {!users ? (
        <p className="text-mute">Loading accounts…</p>
      ) : (
        <>
          <p className="text-[13px] text-mute">
            {list.length === users.length ? `${users.length} accounts` : `${list.length} of ${users.length} accounts`}
          </p>
          <ul className="card divide-y divide-line overflow-hidden">
            {list.map((u, i) => {
              const expanded = open === u.id;
              return (
                <li key={u.id} className="rise" style={{ animationDelay: `${Math.min(i, 12) * 25}ms` }}>
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setOpen(expanded ? null : u.id)}
                    className="dev-row tap flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-soft"
                  >
                    <Avatar user={u} size={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{u.name ?? "No name"}</span>
                      <span className="block truncate text-[13px] text-mute">{u.email ?? "No email"}</span>
                    </span>
                    <span className="hidden shrink-0 text-right text-[13px] text-mute sm:block">
                      <span className="block">Joined {day(u.created_at)}</span>
                      <span className="block">Active {ago(lastActive(u) ? new Date(lastActive(u)).toISOString() : null)}</span>
                    </span>
                    <Icon name="arrow" size={16} className={`shrink-0 text-mute transition-transform ${expanded ? "rotate-90" : ""}`} />
                  </button>
                  {expanded && (
                    <dl className="pop grid grid-cols-2 gap-x-4 gap-y-3 bg-soft/60 px-4 py-4 text-[14px] sm:grid-cols-4">
                      <Fact label="Signed up with" value={PROVIDER[u.provider] ?? u.provider} />
                      <Fact label="Joined" value={`${day(u.created_at)} · ${new Date(u.created_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`} />
                      <Fact label="Last sign-in" value={ago(u.last_sign_in_at)} />
                      <Fact label="Last answer" value={ago(u.last_review)} />
                      <Fact label="Packs" value={u.packs} />
                      <Fact label="Words studied" value={u.senses} />
                      <Fact label="Answers" value={`${u.reviews} · ${u.reviews_7d} this week`} />
                      <Fact label="New words a day" value={u.daily_new ?? "Not set"} />
                    </dl>
                  )}
                </li>
              );
            })}
            {!list.length && <li className="px-4 py-6 text-center text-mute">No account matches “{q}”.</li>}
          </ul>
        </>
      )}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] text-mute">{label}</dt>
      <dd className="truncate font-medium tabular-nums">{value}</dd>
    </div>
  );
}
