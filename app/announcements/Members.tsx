"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { daysSince, useOnline, type Online } from "@/lib/presence";
import { Icon } from "../ui/Icon";

type Role = "developer" | "bot" | "verified" | "guest";
export type Member = { key: string; name: string; pic: string | null; role: Role; joined: string | null; online: boolean; you: boolean };

const ROLE: Record<Role, { group: string; chip: string; note: string }> = {
  developer: { group: "Developer", chip: "Developer", note: "Makes MIMO and writes the news." },
  bot: { group: "Bot", chip: "Bot", note: "Posts in #updates when something new is live." },
  verified: { group: "Verified members", chip: "Verified member", note: "Signed in to MIMO." },
  guest: { group: "Unverified members", chip: "Unverified member", note: "Not signed in yet." },
};

/** Developer first, then the bot, then signed-in members, then guests. */
export function members(online: Online[], myKey: string | null): Member[] {
  const dev = online.find((o) => o.d);
  const out: Member[] = [
    { key: "dev", name: "Arjen", pic: dev?.a ?? null, role: "developer", joined: dev?.j ?? null, online: Boolean(dev), you: Boolean(dev && dev.k === myKey) },
    { key: "bot", name: "MIMO", pic: null, role: "bot", joined: null, online: true, you: false },
  ];
  const rest = online
    .filter((o) => !o.d)
    .map<Member>((o) => ({ key: o.k, name: o.n, pic: o.a, role: o.v ? "verified" : "guest", joined: o.j, online: true, you: o.k === myKey }))
    .sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === "verified" ? -1 : 1));
  return [...out, ...rest];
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
  const all = useMemo(() => members(online, myKey), [online, myKey]);
  const groups = (["developer", "bot", "verified", "guest"] as Role[]).map((r) => ({ r, list: all.filter((m) => m.role === r) })).filter((g) => g.list.length);
  const here = all.filter((m) => m.online && m.role !== "bot").length;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="px-2 font-hand text-[17px] font-semibold leading-none text-co">members</p>
      <p className="mt-1 px-2 text-[12.5px] text-mute">
        {here} {here === 1 ? "person has" : "people have"} MIMO open now
      </p>
      <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
        {groups.map(({ r, list }) => (
          <section key={r} className="mb-3">
            <h3 className="px-2 pb-1 text-[11.5px] font-semibold uppercase tracking-wide text-mute">
              {ROLE[r].group} — {list.length}
            </h3>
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
                      <span className={`block truncate text-[14.5px] font-medium ${r === "developer" ? "text-co" : ""}`}>
                        {m.name}
                        {m.you && <span className="font-normal text-mute"> (you)</span>}
                      </span>
                    </span>
                    {r === "bot" && (
                      <span className="inline-flex items-center gap-0.5 rounded-md border-2 border-ink bg-hl px-1 text-[10px] font-bold uppercase leading-[14px] text-ink">
                        <Icon name="check" size={10} />
                        bot
                      </span>
                    )}
                    {r === "verified" && <Icon name="check" size={14} className="text-co" />}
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
          <dl className="mt-3 grid gap-2 rounded-xl border border-line p-3 text-[14px]">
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
        className={`absolute inset-y-0 flex w-[84%] max-w-[320px] flex-col bg-paper px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-[calc(1rem+env(safe-area-inset-top))] shadow-xl ${
          side === "left" ? "drawer-l left-0 border-r-2 border-ink" : "drawer-r right-0 border-l-2 border-ink"
        }`}
      >
        {children}
      </div>
    </div>
  );
}
