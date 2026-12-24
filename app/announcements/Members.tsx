"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { daysSince, useOnline, type Online } from "@/lib/presence";
import { createClient } from "@/lib/supabase/client";
import { Icon } from "../ui/Icon";
import { Marker } from "../ui/Scribble";
import { CAST, friendOf } from "@/lib/cast";
import { PixelFace } from "../ui/pond/PixelFriend";

type Role = "developer" | "bot" | "verified" | "guest";
/** A registered account, as the server shares it: no email, nothing private. */
export type Account = { id: string; name: string; avatar: string | null; joined: string | null; developer: boolean };
export type Member = { key: string; name: string; pic: string | null; role: Role; joined: string | null; online: boolean; you: boolean };

const ROLE: Record<Role, { group: string; chip: string; note: string }> = {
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

function Face({ m, size, round = "rounded-full" }: { m: Member; size: number; round?: string }) {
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

/** The top of a side column: the same height and line as the chat's own header. */
export function ColumnHead({ children }: { children: React.ReactNode }) {
  return <div className="-mx-4 mb-2 flex h-14 shrink-0 items-center gap-2 px-4 shadow-[0_1px_0_rgb(var(--ink)/0.06)] md:h-[64px]">{children}</div>;
}

function Dot({ on, className = "" }: { on: boolean; className?: string }) {
  return (
    <span
      className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-paper ${on ? "bg-ok" : "bg-line"} ${className}`}
      aria-hidden="true"
    />
  );
}

/** A custom role from the community settings, shown as a coloured name and a chip. */
export type RoleTag = { name: string; color: string } | null;

export function MemberList({ myKey, onPick, tag, head = true }: { myKey: string | null; onPick: (m: Member) => void; tag?: (m: Member) => RoleTag; head?: boolean }) {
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
      {head ? (
        <ColumnHead>
          <Icon name="users" size={20} className="text-co" />
          <h2 className="text-[16px] font-bold">Members</h2>
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-ink/[0.05] px-2 py-0.5 text-[12px] font-semibold text-mute">
            <span className="h-2 w-2 rounded-full bg-ok" aria-hidden="true" />
            {here} online
          </span>
        </ColumnHead>
      ) : (
        <p className="mt-3 inline-flex items-center gap-1.5 self-start rounded-full bg-ink/[0.05] px-2 py-0.5 text-[12px] font-semibold text-mute">
          <span className="h-2 w-2 rounded-full bg-ok" aria-hidden="true" />
          {here} online
        </p>
      )}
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
                    className={`tap flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-2 py-1 text-left hover:bg-ink/[0.05] ${m.online ? "" : "opacity-50"}`}
                  >
                    <span className="relative">
                      <Face m={m} size={32} />
                      {m.role !== "bot" && <Dot on={m.online} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block truncate text-[14.5px] font-medium ${m.role === "developer" || m.role === "bot" ? "text-co" : ""}`}
                        style={m.role === "verified" && tag?.(m) ? { color: tag(m)?.color } : undefined}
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

/** What a visitor sees in place of the member list: how many, and the team. Names are for members. */
export function VisitorPanel({ onSignIn }: { onSignIn: () => void }) {
  const online = useOnline();
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    try {
      void createClient()
        .rpc("member_count")
        .then(({ data }) => typeof data === "number" && setCount(data));
    } catch {}
  }, []);
  const team = members(
    online.filter((o) => o.d),
    null,
  );
  const here = online.filter((o) => o.v).length;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ColumnHead>
        <Icon name="users" size={20} className="text-co" />
        <h2 className="text-[16px] font-bold">Members</h2>
      </ColumnHead>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <section className="mb-4 mt-2 rounded-2xl bg-mist p-4">
          <p className="headword text-[21px] leading-tight">{count === null ? "Members" : `${count} ${count === 1 ? "member" : "members"}`}</p>
          {here > 0 && (
            <p className="mt-1 flex items-center gap-1.5 text-[13.5px] text-mute">
              <span className="h-2 w-2 rounded-full bg-ok" aria-hidden="true" />
              {here} online now
            </p>
          )}
          <p className="mt-2.5 text-[14px] leading-snug">Only members see who is here.</p>
          <button type="button" onClick={onSignIn} className="press tap mt-3 min-h-[44px] w-full rounded-xl bg-co text-[15px] font-semibold text-white">
            Sign in
          </button>
        </section>
        <SectionLabel>Your hosts</SectionLabel>
        <ul>
          {team.map((m) => (
            <li key={m.key} className="flex min-h-[48px] items-center gap-2.5 px-2 py-1">
              <span className="relative">
                <Face m={m} size={32} />
                {m.role !== "bot" && <Dot on={m.online} />}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[14.5px] font-medium text-co">{m.name}</span>
                <span className="block truncate text-[12px] text-mute">{m.role === "developer" ? "Makes MIMO" : statusLine(m)}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** The first thing a visitor reads in The Dock: what it is, and the way in. */
export function VisitorWelcome({ onSignIn }: { onSignIn: () => void }) {
  const why = [
    { who: "frog", title: "Write", text: "A new question every day. Answer in easy English." },
    { who: "duck", title: "Watch", text: "Watch videos together and talk about them." },
    { who: "snail", title: "Learn", text: "A word every day, with friends who help." },
  ] as const;
  return (
    <section aria-labelledby="visitor-welcome" className="mt-4 rounded-[24px] bg-mist p-5 md:mt-6 md:p-7">
      <h2 id="visitor-welcome" className="headword text-[26px] leading-[1.1] md:text-[34px]">
        Practice English with friends
      </h2>
      <p className="mt-2 max-w-[520px] text-[15px] leading-relaxed text-mute md:text-[16px]">The Dock is MIMO’s place to meet. Everyone here is learning, so mistakes are fine.</p>
      <ul className="mt-5 grid gap-3 sm:grid-cols-3">
        {why.map((w) => (
          <li key={w.title} className="flex items-center gap-3.5 rounded-2xl bg-paper p-4 sm:flex-col sm:items-start">
            <span className="flex h-12 w-[68px] shrink-0 items-end justify-center sm:justify-start">
              <PixelFace who={w.who} className="h-11 w-auto" />
            </span>
            <span>
              <span className="block text-[16px] font-bold">{w.title}</span>
              <span className="block text-[14px] leading-snug text-mute">{w.text}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" onClick={onSignIn} className="btn btn-primary press min-h-[52px] px-7 max-sm:w-full">
          Join for free
        </button>
        <Link href="/rules" className="text-[14px] font-semibold text-co underline underline-offset-2">
          Community rules
        </Link>
      </div>
    </section>
  );
}

const fmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** A member's card, like a chat app's profile: picture, role, and how long they've been here. */
export function ProfileCard({ m, onClose, onMessage, tag, manage }: { m: Member; onClose: () => void; onMessage?: () => void; tag?: RoleTag; manage?: React.ReactNode }) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  const days = daysSince(m.joined);
  const since = m.joined && !Number.isNaN(Date.parse(m.joined)) ? fmt.format(new Date(m.joined)) : null;
  const staff = m.role === "developer" || m.role === "bot";
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-ink/30 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={m.name}
        onClick={(e) => e.stopPropagation()}
        className="pop relative w-full max-w-[350px] rounded-[26px] border-2 border-line bg-paper px-5 pb-5 pt-4 shadow-[0_16px_36px_-22px_rgb(13_36_130/0.5)]"
      >
        <div className="flex items-start justify-between gap-2">
          <p className="text-[15px] first-letter:uppercase leading-none text-co">{m.you ? "that's you!" : staff ? "the MIMO team" : "a MIMO friend"}</p>
          <button
            ref={close}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="tap -mr-2 -mt-1 grid h-10 w-10 place-items-center rounded-full text-ink hover:bg-soft"
          >
            <Icon name="close" size={19} />
          </button>
        </div>

        <div className="mt-2 flex items-center gap-4">
          <span className="relative shrink-0">
            <span aria-hidden="true" className="absolute -top-2 left-1/2 z-10 h-[14px] w-11 -translate-x-1/2 rounded-[3px] bg-hl/90 shadow-[0_1px_0_rgb(var(--ink)/0.15)]" />
            <span className="block rounded-[20px] border-2 border-line bg-paper p-1 shadow-[0_16px_36px_-22px_rgb(13_36_130/0.5)]">
              <Face m={m} size={84} round="rounded-2xl" />
            </span>
            {m.role !== "bot" && <Dot on={m.online} className="h-5 w-5" />}
          </span>
          <div className="min-w-0">
            <h2 className="headword break-words text-[26px] leading-[1.1]">
              <Marker className="!whitespace-normal">{m.name}</Marker>
            </h2>
            {m.you && <p className="mt-0.5 text-[14px] text-mute">(you)</p>}
            <p className="mt-2 flex flex-wrap gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-full border-2 border-transparent px-2.5 py-0.5 text-[12.5px] font-bold ${
                  staff ? "bg-co text-white" : m.role === "verified" ? "bg-hl text-ink" : "bg-paper text-ink"
                }`}
              >
                {m.role === "verified" && <Icon name="check" size={12} />}
                {ROLE[m.role].chip}
              </span>
              {tag && (
                <span className="inline-flex items-center gap-1 rounded-full border-2 px-2.5 py-0.5 text-[12.5px] font-bold" style={{ color: tag.color, borderColor: tag.color }}>
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: tag.color }} aria-hidden="true" />
                  {tag.name}
                </span>
              )}
            </p>
          </div>
        </div>

        <p className="mt-4 text-[16px] first-letter:uppercase leading-snug text-ink">{m.role === "bot" ? friendOf(m.name).about : ROLE[m.role].note}</p>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl border-2 border-line bg-soft px-3 py-2.5">
            <p className="text-[12px] font-semibold text-mute">{m.role === "bot" ? "Here" : "Days with MIMO"}</p>
            <p className="headword mt-0.5 text-[26px] leading-none tabular-nums">{m.role === "bot" ? "24/7" : days === null ? "—" : days === 0 ? "1st" : days}</p>
          </div>
          <div className="rounded-2xl border-2 border-line bg-paper px-3 py-2.5">
            <p className="text-[12px] font-semibold text-mute">Now</p>
            <p className={`mt-1 flex items-center gap-1.5 text-[17px] font-bold ${m.online || m.role === "bot" ? "text-ok" : "text-mute"}`}>
              <span className={`h-2.5 w-2.5 rounded-full ${m.online || m.role === "bot" ? "bg-ok" : "bg-line"}`} aria-hidden="true" />
              {m.online || m.role === "bot" ? "online" : "away"}
            </p>
          </div>
        </div>
        <p className="mt-2.5 text-[13.5px] text-mute">
          {m.role === "guest" ? "First visit" : "Member since"} <span className="font-semibold text-ink">{m.role === "bot" ? friendOf(m.name).since : since ?? "—"}</span>
        </p>

        {onMessage && (
          <button type="button" onClick={onMessage} className="btn btn-primary press tap mt-4 w-full">
            <Icon name="send" size={17} /> Send a message request
          </button>
        )}
        {manage && (
          <div className="mt-4 border-t-2 border-dashed border-line pt-3">
            <p className="mb-2 text-[14px] first-letter:uppercase leading-none text-co">roles</p>
            {manage}
          </div>
        )}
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
