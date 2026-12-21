"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { useLearner } from "@/lib/store/LearnerProvider";
import type { SectionKey, SectionLocks } from "@/lib/locks";
import { useUnreadAnnouncements } from "@/lib/announcements";
import { Avatar } from "./Avatar";
import { Icon } from "./Icon";
import { DayWordmark } from "./special/DayWordmark";
import { Mark } from "./Mark";
import { useLoginModal } from "./LoginModalProvider";
import { ArjenNote, PaperPlane, PenLine, Sparks } from "./HandNotes";
import { MenuTour } from "./tour/tours";

type Row = {
  href: string;
  label: string;
  icon: Parameters<typeof Icon>[0]["name"];
  dot?: boolean;
  key?: SectionKey;
  /** Its name in the menu tour. */
  tour?: string;
};

const LEARN: Row[] = [
  {
    href: "/",
    label: "Today",
    icon: "today",
    key: "today",
  },
  {
    href: "/packs",
    label: "Packs",
    icon: "packs",
    key: "packs",
  },
  {
    href: "/practice",
    label: "Practice",
    icon: "practice",
    key: "practice",
  },
  {
    href: "/progress",
    label: "Progress",
    icon: "progress",
    key: "progress",
  },
];
// The dictionary is the search icon in the top bar, so it is not listed here.
const MORE: Row[] = [
  {
    href: "/taboo",
    label: "Taboo",
    icon: "cards",
    key: "taboo",
  },
  {
    href: "/live",
    label: "Live game",
    icon: "users",
    tour: "live",
  },
  {
    href: "/speaking",
    label: "Speaking exam",
    icon: "mic",
  },
];

/**
 * The phone menu. The top-bar button opens a panel from the top right with every
 * page, the account and settings. Behind it the page blurs, and small drawings and
 * handwritten notes about MIMO sit on the blur. Phones only: computers keep the sidebar.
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
          className={`tap group flex min-h-[46px] items-center gap-3 rounded-2xl px-2.5 py-1 [@media(max-height:700px)]:min-h-[44px] ${on ? "bg-co/10" : "hover:bg-soft focus-visible:bg-soft"}`}
        >
          <span
            className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl transition-transform group-hover:-rotate-6 ${
              on ? "bg-co text-white" : "bg-soft text-ink"
            }`}
          >
            <Icon name={r.icon} size={19} />
          </span>
          <span className={`min-w-0 flex-1 font-semibold ${on ? "text-co" : ""}`}>{r.label}</span>
          {r.dot && !on && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-co" role="img" aria-label="New messages" />}
          {locked ? (
            <span className="text-mute">
              <Icon name="lock" size={16} />
              <span className="sr-only">Locked</span>
            </span>
          ) : (
            <Icon name="chevron" size={18} className="text-mute transition-transform group-hover:translate-x-0.5" />
          )}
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
        // The top bar blurs what is under it, which would trap a fixed layer inside the bar,
        // so the menu is drawn straight into the page body.
        createPortal(
          <div ref={dialog} role="dialog" aria-modal="true" aria-label="Menu" className="fixed inset-0 z-50 md:hidden">
            {/* The blurred page behind. Only the cross closes the menu (or picking a page). */}
            <div className="mm-fade absolute inset-0 bg-paper/80 backdrop-blur-[8px]" aria-hidden="true" />

            {/* Same spot as the top bar, so the logo stays put and the button turns into a cross. */}
            <div className="relative flex h-14 items-center justify-between px-4">
              <Link href="/" onClick={() => close(false)} className="tap flex min-w-0 items-center gap-2 font-serif text-[24px] font-bold tracking-tight">
                <Mark size={26} className="shrink-0 rounded-[7px]" />
                <DayWordmark />
              </Link>
              <button
                type="button"
                onClick={() => close()}
                aria-label="Close menu"
                data-tour="menu-close"
                className="tap grid h-11 w-11 place-items-center rounded-full border border-line bg-paper shadow-sm hover:bg-soft"
              >
                <Icon name="close" size={20} />
              </button>
            </div>

            {/* The panel and, right under it, Arjen's note. The panel scrolls on short screens so the note always shows. */}
            <div className="absolute inset-x-0 bottom-0 top-[60px] flex flex-col items-end px-3 pb-[calc(12px+env(safe-area-inset-bottom))]">
              <nav
                aria-label="All pages"
                className="pmenu flex min-h-0 w-[min(320px,calc(100vw-52px))] shrink flex-col overflow-y-auto overscroll-contain rounded-[22px] border border-line bg-paper p-2 shadow-[0_18px_44px_-18px_rgb(0_0_0/0.4)]"
              >
                {user && (
                  <>
                    <Link
                      href="/account"
                      data-first=""
                      data-tour="menu-account"
                      onClick={() => close(false)}
                      className="tap group flex min-h-[54px] items-center gap-3 rounded-2xl px-2.5 py-1.5 hover:bg-soft focus-visible:bg-soft"
                    >
                      <Avatar user={user} size={36} className="shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold leading-tight">Your account</span>
                        <span className="block truncate text-[13px] leading-tight text-mute">{user.email}</span>
                      </span>
                      <Icon name="chevron" size={18} className="text-mute" />
                    </Link>
                    <div className="mx-3 my-1 h-px bg-line" aria-hidden="true" />
                  </>
                )}

                <p className="px-3 pb-0.5 pt-1.5 font-hand text-[19px] font-semibold leading-none text-co">News</p>
                <ul>{row({ href: "/announcements", label: "Announcements", icon: "megaphone", tour: "announcements", dot: annUnread })}</ul>
                <p className="px-3 pb-0.5 pt-2.5 font-hand text-[19px] font-semibold leading-none text-co">Learn</p>
                <ul>{LEARN.map((r, i) => row(r, !user && i === 0))}</ul>
                <p className="px-3 pb-0.5 pt-2.5 font-hand text-[19px] font-semibold leading-none text-co">Play</p>
                <ul>{MORE.map((r) => row(r))}</ul>
                <p className="px-3 pb-0.5 pt-2.5 font-hand text-[19px] font-semibold leading-none text-co">More</p>
                <ul>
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
              <MenuNotes />
            </div>
            <MenuTour />
          </div>,
          document.body,
        )}
    </>
  );
}

/**
 * Under the panel, on the blurred page: Arjen's note sits right below the panel on every
 * screen, then a few drawings fill the space that is left, only where they fit whole.
 * Decoration only; everything writes itself in as the menu opens, and the note stays alive.
 */
function MenuNotes() {
  const room = useRef<HTMLDivElement>(null);
  const [tall, setTall] = useState(false);

  useEffect(() => {
    const el = room.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setTall(e.contentRect.height >= 150));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const note = "mm-write absolute font-hand leading-none";
  return (
    <div className="pointer-events-none flex min-h-0 w-full flex-1 flex-col text-ink" aria-hidden="true">
      {/* A paper tag pinned under the panel, so the writing reads the same on every page behind it. */}
      <div className="mm-note shrink-0 self-end pt-3" style={{ animationDelay: "120ms" }}>
        <div className="w-[min(320px,calc(100vw-52px))] rotate-[-1.5deg] rounded-[20px] border border-dashed border-co/30 bg-paper px-3.5 pb-3.5 pt-3 shadow-[0_12px_30px_-18px_rgb(0_0_0/0.35)]">
          <ArjenNote delay={300} live />
        </div>
      </div>
      <div ref={room} className="relative min-h-0 flex-1 overflow-hidden">
        {tall && (
          <>
            <p className={`${note} left-4 top-[34%] -rotate-6 text-[24px] font-semibold`} style={{ animationDelay: "700ms" }}>
              a few words a day
            </p>
            <PenLine className="absolute left-4 top-[calc(34%+30px)] h-[12px] w-[150px] -rotate-6" />
            <p className={`${note} right-5 top-[30%] rotate-3 text-[20px] text-mute`} style={{ animationDelay: "950ms" }}>
              hello → merhaba
            </p>
            <PaperPlane className="mm-write absolute bottom-3 right-6 h-[48px] w-[104px]" style={{ animationDelay: "1150ms" }} />
            <Sparks className="mm-pop absolute bottom-6 left-8 h-[30px] w-[30px]" style={{ animationDelay: "1300ms" }} />
          </>
        )}
      </div>
    </div>
  );
}
