"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLearner } from "@/lib/store/LearnerProvider";
import { Icon } from "./Icon";
import { Mark } from "./Mark";
import { useLoginModal } from "./LoginModalProvider";
import { MobileMenu } from "./MobileMenu";
import { SidebarNotes } from "./HandNotes";
import { useSectionLocks } from "@/lib/store/sectionLocks";
import { sectionOf, type SectionKey } from "@/lib/locks";
import { SectionLocked, SectionLockedNote } from "./SectionLocked";

const VERSION = process.env.NEXT_PUBLIC_BUILD_NUMBER ?? "";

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
  // On phones Settings shows an arrow in the top bar that leads back.
  const onSettings = path.startsWith("/settings");
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const { authKnown, user, developer } = useLearner();
  const locks = useSectionLocks();
  const isLocked = (k: SectionKey) => Boolean(locks[k]);
  const here = sectionOf(path);
  const lock = here && !path.startsWith("/dev") ? locks[here] : undefined;
  // A developer still opens a locked section, with a line saying learners can't.
  const body = lock ? (
    developer ? (
      <>
        <SectionLockedNote lock={lock} />
        {children}
      </>
    ) : (
      <SectionLocked lock={lock} home={here === "today"} section={here} />
    )
  ) : (
    children
  );
  const { openLogin } = useLoginModal();
  // The account (or sign-in) sits above Settings, shown as soon as sign-in is known, like the phone top bar.
  const showAccount = authKnown && path !== "/login";

  if (focus) return <main className="min-h-[100dvh]">{lock && !developer ? <div className="px-4 pt-10">{body}</div> : body}</main>;

  return (
    <div className="min-h-[100dvh] md:flex">
      <aside className="sticky top-0 hidden h-[100dvh] w-[232px] shrink-0 flex-col border-r border-line px-4 py-6 md:flex">
        <Link
          href="/"
          className="tap mb-8 flex items-center gap-2.5 px-3 [@media(max-height:720px)]:mb-4 font-serif text-[28px] font-bold tracking-tight"
        >
          <Mark size={30} className="rounded-[8px]" />
          mimo
        </Link>
        <nav className="flex flex-col gap-1 [@media(max-height:720px)]:gap-0" aria-label="Main menu">
          {/* The same groups as the phone menu. */}
          <p className="px-3 pb-1 pt-3 font-hand text-[18px] font-semibold leading-none text-co first:pt-0 [@media(max-height:720px)]:pt-1.5">
            Learn
          </p>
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
              {isLocked(t.key) && (
                <span className="ml-auto text-mute">
                  <Icon name="lock" size={14} />
                  <span className="sr-only">Locked</span>
                </span>
              )}
            </Link>
          ))}
          <p className="px-3 pb-1 pt-3 font-hand text-[18px] font-semibold leading-none text-co first:pt-0 [@media(max-height:720px)]:pt-1.5">Play</p>
          <Link
            href="/taboo"
            className={`tap flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-[15px] font-medium ${active("/taboo") ? "bg-soft text-co" : "text-ink hover:bg-soft"}`}
            aria-current={active("/taboo") ? "page" : undefined}
          >
            <Icon name="cards" />
            Taboo
            {isLocked("taboo") && (
              <span className="ml-auto text-mute">
                <Icon name="lock" size={14} />
                <span className="sr-only">Locked</span>
              </span>
            )}
          </Link>
          <p className="px-3 pb-1 pt-3 font-hand text-[18px] font-semibold leading-none text-co first:pt-0 [@media(max-height:720px)]:pt-1.5">
            Look up
          </p>
          <Link
            href="/search"
            className={`tap flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-[15px] font-medium ${active("/search") ? "bg-soft text-co" : "text-ink hover:bg-soft"}`}
            aria-current={active("/search") ? "page" : undefined}
          >
            <Icon name="search" /> Dictionary
            {isLocked("search") && (
              <span className="ml-auto text-mute">
                <Icon name="lock" size={14} />
                <span className="sr-only">Locked</span>
              </span>
            )}
          </Link>
        </nav>
        <SidebarNotes />
        <div className="mt-auto flex flex-col gap-1">
          {showAccount &&
            (user ? (
              <Link
                href="/settings#account"
                className="tap flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-[15px] font-medium text-ink hover:bg-soft"
              >
                <span
                  className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full bg-co text-[11px] font-bold uppercase text-white dark:text-paper"
                  aria-hidden="true"
                >
                  {(user.email ?? "?").charAt(0)}
                </span>
                <span className="min-w-0">
                  <span className="block leading-tight">Your account</span>
                  {user.email && <span className="block truncate text-[12px] font-normal leading-tight text-mute">{user.email}</span>}
                </span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => openLogin(path)}
                className="tap flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-left text-[15px] font-semibold text-co hover:bg-soft"
              >
                <Icon name="user" /> Sign in
              </button>
            ))}
          <Link
            href="/settings"
            className={`tap flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-[15px] font-medium ${active("/settings") ? "bg-soft text-co" : "text-ink hover:bg-soft"}`}
            aria-current={active("/settings") ? "page" : undefined}
          >
            <Icon name="settings" /> Settings
          </Link>
          {/* Same footer as the phone menu; dropped on short screens so the notes keep their room. */}
          <div className="mt-1 flex items-center justify-between border-t border-line px-3 pt-2.5 text-[12.5px] text-mute [@media(max-height:760px)]:hidden">
            <Link href="/rehber" className="tap inline-flex items-center gap-1.5 rounded-lg py-1 hover:text-ink">
              <Icon name="help" size={15} />
              How MIMO works
            </Link>
            {VERSION && <span>v{VERSION}</span>}
          </div>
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
            {path !== "/login" ? (
              <MobileMenu locks={locks} />
            ) : (
              <Link href="/settings" aria-label="Settings" className="tap grid h-11 w-11 place-items-center rounded-full hover:bg-soft">
                <Icon name="settings" />
              </Link>
            )}
          </div>
        </header>

        <main
          className={`mx-auto w-full max-w-[760px] px-4 pt-5 md:px-8 md:pb-16 md:pt-10 ${
            // Settings' footer pulls itself down into this space; other pages just end with some air.
            onSettings ? "pb-28" : "pb-[calc(2.5rem+env(safe-area-inset-bottom))]"
          }`}
        >
          {body}
        </main>
      </div>
    </div>
  );
}
