"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { useLearner } from "@/lib/store/LearnerProvider";
import type { SectionKey, SectionLocks } from "@/lib/locks";
import { Avatar } from "./Avatar";
import { Icon } from "./Icon";
import { Mark } from "./Mark";
import { useLoginModal } from "./LoginModalProvider";
import { Spark } from "./art/Art";
import { ArjenNote, PaperPlane, PenLine, Sparks } from "./HandNotes";

type Row = {
  href: string;
  label: string;
  note: string;
  icon: Parameters<typeof Icon>[0]["name"];
  key?: SectionKey;
};

const LEARN: Row[] = [
  {
    href: "/",
    label: "Today",
    note: "Your words for today",
    icon: "today",
    key: "today",
  },
  {
    href: "/packs",
    label: "Packs",
    note: "Oxford 3000, level by level",
    icon: "packs",
    key: "packs",
  },
  {
    href: "/practice",
    label: "Practice",
    note: "Short drills",
    icon: "practice",
    key: "practice",
  },
  {
    href: "/progress",
    label: "Progress",
    note: "What you know so far",
    icon: "progress",
    key: "progress",
  },
];
// The dictionary is the search icon in the top bar, so it is not listed here.
const MORE: Row[] = [
  {
    href: "/taboo",
    label: "Taboo",
    note: "Explain the word, don't say it",
    icon: "cards",
    key: "taboo",
  },
];

const VERSION = process.env.NEXT_PUBLIC_BUILD_NUMBER ?? "";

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
          aria-current={on ? "page" : undefined}
          onClick={() => close(false)}
          className={`tap group flex min-h-[50px] items-center gap-3 rounded-2xl px-2.5 py-1 [@media(max-height:700px)]:min-h-[44px] ${on ? "bg-co/10" : "hover:bg-soft focus-visible:bg-soft"}`}
        >
          <span
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl transition-transform group-hover:-rotate-6 ${
              on ? "bg-co text-white" : "bg-soft text-ink"
            }`}
          >
            <Icon name={r.icon} size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className={`block font-semibold leading-tight ${on ? "text-co" : ""}`}>{r.label}</span>
            <span className="block truncate text-[13px] leading-tight text-mute [@media(max-height:700px)]:hidden">{r.note}</span>
          </span>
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
        <Link href="/account" aria-label="Your account" className="tap grid h-11 w-11 place-items-center rounded-full hover:bg-soft">
          <Avatar user={user} size={28} />
        </Link>
      ) : (
        <button
          type="button"
          disabled={!authKnown}
          onClick={() => openLogin(path)}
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
            <div className="mm-fade absolute inset-0 bg-paper/70 backdrop-blur-[8px]" aria-hidden="true" />
            <MenuNotes />

            {/* Same spot as the top bar, so the logo stays put and the button turns into a cross. */}
            <div className="relative flex h-14 items-center justify-between px-4">
              <Link href="/" onClick={() => close(false)} className="tap flex items-center gap-2 font-serif text-[24px] font-bold tracking-tight">
                <Mark size={26} className="rounded-[7px]" />
                mimo
              </Link>
              <button
                type="button"
                onClick={() => close()}
                aria-label="Close menu"
                className="tap grid h-11 w-11 place-items-center rounded-full border border-line bg-paper shadow-sm hover:bg-soft"
              >
                <Icon name="close" size={20} />
              </button>
            </div>

            <nav
              aria-label="All pages"
              className="pmenu absolute right-3 top-[60px] flex max-h-[calc(100dvh-148px-env(safe-area-inset-bottom))] w-[min(330px,calc(100vw-52px))] flex-col overflow-y-auto overscroll-contain rounded-[22px] border border-line bg-paper p-2 shadow-[0_18px_44px_-18px_rgb(0_0_0/0.4)]"
            >
              {user && (
                <>
                  <Link
                    href="/account"
                    data-first=""
                    onClick={() => close(false)}
                    className="tap group flex min-h-[60px] items-center gap-3 rounded-2xl px-2.5 py-2 hover:bg-soft focus-visible:bg-soft"
                  >
                    <Avatar user={user} size={40} className="shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold leading-tight">Your account</span>
                      <span className="block truncate text-[13px] leading-tight text-mute">{user.email}</span>
                    </span>
                    <Icon name="chevron" size={18} className="text-mute" />
                  </Link>
                  <div className="mx-3 my-1 h-px bg-line" aria-hidden="true" />
                </>
              )}

              <p className="px-3 pb-0.5 pt-1.5 font-hand text-[19px] font-semibold leading-none text-co">Learn</p>
              <ul>{LEARN.map((r, i) => row(r, !user && i === 0))}</ul>
              <p className="px-3 pb-0.5 pt-2.5 font-hand text-[19px] font-semibold leading-none text-co">Play</p>
              <ul>{MORE.map((r) => row(r))}</ul>
              <div className="mx-3 my-1.5 h-px bg-line" aria-hidden="true" />
              <ul>
                {row({
                  href: "/settings",
                  label: "Settings",
                  note: "Study and sound",
                  icon: "settings",
                })}
                {row({
                  href: path.startsWith("/feedback") ? "/feedback" : `/feedback?from=${encodeURIComponent(path)}`,
                  label: "Report or idea",
                  note: "Tell us what's broken or missing",
                  icon: "flag",
                })}
              </ul>

              <div className="mt-2 flex items-center justify-between border-t border-line px-3 pb-1 pt-2.5 text-[13px] text-mute">
                <span className="flex items-center gap-4">
                  <Link href="/rehber" onClick={() => close(false)} className="tap inline-flex items-center gap-1.5 rounded-lg py-1 hover:text-ink">
                    <Icon name="help" size={16} />
                    How MIMO works
                  </Link>
                  <Link href="/about" onClick={() => close(false)} className="tap inline-flex items-center gap-1.5 rounded-lg py-1 hover:text-ink">
                    <Icon name="info" size={16} />
                    About
                  </Link>
                </span>
                <span>{VERSION ? `version ${VERSION}` : "mimo"}</span>
              </div>
            </nav>
          </div>,
          document.body,
        )}
    </>
  );
}

/** Drawings and handwritten notes on the blurred page. Decoration only. */
function MenuNotes() {
  const note = "mm-note absolute font-hand leading-none";
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden text-ink" aria-hidden="true">
      {/* Down the left edge, beside the panel. */}
      <p
        className={`${note} left-[18px] top-[150px] origin-top-left translate-x-[22px] rotate-90 whitespace-nowrap text-[22px] text-co`}
        style={{ animationDelay: "120ms" }}
      >
        per aspera ad astra ✦
      </p>
      <svg viewBox="0 0 40 90" className="mm-note absolute left-[2px] top-[330px] h-[72px] w-[32px]" style={{ animationDelay: "200ms" }}>
        <Spark x={18} y={14} r={8} className="fill-hl" delay={300} />
        <Spark x={26} y={46} r={5} className="fill-co" delay={900} />
        <path d="M12 66c6 4 12 4 16 0s8-4 10 0" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" />
      </svg>

      {/* Under the panel, on tall screens only: there is room for them there. */}
      <div className="absolute inset-x-0 bottom-0 h-[232px] [@media(max-height:819px)]:hidden">
        <p className={`${note} bottom-[184px] left-6 -rotate-6 text-[27px] font-semibold`} style={{ animationDelay: "250ms" }}>
          a few words a day
        </p>
        <PenLine className="mm-note absolute bottom-[166px] left-6 h-[14px] w-[170px] -rotate-6" />
        <p className={`${note} bottom-[190px] right-5 rotate-3 text-[22px] text-mute`} style={{ animationDelay: "350ms" }}>
          hello → merhaba
        </p>
        <PaperPlane className="mm-note absolute bottom-[100px] right-3 h-[62px] w-[132px]" style={{ animationDelay: "700ms" }} />
        <Sparks className="mm-note absolute bottom-[112px] left-6 h-[34px] w-[34px]" style={{ animationDelay: "760ms" }} />
      </div>

      {/* Arjen's note, on every screen: the panel always leaves this strip free. */}
      <div className="absolute inset-x-0 bottom-[calc(14px+env(safe-area-inset-bottom))] px-6">
        <ArjenNote />
      </div>
    </div>
  );
}
