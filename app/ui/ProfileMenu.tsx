"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useLearner } from "@/lib/store/LearnerProvider";
import { Icon } from "./Icon";
import { useLoginModal } from "./LoginModalProvider";

/**
 * The profile button in the phone top bar. It opens a small menu with two parts:
 * the account (or sign-in) and the settings.
 */
export function ProfileMenu() {
  const path = usePathname() || "/";
  const { authKnown, user } = useLearner();
  const { openLogin } = useLoginModal();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  // Close on a new page, a tap outside, or Escape.
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    root.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Arrow keys move between the two items.
  const onMenuKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = [...(root.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    items[(i + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length]?.focus();
  };

  const letter = user ? (user.email ?? "?").charAt(0) : "";
  const row = "tap flex min-h-[56px] w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-soft focus-visible:bg-soft";

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account and settings"
        className="tap grid h-11 w-11 place-items-center rounded-full hover:bg-soft"
      >
        {user ? (
          <span className="grid h-7 w-7 place-items-center rounded-full bg-co text-[13px] font-bold uppercase text-white dark:text-paper">{letter}</span>
        ) : (
          <span className="grid h-7 w-7 place-items-center rounded-full bg-soft text-ink">
            <Icon name="user" size={18} />
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Account and settings"
          onKeyDown={onMenuKey}
          className="pmenu absolute right-0 top-[calc(100%+6px)] z-30 w-[260px] rounded-2xl border border-line bg-paper p-1.5 shadow-[0_12px_32px_-12px_rgb(0_0_0/0.35)]"
        >
          {user ? (
            <Link role="menuitem" href="/settings#account" className={row} onClick={() => setOpen(false)}>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-co text-[15px] font-bold uppercase text-white dark:text-paper">{letter}</span>
              <span className="min-w-0">
                <span className="block font-semibold">Account</span>
                <span className="block truncate text-[13px] text-mute">{user.email}</span>
              </span>
            </Link>
          ) : (
            <button
              role="menuitem"
              type="button"
              className={row}
              disabled={!authKnown}
              onClick={() => {
                setOpen(false);
                openLogin(path);
              }}
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-soft text-co">
                <Icon name="user" size={18} />
              </span>
              <span className="min-w-0">
                <span className="block font-semibold">Account</span>
                <span className="block text-[13px] text-mute">Sign in to save your words</span>
              </span>
            </button>
          )}
          <div className="mx-3 my-1 h-px bg-line" aria-hidden="true" />
          <Link role="menuitem" href="/settings" className={row} onClick={() => setOpen(false)}>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-soft">
              <Icon name="settings" size={18} />
            </span>
            <span className="min-w-0">
              <span className="block font-semibold">Settings</span>
              <span className="block text-[13px] text-mute">Study, theme, sound, data</span>
            </span>
          </Link>
        </div>
      )}
    </div>
  );
}
