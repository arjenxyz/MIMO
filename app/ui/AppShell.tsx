"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLearner } from "@/lib/store/LearnerProvider";
import { Avatar, userName, userPicture } from "./Avatar";
import { Squiggle } from "./Scribble";
import { Icon } from "./Icon";
import { Mark } from "./Mark";
import { useLoginModal } from "./LoginModalProvider";
import { MobileMenu } from "./MobileMenu";
import { LofiMini } from "./LofiMini";
import { SideNav } from "./SideNav";
import { BarColour } from "./pond/BarColour";
import { Dragonfly, Wave } from "./pond/bits";
import { Daylight } from "./pond/useSky";
import { DayWordmark } from "./special/DayWordmark";
import { PageTours } from "./tour/tours";
import { useReleaseCheck, useUnreadAnnouncements } from "@/lib/announcements";
import { useErrorReporting } from "@/lib/errorReport";
import { guestIdentity, guestName, useAnnouncePresence, type Me } from "@/lib/presence";
import { useLofi } from "@/lib/voice/lofi";
import { useVoiceIdentity } from "@/lib/voice/room";
import { useEffect, useState, useCallback, useRef } from "react";
import * as remote from "@/lib/store/remote";
import { InstallPrompt } from "./InstallPrompt";
import { SpecialDayModal } from "./special/SpecialDayModal";
import { RespectMinute } from "./special/RespectMinute";
import { DayBroadcast } from "./special/DayBroadcast";
import { useSectionLocks } from "@/lib/store/sectionLocks";
import { sectionOf, type SectionKey } from "@/lib/locks";
import { SectionLocked, SectionLockedNote } from "./SectionLocked";

/** Set on a device once its account is found banned; see the banned page below. */
const BANNED_KEY = "mimo.bannedAccount";


/** Focus screens (a study session, a practice run) hide the navigation. */
const FOCUS = [/^\/study/, /^\/check/, /^\/practice\/(?!levels$).+/, /^\/drill\/run/, /^\/dev/, /^\/taboo\/play/, /^\/live\/host/, /^\/play/, /^\/speaking/];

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
  // Chat pages bring their own channel column on a wide screen, in place of the main menu.
  const chat = path.startsWith("/announcements");
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const { authKnown, user, developer, settings } = useLearner();
  // The name the learner chose (the account keeps the same one), else the start of the Google name.
  const shown = settings.name ?? shortName(user);
  const locks = useSectionLocks();
  const annUnread = useUnreadAnnouncements();
  useReleaseCheck();
  useErrorReporting();
  // Being on MIMO shows you in the member list on the news page: name, picture and since when, never an email.
  const [guest, setGuest] = useState<{ id: string; first: string } | null>(null);
  useEffect(() => {
    if (authKnown && !user) setGuest(guestIdentity());
  }, [authKnown, user]);
  // A banned account sees one page and nothing else. The server keeps them out too.
  // When the developer bans someone, the server tells every open page to ask again,
  // so the page changes at once; it also asks on return to the tab and every few minutes.
  // Once an account is found banned, this device remembers it: the page stays after a reload,
  // a sign-out or a new tab, and only lifts when the server says the ban is over.
  // The id of the account this device found banned; null when there is none.
  const [bannedId, setBannedId] = useState<string | null>(null);
  const suspended = bannedId !== null;
  const bannedRef = useRef<string | null>(null);
  bannedRef.current = bannedId;
  // An account deleted from the developer panel while its page is open: the page says so and signs out.
  const [deleted, setDeleted] = useState(false);
  // The ban is over: forget it on this device and start fresh (signed out if the ban closed the sessions).
  const lift = useCallback(() => {
    try {
      localStorage.removeItem(BANNED_KEY);
    } catch {}
    window.location.reload();
  }, []);
  useEffect(() => {
    try {
      const id = localStorage.getItem(BANNED_KEY);
      if (id) setBannedId(id);
    } catch {}
  }, []);
  // Asks the server about the remembered account; works signed in or out.
  const askServer = useCallback(() => {
    const id = bannedRef.current;
    if (!id) return;
    void fetch(`/api/ban-status?id=${encodeURIComponent(id)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((r: { ok?: boolean; banned?: boolean }) => {
        if (bannedRef.current === id && r.ok && r.banned === false) lift();
      })
      .catch(() => {});
  }, [lift]);
  // While the banned page shows: ask now, every minute and on return to the tab.
  useEffect(() => {
    if (!bannedId) return;
    askServer();
    const t = window.setInterval(askServer, 60_000);
    const back = () => document.visibilityState === "visible" && askServer();
    document.addEventListener("visibilitychange", back);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", back);
    };
  }, [bannedId, askServer]);
  // Signed-in checks, kept in a ref so one broadcast listener serves both cases.
  const signedInCheck = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!user || developer) {
      signedInCheck.current = null;
      return;
    }
    const sb = remote.supabase();
    if (!sb) return;
    let stop = false;
    let last = 0;
    const check = () => {
      const now = Date.now();
      if (now - last < 3000) return;
      last = now;
      void sb.rpc("my_ban_status").then(({ data, error }) => {
        if (stop || error) return;
        if (data === true) {
          try {
            localStorage.setItem(BANNED_KEY, user.id);
          } catch {}
          setBannedId(user.id);
        } else if (data === false && bannedRef.current === user.id) {
          lift();
        }
      });
    };
    check();
    // Is the account still there? Asked only when the server says something changed.
    const stillThere = () =>
      void sb.auth.getUser().then(({ data, error }) => {
        if (stop || data?.user || !error) return;
        if (error.status === 403 || error.status === 404 || /not exist|not found/i.test(error.message)) {
          setDeleted(true);
          void sb.auth.signOut({ scope: "local" });
        }
      });
    signedInCheck.current = () => {
      check();
      stillThere();
    };
    const back = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", back);
    const t = window.setInterval(check, 3 * 60_000);
    return () => {
      stop = true;
      signedInCheck.current = null;
      document.removeEventListener("visibilitychange", back);
      window.clearInterval(t);
    };
  }, [user, developer, lift]);
  // The server broadcasts on this shared topic after a ban, unban or delete; anyone could,
  // so it only makes the page ask again. One listener, for signed-in pages and the banned page.
  const listen = Boolean((user && !developer) || bannedId);
  useEffect(() => {
    if (!listen) return;
    const sb = remote.supabase();
    if (!sb) return;
    const shared = sb
      .channel("mimo-ban")
      .on("broadcast", { event: "recheck" }, () => {
        signedInCheck.current?.();
        askServer();
      })
      .subscribe();
    return () => {
      void sb.removeChannel(shared);
    };
  }, [listen, askServer]);
  const presenceMe: Me | null =
    !authKnown || suspended
      ? null
      : user
        ? { k: user.id, n: (settings.name ?? shortName(user)).slice(0, 40), a: userPicture(user), v: true, d: developer, j: user.created_at ?? null }
        : guest
          ? { k: guest.id, n: guestName(guest.id), a: null, v: false, d: false, j: guest.first }
          : null;
  useAnnouncePresence(presenceMe);
  // In lofi-lounge while the music plays, on any page.
  const lofi = useLofi();
  useVoiceIdentity(presenceMe ? { k: presenceMe.k, n: presenceMe.n, a: presenceMe.a, v: presenceMe.v, d: presenceMe.d } : null, lofi.on);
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

  // No button, no close: this page is all a banned account sees until the ban is lifted.
  if (suspended && !developer)
    return (
      <main className="fixed inset-0 z-[200] grid place-items-center bg-paper px-6 py-10" role="alertdialog" aria-modal="true" aria-label="Your account is banned">
        <div className="card flex max-w-[420px] flex-col items-center gap-3 p-7 text-center">
          <span className="grid h-14 w-14 -rotate-3 place-items-center rounded-2xl border-2 border-ink bg-badbg text-bad" aria-hidden="true">
            <Icon name="lock" size={24} />
          </span>
          <h1 className="headword text-[26px] leading-tight">Your account is banned</h1>
          <p className="text-[15px] leading-relaxed text-mute">This account can’t use MIMO. If you think this is a mistake, write to the developer.</p>
        </div>
      </main>
    );

  // Same rule as the banned page: nothing to press, nothing to close.
  if (deleted && !developer)
    return (
      <main className="fixed inset-0 z-[200] grid place-items-center bg-paper px-6 py-10" role="alertdialog" aria-modal="true" aria-label="Your account was deleted">
        <div className="card flex max-w-[420px] flex-col items-center gap-3 p-7 text-center">
          <span className="grid h-14 w-14 -rotate-3 place-items-center rounded-2xl border-2 border-ink bg-badbg text-bad" aria-hidden="true">
            <Icon name="trash" size={24} />
          </span>
          <h1 className="headword text-[26px] leading-tight">Your account was deleted</h1>
          <p className="text-[15px] leading-relaxed text-mute">This MIMO account and its data were removed. If you think this is a mistake, write to the developer.</p>
        </div>
      </main>
    );

  if (focus)
    return (
      <main className="min-h-[100dvh]">
        {lock && !developer ? <div className="px-4 pt-10">{body}</div> : body}
        <RespectMinute />
        <DayBroadcast />
        <LofiMini path={path} />
      </main>
    );

  return (
    <div className="min-h-[100dvh] md:flex">
      <Daylight />
      <SideNav path={path} hidden={chat} unread={annUnread} isLocked={isLocked} />

      <div className="relative flex min-h-[100dvh] min-w-0 flex-1 flex-col">
        {/* On a wide screen the empty sides get the dotted notebook paper, fading out toward the page. */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 hidden ${chat ? "" : "xl:block"} [background-image:radial-gradient(rgb(var(--line))_1.2px,transparent_1.2px)] [background-size:22px_22px] [mask-image:linear-gradient(90deg,#000_0%,transparent_26%,transparent_74%,#000_100%)]`}
        />
        {/* Account first, Settings at the far right; level with the logo, in the sidebar's own type. */}
        <header
          className={`app-head sticky top-0 z-20 hidden h-[78px] items-center justify-end bg-paper/90 px-5 backdrop-blur ${chat ? "" : "md:flex"}`}
          aria-label="Account and settings"
        >
          <div className="pond-menu relative flex h-[54px] items-center gap-1 rounded-[20px] px-2 shadow-[0_10px_26px_-10px_rgb(8_16_60/0.5)]">
          <Dragonfly path="bar" className="-left-6 -top-3.5" />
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
              {active("/account") ? <Squiggle delay={0}>{shown}</Squiggle> : <span className="group-hover:text-co">{shown}</span>}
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
          <ReportLink path={path} tour="report" />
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
          </div>
        </header>
        <header
          className={`app-top pond-menu sticky top-0 z-20 h-14 items-center justify-between px-4 md:hidden ${chat ? "hidden" : "flex"}`}
        >
          <BarColour on={!chat} />
          {/* The lower edge is a wave, drawn upside down. */}
          <span className="pointer-events-none absolute inset-x-0 top-[55px] h-[11px] -scale-y-100 overflow-hidden" aria-hidden="true">
            <Wave w={800} h={11} tall={4} fill="#12297c" />
          </span>
          <Dragonfly path="bar" className="left-[36px] top-7" />
          <div className="flex min-w-0 items-center gap-1">
            {onSettings && (
              <Link href="/" aria-label="Back to Today" className="tap -ml-2 grid h-11 w-11 place-items-center rounded-full hover:bg-soft">
                <Icon name="back" />
              </Link>
            )}
            <Link href="/" className="tap flex min-w-0 items-center gap-2 font-show text-[25px] font-extrabold tracking-[-0.04em]">
              <Mark size={26} className={`shrink-0 rounded-[7px] ${path === "/" ? "hop" : ""}`} />
              <DayWordmark />
            </Link>
          </div>
          <div className="flex items-center gap-1">
            <Link href="/search" data-tour="search" aria-label="Dictionary" className="tap grid h-11 w-11 place-items-center rounded-full hover:bg-soft">
              <Icon name="search" />
            </Link>
            {path !== "/login" && <ReportLink path={path} round />}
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
          className={`app-main mx-auto w-full relative flex-1 px-4 pt-5 ${
            chat ? "md:p-0" : "max-w-[760px] md:px-8 md:pb-16 md:pt-2 xl:max-w-[860px] 2xl:max-w-[960px]"
          } ${
            // Settings' footer pulls itself down into this space; other pages just end with some air.
            onSettings ? "pb-28" : "pb-[calc(2.5rem+env(safe-area-inset-bottom))]"
          }`}
        >
          {body}
          <PageTours />
          <InstallPrompt />
          <SpecialDayModal />
          <RespectMinute />
          <DayBroadcast />
          <LofiMini path={path} />
        </main>
      </div>
    </div>
  );
}

/** Report a problem or share an idea: a flag next to Settings at the top, with its name on hover. */
function ReportLink({ path, tour, round = false }: { path: string; tour?: string; round?: boolean }) {
  const here = path.startsWith("/feedback");
  return (
    <Link
      href={here ? "/feedback" : `/feedback?from=${encodeURIComponent(path)}`}
      data-tour={tour}
      aria-label="Report a problem or share an idea"
      title="Found a bug? An idea? Tell the developer."
      aria-current={here ? "page" : undefined}
      className={`tap group relative grid h-11 w-11 place-items-center ${round ? "rounded-full hover:bg-soft" : "rounded-xl"} ${here ? "text-co" : "text-ink hover:text-co"}`}
    >
      <span className="transition-transform duration-300 group-hover:-rotate-12">
        <Icon name="flag" />
      </span>
      {here && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-co" aria-hidden="true" />}
    </Link>
  );
}
