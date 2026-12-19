"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLearner } from "@/lib/store/LearnerProvider";
import { Avatar, userName } from "./Avatar";
import { Squiggle } from "./Scribble";
import { Icon } from "./Icon";
import { Mark } from "./Mark";
import { useLoginModal } from "./LoginModalProvider";
import { MobileMenu } from "./MobileMenu";
import { SidebarNotes } from "./HandNotes";
import { PageTours } from "./tour/tours";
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
const FOCUS = [/^\/study/, /^\/practice\/.+/, /^\/drill\/run/, /^\/dev/, /^\/taboo\/play/, /^\/live\/host/, /^\/play/];

/** A first name to show next to the picture: Google's name, or the start of the email. */
function shortName(user: Parameters<typeof userName>[0]) {
  const name = userName(user)?.split(/\s+/)[0];
  return name || (user?.email ?? "Account").split("@")[0];
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname() || "/";
  const focus = FOCUS.some((re) => re.test(path));
  // On phones Settings and Account show an arrow in the top bar that leads back.
  const onSettings = path.startsWith("/settings") || path.startsWith("/account");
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
  // The account (or sign-in) at the top right shows as soon as sign-in is known, like the phone top bar.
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
              data-tour={`nav-${t.key}`}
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
            data-tour="nav-taboo"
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
          <Link
            href="/live"
            className={`tap flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-[15px] font-medium ${active("/live") ? "bg-soft text-co" : "text-ink hover:bg-soft"}`}
            aria-current={active("/live") ? "page" : undefined}
          >
            <Icon name="users" />
            Live game
          </Link>
          <p className="px-3 pb-1 pt-3 font-hand text-[18px] font-semibold leading-none text-co first:pt-0 [@media(max-height:720px)]:pt-1.5">
            Look up
          </p>
          <Link
            href="/search"
            data-tour="nav-search"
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
        {/* Same footer as the phone menu. Account and Settings sit at the top right. */}
        <div className="mt-auto flex flex-col gap-0.5 border-t border-line px-3 pt-2 text-[12.5px] text-mute">
          <span className="flex items-center gap-4">
            <Link href="/rehber" className="tap inline-flex items-center gap-1.5 rounded-lg py-1 hover:text-ink">
              <Icon name="help" size={15} />
              How it works
            </Link>
            <Link
              href="/about"
              className="tap inline-flex items-center gap-1.5 rounded-lg py-1 hover:text-ink"
              aria-current={active("/about") ? "page" : undefined}
            >
              <Icon name="info" size={15} />
              About
            </Link>
          </span>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Account first, Settings at the far right; level with the logo, in the sidebar's own type. */}
        <header
          className="sticky top-0 z-20 hidden h-[78px] items-center justify-end gap-1 bg-paper/90 px-6 backdrop-blur md:flex"
          aria-label="Account and settings"
        >
          {!showAccount ? (
            <span className="h-10 w-24" aria-hidden="true" />
          ) : user ? (
            <Link
              href="/account"
              data-tour="account"
              title={user.email ?? "Your account"}
              aria-current={active("/account") ? "page" : undefined}
              className={`tap group flex min-h-[44px] items-center gap-2.5 rounded-xl px-2.5 text-[15px] font-medium ${active("/account") ? "text-co" : "text-ink"}`}
            >
              <Avatar user={user} size={30} />
              <span className="sr-only">Your account: </span>
              {active("/account") ? <Squiggle delay={0}>{shortName(user)}</Squiggle> : <span className="group-hover:text-co">{shortName(user)}</span>}
            </Link>
          ) : (
            <>
              <span className="mr-1 hidden -rotate-3 items-center gap-1 font-hand text-[18px] leading-none text-mute lg:flex" aria-hidden="true">
                keep your words
                <svg viewBox="0 0 34 16" className="h-[14px] w-[30px] text-co">
                  <path
                    d="M2 10c8-6 18-7 28-2M24 3l6 5-7 4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <button
                type="button"
                data-tour="account"
                onClick={() => openLogin(path)}
                className="tap flex min-h-[44px] items-center gap-2 rounded-xl px-2.5 text-[15px] font-semibold text-co"
              >
                <Icon name="user" size={20} />
                <Squiggle delay={300}>Sign in</Squiggle>
              </button>
            </>
          )}
          <span className="mx-1.5 h-6 w-px bg-line" aria-hidden="true" />
          <Link
            href="/settings"
            data-tour="settings"
            aria-label="Settings"
            title="Settings"
            aria-current={active("/settings") ? "page" : undefined}
            className={`tap group relative grid h-11 w-11 place-items-center rounded-xl ${active("/settings") ? "text-co" : "text-ink hover:text-co"}`}
          >
            <span className="transition-transform duration-500 group-hover:rotate-90">
              <Icon name="settings" />
            </span>
            {active("/settings") && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-co" aria-hidden="true" />}
          </Link>
        </header>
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
            <Link href="/search" data-tour="search" aria-label="Dictionary" className="tap grid h-11 w-11 place-items-center rounded-full hover:bg-soft">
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
          className={`mx-auto w-full max-w-[760px] px-4 pt-5 md:px-8 md:pb-16 md:pt-2 ${
            // Settings' footer pulls itself down into this space; other pages just end with some air.
            onSettings ? "pb-28" : "pb-[calc(2.5rem+env(safe-area-inset-bottom))]"
          }`}
        >
          {body}
          <PageTours />
        </main>
      </div>
      {/* Report or idea: a small note pinned to the bottom right on a big screen (the phone menu has its own). */}
      {!path.startsWith("/feedback") && (
        <Link
          data-tour="report"
          href={`/feedback?from=${encodeURIComponent(path)}`}
          title="Something wrong? An idea? Tell the developer."
          className="tap press group fixed bottom-5 right-5 z-30 hidden min-h-[40px] items-center gap-2 rounded-full border-2 border-ink bg-paper py-1.5 pl-2 pr-3.5 text-[13.5px] font-semibold text-ink shadow-[2px_3px_0_0_rgb(var(--ink)/0.9)] transition-transform hover:-translate-y-0.5 hover:-rotate-1 md:flex"
        >
          <span className="grid h-7 w-7 place-items-center rounded-full bg-hl transition-transform group-hover:-rotate-12" aria-hidden="true">
            <Icon name="flag" size={14} />
          </span>
          Report or idea
        </Link>
      )}
    </div>
  );
}
