"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLearner } from "@/lib/store/LearnerProvider";
import { Icon } from "./Icon";
import { Mark } from "./Mark";
import { useLoginModal } from "./LoginModalProvider";
import { applyTheme, readTheme, THEME_KEY } from "@/lib/theme";

const tabs = [
  { href: "/", label: "Bugün", icon: "today" },
  { href: "/packs", label: "Paketler", icon: "packs" },
  { href: "/practice", label: "Pratik", icon: "practice" },
  { href: "/progress", label: "İlerleme", icon: "progress" },
] as const;

/** Focus screens (a study session, a practice run) hide the navigation. */
const FOCUS = [/^\/study/, /^\/practice\/.+/, /^\/drill\/run/];

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname() || "/";
  const focus = FOCUS.some((re) => re.test(path));
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const { authKnown, user, settings } = useLearner();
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

  if (focus) return <main className="min-h-[100dvh]">{children}</main>;

  return (
    <div className="min-h-[100dvh] md:flex">
      <aside className="sticky top-0 hidden h-[100dvh] w-[232px] shrink-0 flex-col border-r border-line px-4 py-6 md:flex">
        <Link href="/" className="tap mb-8 flex items-center gap-2.5 px-3 font-serif text-[28px] font-bold tracking-tight">
          <Mark size={30} className="rounded-[8px]" />
          mimo
        </Link>
        <nav className="flex flex-col gap-1" aria-label="Ana menü">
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
            </Link>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-1">
          <Link href="/search" className={`tap flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-[15px] ${active("/search") ? "bg-soft text-co" : "hover:bg-soft"}`}>
            <Icon name="search" /> Sözlükte ara
          </Link>
          {showAccount &&
            (user ? (
              <Link
                href="/settings#hesap"
                className="tap flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-[15px] hover:bg-soft"
              >
                <span className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full bg-co text-[11px] font-bold uppercase text-white dark:text-paper" aria-hidden="true">
                  {(user.email ?? "?").charAt(0)}
                </span>
                <span className="min-w-0">
                  <span className="block leading-tight">Hesabın</span>
                  {user.email && <span className="block truncate text-[12px] leading-tight text-mute">{user.email}</span>}
                </span>
              </Link>
            ) : (
              <button type="button" onClick={() => openLogin(path)} className="tap flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-left text-[15px] font-semibold text-co hover:bg-soft">
                <Icon name="user" /> Giriş yap
              </button>
            ))}
          <Link href="/settings" className={`tap flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-[15px] ${active("/settings") ? "bg-soft text-co" : "hover:bg-soft"}`}>
            <Icon name="settings" /> Ayarlar
          </Link>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-paper/95 px-4 backdrop-blur md:hidden">
          <Link href="/" className="tap flex items-center gap-2 font-serif text-[24px] font-bold tracking-tight">
            <Mark size={26} className={`rounded-[7px] ${path === "/" ? "hop" : ""}`} />
            mimo
          </Link>
          <div className="flex items-center gap-1">
            <Link href="/search" aria-label="Sözlükte ara" className="tap grid h-11 w-11 place-items-center rounded-full hover:bg-soft">
              <Icon name="search" />
            </Link>
            {showAccount &&
              (user ? (
                <Link href="/settings#hesap" aria-label="Hesabın" className="tap grid h-11 w-11 place-items-center rounded-full hover:bg-soft">
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-co text-[13px] font-bold uppercase text-white dark:text-paper">
                    {(user.email ?? "?").charAt(0)}
                  </span>
                </Link>
              ) : (
                <button type="button" onClick={() => openLogin(path)} aria-label="Giriş yap" className="tap grid h-11 w-11 place-items-center rounded-full text-co hover:bg-soft">
                  <Icon name="user" />
                </button>
              ))}
            <Link href="/settings" aria-label="Ayarlar" className="tap grid h-11 w-11 place-items-center rounded-full hover:bg-soft">
              <Icon name="settings" />
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[760px] px-4 pb-28 pt-5 md:px-8 md:pb-16 md:pt-10">{children}</main>

        {settings.onboarded && (
        <nav
          className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
          aria-label="Ana menü"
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
              <Icon name={t.icon} size={22} />
              {t.label}
            </Link>
          ))}
        </nav>
        )}
      </div>
    </div>
  );
}
