"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { daysSince, useOnline, type Online } from "@/lib/presence";
import { createClient } from "@/lib/supabase/client";
import { Icon } from "../ui/Icon";

type Role = "developer" | "bot" | "verified" | "guest";
/** A registered account, as the server shares it: no email, nothing private. */
export type Account = { id: string; name: string; avatar: string | null; joined: string | null; developer: boolean };
export type Member = { key: string; name: string; pic: string | null; role: Role; joined: string | null; online: boolean; you: boolean };

const ROLE: Record<Role, { group: string; chip: string; note: string }> = {
  developer: { group: "Developer", chip: "Developer", note: "Makes MIMO and writes the news." },
  bot: { group: "Bot", chip: "Bot", note: "Posts in #updates when something new is live." },
  verified: { group: "Verified members", chip: "Verified member", note: "Signed in to MIMO." },
  guest: { group: "Unverified members", chip: "Unverified member", note: "Not signed in yet." },
};

/** Developer first, then the bot, then signed-in members, then guests, then accounts that are away. */
export function members(online: Online[], myKey: string | null, accounts: Account[] = []): Member[] {
  const dev = online.find((o) => o.d);
  const devAccount = accounts.find((a) => a.developer);
  const out: Member[] = [
    {
      key: "dev",
      name: "Arjen",
      pic: dev?.a ?? devAccount?.avatar ?? null,
      role: "developer",
      joined: dev?.j ?? devAccount?.joined ?? null,
      online: Boolean(dev),
      you: Boolean(dev && dev.k === myKey),
    },
    { key: "bot", name: "MIMO", pic: null, role: "bot", joined: null, online: true, you: false },
  ];
  const rest = online
    .filter((o) => !o.d)
    .map<Member>((o) => ({ key: o.k, name: o.n, pic: o.a, role: o.v ? "verified" : "guest", joined: o.j, online: true, you: o.k === myKey }))
    .sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === "verified" ? -1 : 1));
  const here = new Set(online.map((o) => o.k));
  const away = accounts
    .filter((a) => !a.developer && !here.has(a.id))
    .map<Member>((a) => ({ key: a.id, name: a.name, pic: a.avatar, role: "verified", joined: a.joined, online: false, you: a.id === myKey }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return [...out, ...rest, ...away];
}

/** Every registered account, read once when the list opens and again every few minutes. */
function useAccounts(): Account[] {
  const [list, setList] = useState<Account[]>([]);
  useEffect(() => {
    let stop = false;
    const read = async () => {
      try {
        const { data } = await createClient().rpc("announcement_members");
        if (!stop && Array.isArray(data)) setList(data as Account[]);
      } catch {}
    };
    void read();
    const t = window.setInterval(read, 5 * 60_000);
    return () => {
      stop = true;
      window.clearInterval(t);
    };
  }, []);
  return list;
}

function Face({ m, size }: { m: Member; size: number }) {
  const [broken, setBroken] = useState(false);
  const box = { width: size, height: size };
  if (m.role === "bot")
    return (
      <span style={box} className="grid shrink-0 place-items-center rounded-xl border-2 border-ink bg-co text-white">
        <svg viewBox="0 0 32 32" style={{ width: size * 0.7, height: size * 0.7 }} aria-hidden="true">
          <path d="M16 4v4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" />
          <circle cx="16" cy="3.6" r="1.8" fill="rgb(var(--hl))" stroke="currentColor" strokeWidth={1.6} />
          <rect x="6" y="9" width="20" height="16" rx="5" fill="rgb(var(--paper))" stroke="currentColor" strokeWidth={2.2} />
          <circle cx="12" cy="16" r="2" fill="rgb(var(--ink))" />
          <circle cx="20" cy="16" r="2" fill="rgb(var(--ink))" />
          <path d="M12.5 20.8c2 1.3 5 1.3 7 0" fill="none" stroke="rgb(var(--ink))" strokeWidth={1.8} strokeLinecap="round" />
        </svg>
      </span>
    );
  if (m.pic && !broken)
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={m.pic} alt="" style={box} referrerPolicy="no-referrer" onError={() => setBroken(true)} className="shrink-0 rounded-xl border-2 border-ink object-cover" />
    );
  return (
    <span
      style={{ ...box, fontSize: size * 0.46 }}
      className={`grid shrink-0 place-items-center rounded-xl border-2 font-serif font-bold uppercase ${
        m.role === "guest" ? "border-line bg-soft text-mute" : "border-ink bg-hl text-ink"
      }`}
    >
      {Array.from(m.name)[0] ?? "?"}
    </span>
  );
}

/** One label style for every group in the side columns: small caps, a count, and a line to the edge. */
export function SectionLabel({ children, count }: { children: React.ReactNode; count?: number }) {
  return (
    <h3 className="flex items-center gap-2 px-2 pb-1.5 pt-1">
      <span className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-mute">{children}</span>
      {count !== undefined && <span className="rounded-md bg-soft px-1.5 text-[11px] font-semibold tabular-nums text-mute">{count}</span>}
      <span className="h-[2px] flex-1 rounded-full bg-line" aria-hidden="true" />
    </h3>
  );
}

/** The top of a side column: the same height and line as the chat's own header. */
export function ColumnHead({ children }: { children: React.ReactNode }) {
  return <div className="-mx-4 mb-3 flex h-14 shrink-0 items-center gap-2 border-b-2 border-line px-4 md:h-[64px]">{children}</div>;
}

function Dot({ on, className = "" }: { on: boolean; className?: string }) {
  return (
    <span
      className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-paper ${on ? "bg-ok" : "bg-line"} ${className}`}
      aria-hidden="true"
    />
  );
}

export function MemberList({ myKey, onPick }: { myKey: string | null; onPick: (m: Member) => void }) {
  const online = useOnline();
  const accounts = useAccounts();
  const all = useMemo(() => members(online, myKey, accounts), [online, myKey, accounts]);
  // Online people sit in their role group; the developer row stays first either way.
  const groups = [
    ...(["developer", "bot", "verified", "guest"] as Role[]).map((r) => ({
      id: r,
      label: ROLE[r].group,
      list: all.filter((m) => m.role === r && (m.online || r === "developer")),
    })),
    { id: "offline", label: "Offline", list: all.filter((m) => !m.online && m.role !== "developer") },
  ].filter((g) => g.list.length);
  const here = all.filter((m) => m.online && m.role !== "bot").length;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ColumnHead>
        <Icon name="users" size={20} className="text-co" />
        <h2 className="text-[16px] font-bold">Members</h2>
        <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border-2 border-line px-2 py-0.5 text-[12px] font-semibold text-mute">
          <span className="h-2 w-2 rounded-full bg-ok" aria-hidden="true" />
          {here} online
        </span>
      </ColumnHead>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {groups.map(({ id, label, list }) => (
          <section key={id} className="mb-3">
            <SectionLabel count={list.length}>{label}</SectionLabel>
            <ul>
              {list.map((m) => (
                <li key={m.key}>
                  <button
                    type="button"
                    onClick={() => onPick(m)}
                    className={`tap flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-2 text-left hover:bg-soft ${m.online ? "" : "opacity-55"}`}
                  >
                    <span className="relative">
                      <Face m={m} size={32} />
                      {m.role !== "bot" && <Dot on={m.online} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-[14.5px] font-medium ${m.role === "developer" ? "text-co" : ""}`}>
                        {m.name}
                        {m.you && <span className="font-normal text-mute"> (you)</span>}
                      </span>
                    </span>
                    {m.role === "bot" && (
                      <span className="inline-flex items-center gap-0.5 rounded-md border-2 border-ink bg-hl px-1 text-[10px] font-bold uppercase leading-[14px] text-ink">
                        <Icon name="check" size={10} />
                        bot
                      </span>
                    )}
                    {m.role === "verified" && <Icon name="check" size={14} className="text-co" />}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

const fmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** A member's card, like a chat app's profile: picture, role, and how long they've been here. */
export function ProfileCard({ m, onClose }: { m: Member; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  const days = daysSince(m.joined);
  const since = m.joined && !Number.isNaN(Date.parse(m.joined)) ? fmt.format(new Date(m.joined)) : null;
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-ink/30 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={m.name}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[340px] overflow-hidden rounded-2xl border-2 border-ink bg-paper shadow-[4px_5px_0_0_rgb(var(--ink)/0.9)]"
      >
        <div className={`relative h-[72px] ${m.role === "developer" || m.role === "bot" ? "bg-co" : m.role === "verified" ? "bg-hl" : "bg-soft"}`}>
          <button
            ref={close}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="tap absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full bg-paper/90 text-ink"
          >
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="px-4 pb-4">
          <span className="relative -mt-9 inline-block rounded-2xl bg-paper p-1">
            <Face m={m} size={64} />
            {m.role !== "bot" && <Dot on={m.online} className="h-4 w-4" />}
          </span>
          <h2 className="headword mt-1 text-[24px] leading-tight">
            {m.name}
            {m.you && <span className="font-sans text-[15px] font-normal text-mute"> (you)</span>}
          </h2>
          <p className="mt-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[12.5px] font-semibold ${
                m.role === "developer" ? "bg-co text-white" : m.role === "bot" ? "border-2 border-ink bg-hl text-ink" : m.role === "verified" ? "bg-soft text-co" : "bg-soft text-mute"
              }`}
            >
              {m.role === "verified" && <Icon name="check" size={12} />}
              {ROLE[m.role].chip}
            </span>
          </p>
          <p className="mt-2 text-[14px] text-mute">{ROLE[m.role].note}</p>
          <dl className="mt-3 grid gap-2 rounded-xl border-2 border-line p-3 text-[14px]">
            <div className="flex justify-between gap-3">
              <dt className="text-mute">{m.role === "guest" ? "First visit" : "Member since"}</dt>
              <dd className="text-right font-medium">{m.role === "bot" ? "20 December 2026" : since ?? "—"}</dd>
            </div>
            {m.role !== "bot" && days !== null && (
              <div className="flex justify-between gap-3">
                <dt className="text-mute">Days with MIMO</dt>
                <dd className="font-medium tabular-nums">{days === 0 ? "first day" : days}</dd>
              </div>
            )}
            <div className="flex justify-between gap-3">
              <dt className="text-mute">Now</dt>
              <dd className="font-medium">{m.online ? "online" : "away"}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}

/** A panel that slides in from one side on small screens. */
export function Drawer({ side, label, open, onClose, children }: { side: "left" | "right"; label: string; open: boolean; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={label}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 h-full w-full bg-ink/30" />
      <div
        className={`absolute inset-y-0 flex w-[84%] max-w-[320px] flex-col bg-paper px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)] shadow-xl ${
          side === "left" ? "drawer-l left-0 border-r-2 border-ink" : "drawer-r right-0 border-l-2 border-ink"
        }`}
      >
        {children}
      </div>
    </div>
  );
}
