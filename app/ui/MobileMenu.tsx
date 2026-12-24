"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { useLearner } from "@/lib/store/LearnerProvider";
import type { SectionKey, SectionLocks } from "@/lib/locks";
import { useUnreadAnnouncements } from "@/lib/announcements";
import { Avatar } from "./Avatar";
import { Icon, type IconName } from "./Icon";
import { NAV } from "@/lib/nav";
import { DayWordmark } from "./special/DayWordmark";
import { Mark } from "./Mark";
import { useLoginModal } from "./LoginModalProvider";
import { ArjenNote } from "./HandNotes";
import { Tank } from "./pond/bits";
import { MenuTour } from "./tour/tours";

type Row = {
  href: string;
  label: string;
  note?: string;
  icon: IconName;
  dot?: boolean;
  key?: SectionKey;
  /** Its name in the menu tour. */
  tour?: string;
};

// The dictionary is the search icon in the top bar, so its group is not listed here.
const GROUPS = NAV.filter((g) => g.phone !== false);

/**
 * The phone menu. The top-bar button drops a full screen down with every page,
 * the account and settings; a little pond and Arjen's note are at its foot. Phones only: computers keep the sidebar.
 */
export function MobileMenu({ locks }: { locks: SectionLocks }) {
  const path = usePathname() || "/";
  const { authKnown, user } = useLearner();
  const { openLogin } = useLoginModal();
  const [open, setOpen] = useState(false);
  const annUnread = useUnreadAnnouncements();
  const button = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) requestAnimationFrame(() => button.current?.focus());
  };

  // A new page closes the menu.
  useEffect(() => setOpen(false), [path]);

  useEffect(() => {
    if (!open) return;
    const body = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current?.querySelector<HTMLElement>("[data-first]")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !dialog.current) return;
      // Keep Tab inside the menu.
      const items = [...dialog.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = body;
      document.removeEventListener("keydown", onKey);
    };
    // close only reads refs and setState.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  const row = (r: Row, first = false) => {
    const on = active(r.href);
    const locked = r.key ? Boolean(locks[r.key]) : false;
    return (
      <li key={r.href}>
        <Link
          href={r.href}
          data-first={first ? "" : undefined}
          data-tour={`menu-${r.tour ?? r.key}`}
          aria-current={on ? "page" : undefined}
          onClick={() => close(false)}
          className={`tap group flex min-h-[46px] items-center gap-3 rounded-2xl px-2.5 py-1 [@media(max-height:700px)]:min-h-[44px] ${on ? "bg-hl text-[#15171e]" : "hover:bg-soft focus-visible:bg-soft"}`}
        >
          <span
            className="grid h-9 w-7 shrink-0 place-items-center transition-transform group-hover:-rotate-6"
          >
            <Icon name={r.icon} size={22} />
          </span>
          <span className={`min-w-0 flex-1 font-semibold`}>
            <span className="block leading-tight">{r.label}</span>
            {r.note && <span className={`block truncate text-[13px] font-normal leading-tight ${on ? "" : "text-mute"}`}>{r.note}</span>}
          </span>
          {r.dot && !on && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-co" role="img" aria-label="New messages" />}
          {locked ? (
            <span className="text-mute">
              <Icon name="lock" size={16} />
              <span className="sr-only">Locked</span>
            </span>
          ) : null}
        </Link>
      </li>
    );
  };

  return (
    <>
      {/* Left of the menu button: sign in, or your account once signed in. */}
      {user ? (
        <Link href="/account" data-tour="account" aria-label="Your account" className="tap grid h-11 w-11 place-items-center rounded-full hover:bg-soft">
          <Avatar user={user} size={28} />
        </Link>
      ) : (
        <button
          type="button"
          disabled={!authKnown}
          onClick={() => openLogin(path)}
          data-tour="account"
          aria-label="Sign in"
          className="tap grid h-11 w-11 place-items-center rounded-full hover:bg-soft disabled:opacity-50"
        >
          <span className="grid h-7 w-7 place-items-center rounded-full bg-soft text-ink">
            <Icon name="user" size={18} />
          </span>
        </button>
      )}
      <button
        ref={button}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Menu"
        data-tour="menu"
        className="tap relative grid h-11 w-11 place-items-center rounded-full hover:bg-soft"
      >
        <Icon name="menu" size={24} />
      </button>

      {open &&
        // The top bar has its own layer, so the menu is drawn straight into the page body.
        createPortal(
          <div ref={dialog} role="dialog" aria-modal="true" aria-label="Menu" className="pond-menu pond-drop fixed inset-0 z-50 flex flex-col md:hidden">
            {/* Same spot as the top bar, so the logo stays put and the button turns into a cross. */}
            <div className="flex h-14 shrink-0 items-center justify-between px-4">
              <Link href="/" onClick={() => close(false)} className="tap flex min-w-0 items-center gap-2 font-show text-[25px] font-extrabold tracking-[-0.04em]">
                <Mark size={26} className="shrink-0 rounded-[7px]" />
                <DayWordmark />
              </Link>
              <button type="button" onClick={() => close()} aria-label="Close menu" data-tour="menu-close" className="tap grid h-11 w-11 place-items-center rounded-full hover:bg-soft">
                <Icon name="close" size={24} />
              </button>
            </div>

            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
              <nav aria-label="All pages" className="shrink-0 px-3 pt-1">
                {user && (
                  <>
                    <Link
                      href="/account"
                      data-first=""
                      data-tour="menu-account"
                      onClick={() => close(false)}
                      className="tap group mb-2 flex min-h-[58px] items-center gap-3 rounded-2xl bg-white/10 px-3 py-2"
                    >
                      <Avatar user={user} size={36} className="shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold leading-tight">Your account</span>
                        <span className="block truncate text-[13px] leading-tight text-mute">{user.email}</span>
                      </span>
                      <Icon name="chevron" size={18} className="text-mute" />
                    </Link>
                  </>
                )}

                {GROUPS.map((g, gi) => (
                  <div key={g.id}>
                    <p className={`px-3 pb-0.5 font-hand text-[22px] font-semibold leading-none text-co ${gi ? "pt-2.5" : "pt-1.5"}`}>{g.label}</p>
                    <ul>
                      {g.items.map((it, i) =>
                        row({ ...it, dot: it.dot === "announcements" ? annUnread : undefined }, !user && g.id === "learn" && i === 0),
                      )}
                    </ul>
                  </div>
                ))}
                <ul className="mt-3 grid grid-cols-[auto_1fr] min-[360px]:gap-x-3 border-t border-line pt-3">
                  {row({
                    href: "/settings",
                    label: "Settings",
                    icon: "settings",
                    tour: "settings",
                  })}
                  {row({
                    href: path.startsWith("/feedback") ? "/feedback" : `/feedback?from=${encodeURIComponent(path)}`,
                    label: "Report or idea",
                    icon: "flag",
                    tour: "report",
                  })}
                </ul>
              </nav>
              <div className="shrink-0 px-6 pb-3 pt-6" aria-hidden="true">
                <ArjenNote delay={300} live />
              </div>
              <Tank className="min-h-[168px] shrink-0 flex-1 overflow-hidden" />
            </div>
            <MenuTour />
          </div>,
          document.body,
        )}
    </>
  );
}
