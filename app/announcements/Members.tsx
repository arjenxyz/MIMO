"use client";

import { useEffect, useMemo, useState } from "react";
import { daysSince, useOnline, type Online } from "@/lib/presence";
import { useAccounts, type Account } from "@/lib/accounts";
import { Icon } from "../ui/Icon";
import { CAST, friendOf } from "@/lib/cast";
import { PixelFace } from "../ui/pond/PixelFriend";

type Role = "developer" | "bot" | "verified" | "guest";
export type { Account };
export type Member = { key: string; name: string; pic: string | null; role: Role; joined: string | null; online: boolean; you: boolean };

export const ROLE: Record<Role, { group: string; chip: string; note: string }> = {
  developer: { group: "Developer", chip: "Developer", note: "Makes MIMO and writes the news." },
  bot: { group: "Mimo and friends", chip: "Bot", note: "" },
  verified: { group: "Verified members", chip: "Verified member", note: "Signed in to MIMO." },
  guest: { group: "Unverified members", chip: "Unverified member", note: "Not signed in yet." },
};

/** Developer first, then Mimo and its friends, then signed-in members, then guests, then accounts that are away. */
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
    ...CAST.map<Member>((f) => ({ key: `bot:${f.name}`, name: f.name, pic: null, role: "bot", joined: null, online: true, you: false })),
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

export function Face({ m, size, round = "rounded-full" }: { m: Member; size: number; round?: string }) {
  const [broken, setBroken] = useState(false);
  const box = { width: size, height: size };
  if (m.role === "bot")
    return (
      <span style={{ ...box, backgroundColor: friendOf(m.name).back }} className={`grid shrink-0 place-items-center ${round}`}>
        <PixelFace who={friendOf(m.name).who} className="h-[66%] w-[74%]" />
      </span>
    );
  if (m.pic && !broken)
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={m.pic} alt="" style={box} referrerPolicy="no-referrer" onError={() => setBroken(true)} className={`shrink-0 ${round} object-cover`} />
    );
  return (
    <span
      style={{ ...box, fontSize: size * 0.46 }}
      className={`grid shrink-0 place-items-center ${round} font-serif font-bold uppercase ${
        m.role === "guest" ? "bg-line text-mute" : "bg-hl text-ink"
      }`}
    >
      {Array.from(m.name)[0] ?? "?"}
    </span>
  );
}

function statusLine(m: Member): string {
  if (m.role === "bot") return friendOf(m.name).job;
  if (m.role === "developer") return m.online ? "Building MIMO" : "Away";
  if (m.role === "guest") return "Looking around";
  const d = daysSince(m.joined);
  return d === null ? (m.online ? "Learning" : "Away") : d === 0 ? "Joined today" : `With MIMO for ${d} ${d === 1 ? "day" : "days"}`;
}

/** One label style for every group in the side columns: small caps, a count, and a line to the edge. */
/** The name of a category that opens and closes. */
export function CategoryLabel({ children, shut, onShut, onMenu }: { children: React.ReactNode; shut: boolean; onShut: () => void; onMenu: (e: React.MouseEvent) => void }) {
  return (
    <button type="button" aria-expanded={!shut} onClick={onShut} onContextMenu={onMenu} className="tap flex min-h-[32px] w-full items-center gap-1 rounded-lg px-1.5 text-left text-[12px] font-bold uppercase tracking-[0.05em] text-mute hover:text-ink">
      <Icon name="chevron" size={13} className={`shrink-0 transition-transform ${shut ? "" : "rotate-90"}`} />
      <span className="truncate">{children}</span>
    </button>
  );
}

export function SectionLabel({ children, count }: { children: React.ReactNode; count?: number }) {
  return (
    <h3 className="px-2 pb-1 pt-2 text-[12px] font-bold uppercase tracking-[0.05em] text-mute">
      {children}
      {count !== undefined && <span className="font-semibold"> — {count}</span>}
    </h3>
  );
}

function Dot({ on, className = "" }: { on: boolean; className?: string }) {
  return (
    <span
      className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-rail ${on ? "bg-ok" : "bg-line"} ${className}`}
      aria-hidden="true"
    />
  );
}

/** A custom role from the community settings, shown as a coloured name and a chip. */
export type RoleTag = { name: string; color: string } | null;
/** With the class `role-name`: the colour of the role, made lighter on a dark page so it can be read. */
export const roleColor = (t: RoleTag | undefined) => (t ? ({ "--role": t.color } as React.CSSProperties) : undefined);

const SHUT = "mimo.dockOfflineShut";

export function MemberList({ myKey, onPick, tag }: { myKey: string | null; onPick: (m: Member) => void; tag?: (m: Member) => RoleTag }) {
  const online = useOnline();
  const accounts = useAccounts();
  const all = useMemo(() => members(online, myKey, accounts), [online, myKey, accounts]);
  const [shut, setShut] = useState(() => {
    try {
      return localStorage.getItem(SHUT) === "1";
    } catch {
      return false;
    }
  });
  const flip = () => {
    setShut(!shut);
    try {
      localStorage.setItem(SHUT, shut ? "0" : "1");
    } catch {
      // Not kept then.
    }
  };
  // People first, then MIMO and its friends, then the accounts that are away. The developer row stays on top either way.
  const groups = [
    { id: "developer", label: "Developer", list: all.filter((m) => m.role === "developer") },
    { id: "verified", label: "Online", list: all.filter((m) => m.role === "verified" && m.online) },
    { id: "guest", label: "Guests", list: all.filter((m) => m.role === "guest") },
    { id: "bot", label: "MIMO and friends", list: all.filter((m) => m.role === "bot") },
    { id: "offline", label: "Offline", list: all.filter((m) => !m.online && m.role !== "developer") },
  ].filter((g) => g.list.length);
  const here = all.filter((m) => m.online && m.role !== "bot");
  const total = all.filter((m) => m.role === "developer" || m.role === "verified").length;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-3 px-2 pb-1 pt-3.5">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-[15.5px] font-bold leading-tight">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-ok" aria-hidden="true" />
            {here.length} online
          </p>
          <p className="mt-0.5 text-[13px] leading-tight text-mute">
            {total} {total === 1 ? "member" : "members"}
          </p>
        </div>
        <span className="flex shrink-0 -space-x-2" aria-hidden="true">
          {here.slice(0, 4).map((m) => (
            <span key={m.key} className="rounded-full ring-2 ring-rail">
              <Face m={m} size={28} />
            </span>
          ))}
          {here.length > 4 && <span className="grid h-7 min-w-[28px] place-items-center rounded-full bg-line px-1 text-[11.5px] font-bold text-ink ring-2 ring-rail">+{here.length - 4}</span>}
        </span>
      </div>
      <div className="list-scroll min-h-0 flex-1 overflow-y-auto">
        {groups.map(({ id, label, list }) => (
          <section key={id} className="mb-3">
            {id === "offline" ? (
              <button type="button" aria-expanded={!shut} onClick={flip} className="tap flex min-h-[36px] w-full items-center gap-1 rounded-lg px-2 text-left text-[12px] font-bold uppercase tracking-[0.05em] text-mute hover:text-ink">
                {label}
                <span className="font-semibold"> — {list.length}</span>
                <Icon name="chevron" size={13} className={`ml-auto shrink-0 transition-transform ${shut ? "" : "rotate-90"}`} />
              </button>
            ) : (
              <SectionLabel count={list.length}>{label}</SectionLabel>
            )}
            <ul hidden={id === "offline" && shut}>
              {list.map((m) => (
                <li key={m.key}>
                  <button
                    type="button"
                    onClick={() => onPick(m)}
                    className={`tap flex min-h-[46px] w-full items-center gap-2.5 rounded-lg px-2 py-1 text-left hover:bg-ink/[0.05] ${m.online ? "" : "opacity-60"}`}
                  >
                    <span className="relative">
                      <Face m={m} size={32} />
                      {m.role !== "bot" && <Dot on={m.online} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block truncate text-[14.5px] font-medium ${m.role === "developer" || m.role === "bot" ? "text-co" : m.role === "verified" && tag?.(m) ? "role-name" : ""}`}
                        style={m.role === "verified" ? roleColor(tag?.(m)) : undefined}
                      >
                        {m.name}
                        {m.you && <span className="font-normal text-mute"> (you)</span>}
                      </span>
                      <span className="block truncate text-[12px] text-mute">{statusLine(m)}</span>
                    </span>
                    {m.role === "bot" && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-co px-1 text-[10px] font-bold uppercase leading-[15px] text-white">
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
          side === "left" ? "drawer-l left-0 bg-rail" : "drawer-r right-0 bg-rail"
        }`}
      >
        {children}
      </div>
    </div>
  );
}
