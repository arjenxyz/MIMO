"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useDockPicture, useDockTheme } from "@/lib/dockThemePref";
import { clock, clockOf, useQuiet } from "@/lib/quiet";
import { Icon } from "../ui/Icon";
import { DockPicture } from "./DockPicture";

const ROUND = "tap grid h-10 w-10 shrink-0 place-items-center rounded-full text-white hover:bg-white/20";
// The same row as a channel in the list below.
const ITEM = "tap flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-left text-[15px] font-medium text-ink hover:bg-ink/[0.05] focus-visible:bg-ink/[0.05]";

/** One row of the menu. `now` stands at the end: how it is set. */
function Item({ icon, children, now, onClick, href }: { icon: Parameters<typeof Icon>[0]["name"]; children: ReactNode; now?: ReactNode; onClick?: () => void; href?: string }) {
  const inside = (
    <>
      <Icon name={icon} size={18} className="shrink-0 text-mute" />
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {now && <span className="shrink-0 text-[13.5px] text-mute">{now}</span>}
    </>
  );
  return href ? (
    <Link role="menuitem" tabIndex={-1} href={href} className={ITEM} onClick={onClick}>
      {inside}
    </Link>
  ) : (
    <button type="button" role="menuitem" tabIndex={-1} className={ITEM} onClick={onClick}>
      {inside}
    </button>
  );
}

const LockHint = () => (
  <span title="Sign in with ArjenHub to open them">
    <Icon name="lock" size={16} />
    <span className="sr-only">Sign in with ArjenHub to open them</span>
  </span>
);

/** The top of the channel list: a living picture, the way back to MIMO, and a menu under the name of the community. */
export function DockHead({
  unread,
  onReadAll,
  onQuiet,
  onThemes,
  onSettings,
  onUnlock,
}: {
  /** How many channels have something new. */
  unread: number;
  onReadAll: () => void;
  /** Opens the quiet hours. */
  onQuiet: () => void;
  /** Opens the themes. */
  onThemes: () => void;
  /** For the developer. */
  onSettings?: () => void;
  /** The developer’s account, but signed in another way: the settings need the developer sign-in. */
  onUnlock?: () => void;
}) {
  const { quiet, until } = useQuiet();
  const theme = useDockTheme();
  const picture = useDockPicture();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const name = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(null), 3500);
    return () => window.clearTimeout(t);
  }, [note]);
  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLElement>("[role^=menuitem]")?.focus({ preventScroll: true });
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const close = () => {
    setOpen(false);
    name.current?.focus({ preventScroll: true });
  };
  const pick = (run: () => void) => () => {
    close();
    run();
  };

  function keys(e: KeyboardEvent) {
    if (!open) return;
    if (e.key === "Escape") {
      // Only the menu closes, not the drawer around it.
      e.stopPropagation();
      close();
    }
    if (e.key === "Tab") setOpen(false);
    const all = [...(menu.current?.querySelectorAll<HTMLElement>("[role^=menuitem]") ?? [])];
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to = e.key === "ArrowDown" ? at + 1 : e.key === "ArrowUp" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : null;
    if (to === null || e.altKey) return;
    e.preventDefault();
    all[(to + all.length) % all.length]?.focus();
  }

  async function invite() {
    const url = `${window.location.origin}/announcements`;
    if (window.matchMedia("(pointer: coarse)").matches && typeof navigator.share === "function") {
      try {
        return await navigator.share({ title: "The Dock on MIMO", text: "Come and practise English with me on MIMO.", url });
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setNote("Link copied. Send it to a friend.");
    } catch {
      setNote("The link did not copy. Try again.");
    }
  }

  return (
    <div ref={box} onKeyDown={keys} className="relative z-20 -mx-4 mb-3 mt-[calc(-1*env(safe-area-inset-top))] shrink-0 md:mt-0">
      <div className="relative h-[calc(142px+env(safe-area-inset-top))] overflow-hidden pt-[env(safe-area-inset-top)] text-white md:h-[142px] md:pt-0">
        <DockPicture id={picture} />
        <div className="relative flex items-center gap-0.5 px-2 pt-2">
          <Link href="/" aria-label="Back to MIMO" title="Back to MIMO" className={ROUND}>
            <Icon name="back" size={20} />
          </Link>
          <h2 className="min-w-0 flex-1">
            <button
              ref={name}
              type="button"
              aria-haspopup="menu"
              aria-expanded={open}
              aria-controls={open ? id : undefined}
              onClick={() => setOpen((o) => !o)}
              className={`tap inline-flex min-h-[40px] items-center gap-1 rounded-xl pl-2 pr-1.5 font-show text-[22px] font-extrabold leading-none tracking-[-0.03em] hover:bg-white/20 ${open ? "bg-white/20" : ""}`}
            >
              The Dock
              <Icon name="chevron" size={20} className={`transition-transform ${open ? "-rotate-90" : "rotate-90"}`} />
            </button>
          </h2>
          <button type="button" onClick={() => void invite()} aria-label="Invite a friend" title="Invite a friend" className={ROUND}>
            <Icon name="userPlus" size={20} />
          </button>
        </div>
        {until && (
          <button type="button" onClick={onQuiet} className="tap absolute bottom-2.5 left-3 flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#101a60]/85 pl-2.5 pr-3 text-[13px] font-semibold text-white hover:bg-[#101a60]">
            <Icon name="moon" size={15} className="text-hl" /> Quiet to {clockOf(until)}
          </button>
        )}
      </div>

      {open && (
        <div
          ref={menu}
          id={id}
          role="menu"
          aria-label="The Dock"
          // It folds out of the picture and moves the channels down; nothing lies on top of them.
          className="dock-unfold max-h-[calc(100dvh-240px)] overflow-y-auto border-b border-line px-4 py-2"
        >
          <Item
            icon="check"
            onClick={pick(() => {
              onReadAll();
              setNote(unread ? "All read. Nice and clean!" : "Nothing new. You read it all.");
            })}
          >
            Mark all as read
          </Item>
          <Item icon="moon" onClick={pick(onQuiet)} now={until ? `to ${clockOf(until)}` : quiet.on ? `${clock(quiet.from)}–${clock(quiet.to)}` : "Off"}>
            Quiet hours
          </Item>
          <Item icon="palette" onClick={pick(onThemes)} now={theme.name}>
            Themes
          </Item>
          <Item icon="flag" href="/feedback">
            Tell us a problem
          </Item>
          {(onSettings || onUnlock) && (
            <Item icon="settings" onClick={pick((onSettings ?? onUnlock)!)} now={!onSettings && <LockHint />}>
              The Dock settings
            </Item>
          )}
        </div>
      )}
      <p role="status" className={note ? "absolute inset-x-3 top-[calc(100%-46px)] rounded-xl bg-[#15171e] px-3 py-2 text-[14px] font-medium text-white shadow-lg" : "sr-only"}>
        {note}
      </p>
    </div>
  );
}
