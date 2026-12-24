"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { SectionKey } from "@/lib/locks";
import { NAV, NAV_FOOT, navActive, type NavItem } from "@/lib/nav";
import { Icon } from "./Icon";
import { Mark } from "./Mark";
import { ArjenNote } from "./HandNotes";
import { Dragonfly, Tank } from "./pond/bits";
import { DayWordmark } from "./special/DayWordmark";

const MINI_KEY = "mimo.nav.mini";
const CLOSED_KEY = "mimo.nav.closed";

function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function keep(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

/**
 * The computer sidebar. The logo stays at the top and the small links at the bottom;
 * the menu in between scrolls on its own when it gets long. Each group can be closed,
 * and the whole menu can shrink to icons. The device remembers both.
 */
export function SideNav({
  path,
  hidden,
  unread,
  isLocked,
}: {
  path: string;
  hidden: boolean;
  unread: boolean;
  isLocked: (k: SectionKey) => boolean;
}) {
  const [mini, setMini] = useState(false);
  const [closed, setClosed] = useState<string[]>([]);
  const [tip, setTip] = useState<{ label: string; top: number } | null>(null);

  useEffect(() => {
    setMini(read(MINI_KEY, false));
    setClosed(read<string[]>(CLOSED_KEY, []));
  }, []);
  // The width of the menu is also known to the home page, whose picture goes behind it (globals.css).
  useEffect(() => {
    const root = document.documentElement;
    if (mini) root.dataset.navMini = "";
    else delete root.dataset.navMini;
  }, [mini]);
  // A new page hides the name bubble.
  useEffect(() => setTip(null), [path]);

  const toggleMini = () => {
    setTip(null);
    setMini((m) => {
      keep(MINI_KEY, !m);
      return !m;
    });
  };
  const toggleGroup = (id: string) =>
    setClosed((c) => {
      const next = c.includes(id) ? c.filter((x) => x !== id) : [...c, id];
      keep(CLOSED_KEY, next);
      return next;
    });

  // In the icon menu the names show in a bubble next to the icon.
  const tipProps = (label: string) =>
    mini
      ? {
          onMouseEnter: (e: React.MouseEvent<HTMLElement>) =>
            showTip(e.currentTarget, label),
          onMouseLeave: () => setTip(null),
          onFocus: (e: React.FocusEvent<HTMLElement>) =>
            showTip(e.currentTarget, label),
          onBlur: () => setTip(null),
        }
      : {};
  const showTip = (el: HTMLElement, label: string) => {
    const r = el.getBoundingClientRect();
    setTip({ label, top: r.top + r.height / 2 });
  };

  const row = (it: NavItem) => {
    const on = navActive(path, it.href);
    const locked = it.key ? isLocked(it.key) : false;
    const dot = it.dot === "announcements" && unread && !on;
    const tour = it.tour ?? it.key;
    return (
      <li key={it.href}>
        <Link
          href={it.href}
          data-tour={tour ? `nav-${tour}` : undefined}
          aria-current={on ? "page" : undefined}
          aria-label={
            mini
              ? `${it.label}${locked ? ", locked" : ""}${dot ? ", new messages" : ""}`
              : undefined
          }
          {...tipProps(it.label)}
          className={`tap group relative flex items-center rounded-xl text-[16px] font-medium ${
            mini
              ? "mx-auto h-11 w-11 justify-center"
              : "min-h-[42px] gap-3 px-3"
          } ${on ? "bg-hl text-[#15171e]" : "text-ink hover:bg-soft"}`}
        >
          <span
            className={`shrink-0 transition-transform ${on ? "" : "group-hover:-rotate-6"}`}
          >
            <Icon name={it.icon} size={22} />
          </span>
          {!mini && (
            <span className="min-w-0 flex-1 py-1 leading-tight">
              <span className="block truncate">{it.label}</span>
              {it.note && <span className={`block truncate text-[13px] font-normal leading-tight ${on ? "" : "text-mute"}`}>{it.note}</span>}
            </span>
          )}
          {dot && (
            <span
              className={`rounded-full bg-co ${mini ? "absolute right-1.5 top-1.5 h-2 w-2" : "h-2.5 w-2.5 shrink-0"}`}
              role={mini ? undefined : "img"}
              aria-label={mini ? undefined : "New messages"}
            />
          )}
          {locked &&
            (mini ? (
              <span
                className="absolute bottom-1 right-1 text-mute"
                aria-hidden="true"
              >
                <Icon name="lock" size={11} />
              </span>
            ) : (
              <span className="text-mute">
                <Icon name="lock" size={14} />
                <span className="sr-only">Locked</span>
              </span>
            ))}
        </Link>
      </li>
    );
  };

  const toggle = (
    <button
      type="button"
      onClick={toggleMini}
      aria-label={mini ? "Show the full menu" : "Make the menu smaller"}
      aria-pressed={mini}
      {...tipProps("Show the full menu")}
      title={mini ? undefined : "Make the menu smaller"}
      className="tap grid h-8 w-8 shrink-0 place-items-center rounded-lg text-mute hover:bg-soft hover:text-ink"
    >
      <span className={mini ? "" : "-scale-x-100"}>
        <Icon name="sidebar" size={19} />
      </span>
    </button>
  );

  return (
    <aside
      className={`app-side sticky top-0 z-30 hidden h-[100dvh] w-[var(--side)] shrink-0 py-3 pl-3 ${hidden ? "" : "md:flex"}`}
    >
      <div className={`pond-menu relative flex min-w-0 flex-1 flex-col overflow-hidden rounded-[26px] pt-5 shadow-[0_14px_36px_-12px_rgb(8_16_60/0.55)] ${mini ? "px-1.5" : "px-2.5"}`}>
      <div className="mb-4 flex shrink-0 items-center">
        <Link
          href="/"
          aria-label={mini ? "MIMO home" : undefined}
          {...tipProps("Today")}
          className={`tap flex min-w-0 items-center gap-2.5 font-show text-[28px] font-extrabold tracking-[-0.04em] ${mini ? "mx-auto" : "pl-3"}`}
        >
          <Mark size={30} className="shrink-0 rounded-[8px]" />
          {!mini && <DayWordmark side />}
        </Link>
        {!mini && <span className="flex-1" />}
        {!mini && <span className="shrink-0">{toggle}</span>}
      </div>

      <nav
        aria-label="Main menu"
        className="side-scroll -mx-1 min-h-0 overflow-y-auto overflow-x-hidden px-1 pb-3 [mask-image:linear-gradient(to_bottom,#000_calc(100%-14px),transparent)]"
        onScroll={() => setTip(null)}
      >
        {NAV.map((g, gi) => {
          const open = mini || !closed.includes(g.id);
          // A closed group still shows that something inside is new or open now.
          const busy =
            !open &&
            g.items.some(
              (it) =>
                (it.dot === "announcements" && unread) ||
                navActive(path, it.href),
            );
          return (
            <div
              key={g.id}
              className={
                gi ? (mini ? "mt-2 border-t border-line pt-2" : "mt-1.5") : ""
              }
            >
              {!mini && (
                <button
                  type="button"
                  onClick={() => toggleGroup(g.id)}
                  aria-expanded={open}
                  aria-controls={`nav-g-${g.id}`}
                  className="tap group flex w-full items-center gap-2 rounded-lg px-3 pb-1.5 pt-2 text-left font-hand text-[23px] font-semibold leading-none text-co hover:bg-soft/60"
                >
                  {g.label}
                  {busy && (
                    <span
                      className="h-2 w-2 rounded-full bg-co"
                      aria-hidden="true"
                    />
                  )}
                  <span className="flex-1" />
                  <span
                    className={`text-mute opacity-60 transition-transform group-hover:opacity-100 ${open ? "rotate-90" : ""}`}
                    aria-hidden="true"
                  >
                    <Icon name="chevron" size={18} />
                  </span>
                </button>
              )}
              <ul
                id={`nav-g-${g.id}`}
                className={`${open ? "flex" : "hidden"} flex-col ${mini ? "gap-1" : "gap-0.5"}`}
              >
                {g.items.map(row)}
              </ul>
            </div>
          );
        })}
      </nav>

      {!mini && <Dragonfly path="menu" className="right-4 top-[236px]" />}
      {!mini && (
        <div className="hidden shrink-0 px-3 pt-7 [@media(min-height:980px)]:block" aria-hidden="true">
          <ArjenNote stack live />
        </div>
      )}
      <Tank small={mini} className={`min-h-0 flex-1 overflow-hidden ${mini ? "-mx-1.5" : "-mx-2.5"}`} />

      <div
        className={`relative flex shrink-0 bg-[#0b1f66] text-[14px] text-mute ${
          mini
            ? "-mx-1.5 flex-col items-center gap-1 py-2"
            : "-mx-2.5 items-center gap-4 whitespace-nowrap px-5 py-2.5"
        }`}
      >
        {NAV_FOOT.map((it) => (
          <Link
            key={it.href}
            href={it.href}
            aria-current={navActive(path, it.href) ? "page" : undefined}
            aria-label={mini ? it.label : undefined}
            {...tipProps(it.label)}
            className={`tap inline-flex items-center gap-1.5 rounded-lg hover:text-ink ${mini ? "h-9 w-9 justify-center" : "py-1"}`}
          >
            <Icon name={it.icon} size={16} />
            {!mini && it.label}
          </Link>
        ))}
        {mini && toggle}
      </div>
      </div>

      {mini && tip && (
        <span
          role="tooltip"
          className="pointer-events-none fixed left-[98px] z-50 -translate-y-1/2 -rotate-1 whitespace-nowrap rounded-lg border-2 border-ink bg-paper px-2.5 py-1 text-[14px] font-semibold text-ink shadow-[2px_2px_0_rgb(var(--ink))]"
          style={{ top: tip.top }}
        >
          {tip.label}
        </span>
      )}
    </aside>
  );
}
