"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLearner } from "@/lib/store/LearnerProvider";
import { Icon } from "./Icon";
import { Mark } from "./Mark";
import { useLoginModal } from "./LoginModalProvider";
import { applyTheme, readTheme, THEME_KEY } from "@/lib/theme";
import { useSectionLocks } from "@/lib/store/sectionLocks";
import { sectionOf, type SectionKey } from "@/lib/locks";
import { SectionLocked, SectionLockedNote } from "./SectionLocked";

const tabs = [
  { href: "/", label: "Today", icon: "today", key: "today" },
  { href: "/packs", label: "Packs", icon: "packs", key: "packs" },
  { href: "/practice", label: "Practice", icon: "practice", key: "practice" },
  { href: "/progress", label: "Progress", icon: "progress", key: "progress" },
] as const;

/** Focus screens (a study session, a practice run) hide the navigation. */
const FOCUS = [/^\/study/, /^\/practice\/.+/, /^\/drill\/run/, /^\/dev/, /^\/taboo\/play/];

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname() || "/";
  const focus = FOCUS.some((re) => re.test(path));
  // Settings has no tab bar on phones; an arrow in the top bar leads back.
  const onSettings = path.startsWith("/settings");
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const { authKnown, user, settings, developer } = useLearner();
  const locks = useSectionLocks();
  const isLocked = (k: SectionKey) => Boolean(locks[k]);
  const here = sectionOf(path);
  const lock = here && !path.startsWith("/dev") ? locks[here] : undefined;
  // A developer still opens a locked section, with a line saying learners can't.
  const body = lock ? (developer ? <><SectionLockedNote lock={lock} />{children}</> : <SectionLocked lock={lock} home={here === "today"} />) : children;
  const { openLogin } = useLoginModal();
  // The account (or sign-in) sits between search and settings once the app is set up.
  const showAccount = authKnown && settings.onboarded && path !== "/login";

  // Keep the saved theme (and the status-bar colour) applied, also when another tab changes it.
  useEffect(() => {
    applyTheme(readTheme());
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_KEY || e.key === null) applyTheme(readTheme());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  if (focus) return <main className="min-h-[100dvh]">{lock && !developer ? <div className="px-4 pt-10">{body}</div> : body}</main>;

  return (
    <div className="min-h-[100dvh] md:flex">
      <aside className="sticky top-0 hidden h-[100dvh] w-[232px] shrink-0 flex-col border-r border-line px-4 py-6 md:flex">
        <Link href="/" className="tap mb-8 flex items-center gap-2.5 px-3 font-serif text-[28px] font-bold tracking-tight">
          <Mark size={30} className="rounded-[8px]" />
          mimo
        </Link>
        <nav className="flex flex-col gap-1" aria-label="Main menu">
          {tabs.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className={`tap flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-[15px] font-medium ${
                active(t.href) ? "bg-soft text-co" : "text-ink hover:bg-soft"
              }`}
              aria-current={active(t.href) ? "page" : undefined}
            >
              <Icon name={t.icon} />
              {t.label}
              {isLocked(t.key) && <span className="ml-auto text-mute"><Icon name="lock" size={14} /><span className="sr-only">Locked</span></span>}
            </Link>
          ))}
          <Link
            href="/taboo"
            className={`tap flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-[15px] font-medium ${active("/taboo") ? "bg-soft text-co" : "text-ink hover:bg-soft"}`}
            aria-current={active("/taboo") ? "page" : undefined}
          >
            <Icon name="cards" />
            Taboo
            {isLocked("taboo") && <span className="ml-auto text-mute"><Icon name="lock" size={14} /><span className="sr-only">Locked</span></span>}
          </Link>
        </nav>
        <div className="mt-auto flex flex-col gap-1">
          <Link href="/search" className={`tap flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-[15px] ${active("/search") ? "bg-soft text-co" : "hover:bg-soft"}`}>
            <Icon name="search" /> Dictionary
            {isLocked("search") && <span className="ml-auto text-mute"><Icon name="lock" size={14} /><span className="sr-only">Locked</span></span>}
          </Link>
          {showAccount &&
            (user ? (
              <Link
                href="/settings#account"
                className="tap flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-[15px] hover:bg-soft"
              >
                <span className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full bg-co text-[11px] font-bold uppercase text-white dark:text-paper" aria-hidden="true">
                  {(user.email ?? "?").charAt(0)}
                </span>
                <span className="min-w-0">
                  <span className="block leading-tight">Your account</span>
                  {user.email && <span className="block truncate text-[12px] leading-tight text-mute">{user.email}</span>}
                </span>
              </Link>
            ) : (
              <button type="button" onClick={() => openLogin(path)} className="tap flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-left text-[15px] font-semibold text-co hover:bg-soft">
                <Icon name="user" /> Sign in
              </button>
            ))}
          <Link href="/settings" className={`tap flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-[15px] ${active("/settings") ? "bg-soft text-co" : "hover:bg-soft"}`}>
            <Icon name="settings" /> Settings
          </Link>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="app-top sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-paper/95 px-4 backdrop-blur md:hidden">
          <div className="flex items-center gap-1">
            {onSettings && (
              <Link href="/" aria-label="Back to Today" className="tap -ml-2 grid h-11 w-11 place-items-center rounded-full hover:bg-soft">
                <Icon name="back" />
              </Link>
            )}
            <Link href="/" className="tap flex items-center gap-2 font-serif text-[24px] font-bold tracking-tight">
              <Mark size={26} className={`rounded-[7px] ${path === "/" ? "hop" : ""}`} />
              mimo
            </Link>
          </div>
          <div className="flex items-center gap-1">
            <Link href="/search" aria-label="Dictionary" className="tap grid h-11 w-11 place-items-center rounded-full hover:bg-soft">
              <Icon name="search" />
            </Link>
            {showAccount &&
              (user ? (
                <Link href="/settings#account" aria-label="Your account" className="tap grid h-11 w-11 place-items-center rounded-full hover:bg-soft">
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-co text-[13px] font-bold uppercase text-white dark:text-paper">
                    {(user.email ?? "?").charAt(0)}
                  </span>
                </Link>
              ) : (
                <button type="button" onClick={() => openLogin(path)} aria-label="Sign in" className="tap grid h-11 w-11 place-items-center rounded-full text-co hover:bg-soft">
                  <Icon name="user" />
                </button>
              ))}
            <Link href="/settings" aria-label="Settings" className="tap grid h-11 w-11 place-items-center rounded-full hover:bg-soft">
              <Icon name="settings" />
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[760px] px-4 pb-28 pt-5 md:px-8 md:pb-16 md:pt-10 xl:has-[.page-wide]:max-w-[1320px]">{body}</main>

        {settings.onboarded && !onSettings && (
        <nav
          className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
          aria-label="Main menu"
        >
          {tabs.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className={`tap flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[12px] ${
                active(t.href) ? "font-semibold text-co" : "text-mute"
              }`}
              aria-current={active(t.href) ? "page" : undefined}
            >
              <span className="relative">
                <Icon name={t.icon} size={22} />
                {isLocked(t.key) && (
                  <span className="absolute -right-2 -top-1 grid h-4 w-4 place-items-center rounded-full bg-paper text-mute">
                    <Icon name="lock" size={11} />
                    <span className="sr-only">Locked</span>
                  </span>
                )}
              </span>
              {t.label}
            </Link>
          ))}
        </nav>
        )}
      </div>
    </div>
  );
}
