"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { accountAction, accountTools, type AccountTools, type AdminUser } from "@/lib/admin";
import { Modal } from "../../ui/Modal";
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
  const [tools, setTools] = useState<AccountTools | null>(null);
  const [toolErr, setToolErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [removing, setRemoving] = useState<AdminUser | null>(null);
  const [typed, setTyped] = useState("");
  const [blockToo, setBlockToo] = useState(true);

  const loadTools = useCallback(async () => {
    try {
      setTools(await accountTools());
      setToolErr(null);
    } catch (e) {
      setToolErr(e instanceof Error ? e.message : "The account tools can’t be loaded.");
    }
  }, []);
  useEffect(() => {
    void loadTools();
  }, [loadTools]);

  const banned = useMemo(() => new Set(tools?.banned ?? []), [tools]);

  async function act(key: string, body: Parameters<typeof accountAction>[0]) {
    setBusy(key);
    setToolErr(null);
    try {
      await accountAction(body);
      await loadTools();
      reload();
      return true;
    } catch (e) {
      setToolErr(e instanceof Error ? e.message : "It didn’t work.");
      return false;
    } finally {
      setBusy(null);
    }
  }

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
        lead="Everyone who signed up, with their photo, when they joined and what they have done. Open a person to delete their account."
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
                      <span className="flex items-center gap-2">
                        <span className="truncate font-semibold">{u.name ?? "No name"}</span>
                        {banned.has(u.id) && <span className="shrink-0 rounded-md bg-badbg px-1.5 text-[11px] font-bold uppercase tracking-wide text-bad">banned</span>}
                      </span>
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
                      <div className="col-span-2 flex flex-wrap gap-2 border-t border-line pt-3 sm:col-span-4">
                        {!tools ? (
                          <p className="text-[13px] text-mute">Loading account tools…</p>
                        ) : tools.developers.includes(u.id) ? (
                          <p className="text-[13px] text-mute">A developer account can’t be banned or deleted.</p>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={busy !== null}
                              onClick={() => {
                                setTyped("");
                                setBlockToo(true);
                                setRemoving(u);
                              }}
                              className="tap btn min-h-[40px] border-2 border-bad px-3 text-[14px] font-semibold text-bad hover:bg-badbg disabled:opacity-50"
                            >
                              <Icon name="trash" size={16} />
                              Delete account and data
                            </button>
                          </>
                        )}
                      </div>
                    </dl>
                  )}
                </li>
              );
            })}
            {!list.length && <li className="px-4 py-6 text-center text-mute">No account matches “{q}”.</li>}
          </ul>
        </>
      )}

      {toolErr && (
        <p role="alert" className="rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad">
          {toolErr}
        </p>
      )}

      <Link href="/announcements?settings=bans" className="tap card flex min-h-[60px] items-center gap-3 px-4 py-3 hover:bg-soft">
        <Icon name="dock" size={20} className="shrink-0 text-co" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Bans, blocked emails and the history</span>
          <span className="block text-[13px] text-mute">They are in The Dock settings now.</span>
        </span>
        <Icon name="arrow" size={16} className="shrink-0 text-mute" />
      </Link>

      {removing && (
        <Modal role="alertdialog" label="Delete this account" onClose={busy ? () => {} : () => setRemoving(null)} width={440}>
          <h2 className="headword text-[24px] leading-tight">Delete {removing.name ?? "this account"}?</h2>
          <p className="mt-1.5 text-[15px] text-mute">
            Their account and all their MIMO data (words, answers, packs, settings, reports) go away for good. This can’t be undone.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (typed.trim() !== "DELETE") return;
              if (await act(`del-${removing.id}`, { action: "delete", userId: removing.id, confirm: "DELETE", blockEmail: blockToo })) setRemoving(null);
            }}
            className="mt-4"
          >
            <label htmlFor="dev-del" className="block text-[14px] font-semibold">
              Type DELETE to say yes
            </label>
            <input {...NO_FILL} id="dev-del" value={typed} onChange={(e) => setTyped(e.target.value)} className="input mt-1.5 tracking-widest" disabled={busy !== null} />
            <label className="mt-3 flex items-start gap-2.5 text-[14px]">
              <input type="checkbox" checked={blockToo} onChange={(e) => setBlockToo(e.target.checked)} disabled={busy !== null} className="mt-0.5 h-4 w-4 accent-[rgb(var(--co))]" />
              <span>
                <span className="font-semibold">Also block this email</span>
                <span className="block text-mute">They can’t come back with the same Google or ArjenHub account.</span>
              </span>
            </label>
            {toolErr && <p className="mt-2 text-[14px] text-bad">{toolErr}</p>}
            <div className="mt-4 flex flex-col gap-2 sm:flex-row-reverse">
              <button type="button" disabled={busy !== null} onClick={() => setRemoving(null)} className="btn btn-primary press min-h-[48px] flex-1">
                Keep it
              </button>
              <button
                type="submit"
                disabled={busy !== null || typed.trim() !== "DELETE"}
                className="btn press min-h-[48px] flex-1 border-2 border-bad font-semibold text-bad hover:bg-badbg disabled:opacity-40"
              >
                {busy ? "Deleting…" : "Delete forever"}
              </button>
            </div>
          </form>
        </Modal>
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
