"use client";

import { dockId, isFound } from "@/lib/accounts";
import { useState } from "react";
import { accountAction } from "@/lib/admin";
import { topRole } from "@/lib/chat";
import { Icon } from "../../ui/Icon";
import { ConfirmModal } from "../../ui/Modal";
import { call, dayOf, muteReason, when, type Account, type Dock } from "./data";
import { Block, Empty, Face, Page, Problem, Search, btn } from "./parts";

const MUTES = [
  [10, "10 minutes"],
  [60, "1 hour"],
  [1440, "1 day"],
  [10080, "7 days"],
] as const;

export function Members({ d }: { d: Dock }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [banning, setBanning] = useState<Account | null>(null);
  const [busy, setBusy] = useState(false);
  const list = d.accounts.filter((a) => isFound(a, q)).sort((a, b) => Number(b.developer) - Number(a.developer) || Date.parse(b.joined) - Date.parse(a.joined));
  const run = (fn: string, args: Record<string, unknown>) =>
    void call(fn, args).then((e) => {
      setErr(e);
      if (!e) void d.load();
    });
  return (
    <Page title="Members" lead="Everyone who can be in The Dock, newest first. Press a person for their roles, a mute or a ban.">
      <Problem>{err}</Problem>
      <Search value={q} onChange={setQ} label="Search members" />
      <p className="mb-1 mt-3 text-[14px] text-mute">{!d.ready ? "Loading…" : list.length === 1 ? "1 member" : `${list.length} members`}</p>
      <ul>
        {list.map((a) => {
          const role = topRole(a.id, d.roles, d.given);
          const mute = d.mutes.find((m) => m.user_id === a.id);
          const on = open === a.id;
          const body = (
            <>
              <Face name={a.name} avatar={a.avatar} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-semibold" style={role ? { color: role.color } : undefined}>
                  {a.name}
                </span>
                <span className="block truncate text-[14px] text-mute">{[dockId(a), `Joined ${dayOf(a.joined)}`].filter(Boolean).join(" · ")}</span>
              </span>
              {mute && <span className="shrink-0 rounded-full bg-warnbg px-2.5 py-0.5 text-[12.5px] font-bold text-warn">Muted</span>}
              {a.developer ? (
                <span className="shrink-0 rounded-full bg-co px-2.5 py-0.5 text-[12.5px] font-bold text-white">Developer</span>
              ) : (
                role && (
                  <span className="hidden shrink-0 rounded-full px-2.5 py-0.5 text-[12.5px] font-bold text-white sm:block" style={{ backgroundColor: role.color }}>
                    {role.name}
                  </span>
                )
              )}
            </>
          );
          return (
            <li key={a.id} className="border-t border-line first:border-0">
              {a.developer ? (
                <div className="flex min-h-[62px] items-center gap-3 px-2 py-2">{body}</div>
              ) : (
                <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : a.id)} className="tap flex min-h-[62px] w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-soft">
                  {body}
                  <Icon name="chevron" size={17} className={`shrink-0 text-mute transition-transform ${on ? "rotate-90" : ""}`} />
                </button>
              )}
              {on && !a.developer && (
                <div className="mb-3 flex flex-col gap-4 rounded-2xl bg-rail p-4">
                  <div>
                    <p className="mb-2 text-[14px] font-semibold">Roles</p>
                    {d.roles.length === 0 && <p className="text-[14.5px] text-mute">No roles yet.</p>}
                    <div className="flex flex-wrap gap-2">
                      {d.roles.map((r) => {
                        const has = d.given.some((g) => g.user_id === a.id && g.role_id === r.id);
                        return (
                          <button key={r.id} type="button" aria-pressed={has} onClick={() => run("role_give", { p_user: a.id, p_role: r.id, p_on: !has })} className={`tap inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold ${has ? "text-white" : "bg-paper ring-1 ring-line hover:bg-soft"}`} style={has ? { backgroundColor: r.color } : undefined}>
                            {has ? <Icon name="check" size={14} /> : <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: r.color }} aria-hidden="true" />}
                            {r.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <p className="mb-2 text-[14px] font-semibold">{mute ? `Muted until ${when(mute.until)}` : "Mute: can read, can’t write"}</p>
                    <div className="flex flex-wrap gap-2">
                      {mute ? (
                        <button type="button" onClick={() => run("chat_timeout", { p_user: a.id, p_minutes: 0 })} className={btn.main}>
                          Unmute
                        </button>
                      ) : (
                        MUTES.map(([min, label]) => (
                          <button key={min} type="button" onClick={() => run("chat_timeout", { p_user: a.id, p_minutes: min })} className="tap min-h-[42px] rounded-xl bg-paper px-3.5 text-[14.5px] font-semibold ring-1 ring-line hover:bg-soft">
                            {label}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                  <div>
                    <button type="button" onClick={() => setBanning(a)} className={btn.bad}>
                      <Icon name="block" size={16} /> Ban from MIMO
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {d.ready && list.length === 0 && <Empty icon="search">Nobody has this name.</Empty>}
      {banning && (
        <ConfirmModal
          title={`Ban ${banning.name}?`}
          text="They can’t sign in to MIMO any more: not The Dock, not their words. You can take it back in Bans."
          confirm="Ban"
          busy={busy}
          busyLabel="One moment…"
          onCancel={() => setBanning(null)}
          onConfirm={() => {
            setBusy(true);
            accountAction({ action: "ban", userId: banning.id })
              .then(() => {
                setErr(null);
                setOpen(null);
                return d.load();
              })
              .catch((e) => setErr(e instanceof Error ? e.message : "That didn’t work. Try again."))
              .finally(() => {
                setBusy(false);
                setBanning(null);
              });
          }}
        />
      )}
    </Page>
  );
}

export function Mutes({ d }: { d: Dock }) {
  const [err, setErr] = useState<string | null>(null);
  return (
    <Page title="Muted members" lead="They can read, but they can’t write or react until the time is over.">
      <Problem>{err}</Problem>
      {d.ready && d.mutes.length === 0 ? (
        <Empty icon="check">Nobody is muted. You can mute someone in Members, or from a message’s menu.</Empty>
      ) : (
        <Block>
          <ul>
            {d.mutes.map((m) => {
              const a = d.accounts.find((x) => x.id === m.user_id);
              const name = a?.name ?? "A member";
              const why = muteReason(m.reason);
              return (
                <li key={m.user_id} className="flex min-h-[64px] items-center gap-3 border-t border-line py-2 first:border-0">
                  <Face name={name} avatar={a?.avatar} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-semibold">{name}</span>
                    <span className="block text-[14px] leading-snug text-mute">
                      Until {when(m.until)}
                      {why ? ` · ${why}` : ""}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void call("chat_timeout", { p_user: m.user_id, p_minutes: 0 }).then((e) => {
                        setErr(e);
                        if (!e) void d.load();
                      })
                    }
                    className={btn.soft}
                  >
                    Unmute
                  </button>
                </li>
              );
            })}
          </ul>
        </Block>
      )}
    </Page>
  );
}
