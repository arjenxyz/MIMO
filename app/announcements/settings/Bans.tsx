"use client";

import { useCallback, useEffect, useState } from "react";
import { accountAction, accountTools, users as allUsers, type AccountTools, type AdminUser } from "@/lib/admin";
import { NO_FILL } from "@/lib/noFill";
import { dayOf, type Dock } from "./data";
import { Block, Empty, Face, Page, Problem, btn, input } from "./parts";

/** Bans count for the whole of MIMO: the account can't sign in. */
export function Bans({ d }: { d: Dock }) {
  const [tools, setTools] = useState<AccountTools | null>(null);
  const [people, setPeople] = useState<AdminUser[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pattern, setPattern] = useState("");
  const load = useCallback(async () => {
    try {
      const [t, u] = await Promise.all([accountTools(), allUsers()]);
      setTools(t);
      setPeople(u ?? []);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "The bans can’t be loaded right now.");
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  async function act(body: Parameters<typeof accountAction>[0]) {
    setBusy(true);
    setErr(null);
    try {
      await accountAction(body);
      await Promise.all([load(), d.load()]);
      return true;
    } catch (e) {
      setErr(e instanceof Error ? e.message : "That didn’t work. Try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page title="Bans" lead="A banned person can’t sign in to MIMO at all. To ban someone, open them in Members.">
      <Problem>{err}</Problem>
      <Block title="Banned accounts" aside={tools?.banned.length}>
        {!tools ? (
          !err && <p className="text-[15px] text-mute">Loading…</p>
        ) : tools.banned.length === 0 ? (
          <Empty icon="check">Nobody is banned.</Empty>
        ) : (
          <ul>
            {tools.banned.map((id) => {
              const u = people.find((x) => x.id === id);
              const name = u?.name ?? u?.email ?? "An account";
              return (
                <li key={id} className="flex min-h-[64px] items-center gap-3 border-t border-line py-2 first:border-0">
                  <Face name={name} avatar={u?.avatar} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-semibold">{name}</span>
                    {u?.email && <span className="block truncate text-[14px] text-mute">{u.email}</span>}
                  </span>
                  <button type="button" disabled={busy} onClick={() => void act({ action: "unban", userId: id })} className={btn.soft}>
                    Unban
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Block>
      <Block title="Blocked emails" note="These can’t make an account. Accounts that already use one are banned too." aside={tools?.emails.length}>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void act({ action: "email_ban", pattern }).then((ok) => ok && setPattern(""));
          }}
        >
          <input {...NO_FILL} value={pattern} onChange={(e) => setPattern(e.target.value)} placeholder="name@mail.com or @school.edu" aria-label="Email or domain to block" className={input} />
          <button type="submit" disabled={busy || !pattern.trim()} className={btn.main}>
            Block
          </button>
        </form>
        {tools && tools.emails.length > 0 && (
          <ul className="mt-3">
            {tools.emails.map((e) => (
              <li key={e.pattern} className="flex min-h-[54px] items-center gap-3 border-t border-line py-1.5 first:border-0">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15.5px] font-medium">{e.pattern}</span>
                  <span className="block text-[13.5px] text-mute">Since {dayOf(e.added_at)}</span>
                </span>
                <button type="button" disabled={busy} onClick={() => void act({ action: "email_unban", pattern: e.pattern })} className={btn.soft}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </Block>
    </Page>
  );
}
