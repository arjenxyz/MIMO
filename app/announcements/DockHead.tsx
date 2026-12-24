"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useDockPicture, useDockTheme } from "@/lib/dockThemePref";
import { clock, clockOf, useQuiet } from "@/lib/quiet";
import { useAccounts } from "@/lib/accounts";
import { Icon } from "../ui/Icon";
import { Modal } from "../ui/Modal";
import { DockPicture } from "./DockPicture";

const ROUND = "tap grid h-10 w-10 shrink-0 place-items-center rounded-full text-white hover:bg-white/20";
type RowIcon = Parameters<typeof Icon>[0]["name"];
type Row = { id: string; icon: RowIcon; label: string; now?: ReactNode; href?: string; run?: () => void };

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
  // On a phone it is a sheet from the bottom, on a computer a small menu under the name.
  const [open, setOpen] = useState<"drop" | "sheet" | null>(null);
  const members = useAccounts().length;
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
    if (open !== "drop") return;
    menu.current?.querySelector<HTMLElement>("[role^=menuitem]")?.focus({ preventScroll: true });
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(null);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const close = () => {
    setOpen(null);
    name.current?.focus({ preventScroll: true });
  };
  const pick = (run: () => void) => () => {
    close();
    run();
  };

  const rows: Row[] = [
    {
      id: "read",
      icon: "check",
      label: "Mark all as read",
      run: () => {
        onReadAll();
        setNote(unread ? "All read. Nice and clean!" : "Nothing new. You read it all.");
      },
    },
    { id: "quiet", icon: "moon", label: "Quiet hours", now: until ? `to ${clockOf(until)}` : quiet.on ? `${clock(quiet.from)}–${clock(quiet.to)}` : undefined, run: onQuiet },
    { id: "themes", icon: "palette", label: "Themes", now: theme.name, run: onThemes },
    { id: "tell", icon: "flag", label: "Tell us a problem", href: "/feedback" },
  ];
  if (onSettings || onUnlock) rows.push({ id: "settings", icon: "settings", label: "The Dock settings", now: !onSettings && <LockHint />, run: onSettings ?? onUnlock });

  function keys(e: KeyboardEvent) {
    if (open !== "drop") return;
    if (e.key === "Escape") {
      // Only the menu closes, not the drawer around it.
      e.stopPropagation();
      close();
    }
    if (e.key === "Tab") setOpen(null);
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
              aria-expanded={open !== null}
              aria-controls={open === "drop" ? id : undefined}
              onClick={() => setOpen((o) => (o ? null : window.matchMedia("(max-width: 767px)").matches ? "sheet" : "drop"))}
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

      {open === "drop" && (
        <div ref={menu} id={id} role="menu" aria-label="The Dock" className="dock-drop absolute left-2 right-2 top-[54px] rounded-xl bg-paper p-1.5 shadow-[0_12px_32px_-8px_rgb(6_14_64/0.45)] ring-1 ring-ink/[0.08]">
          {rows.map((x) => {
            const look = "tap flex min-h-[36px] w-full items-center gap-2 rounded-lg px-2.5 text-left text-[14.5px] font-medium hover:bg-co hover:text-white focus-visible:bg-co focus-visible:text-white group/row";
            const inside = (
              <>
                <span className="min-w-0 flex-1 truncate">{x.label}</span>
                {x.now && <span className="shrink-0 text-[13px] font-normal text-mute group-hover/row:text-white group-focus-visible/row:text-white">{x.now}</span>}
                <Icon name={x.icon} size={17} className="shrink-0 text-mute group-hover/row:text-white group-focus-visible/row:text-white" />
              </>
            );
            return (
              <div key={x.id} role="none">
                {x.id === "settings" && <div role="separator" className="mx-1 my-1.5 h-px bg-line" />}
                {x.href ? (
                  <Link role="menuitem" tabIndex={-1} href={x.href} className={look}>
                    {inside}
                  </Link>
                ) : (
                  <button type="button" role="menuitem" tabIndex={-1} onClick={pick(x.run!)} className={look}>
                    {inside}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
      {open === "sheet" && (
        <Modal place="sheet" label="The Dock" onClose={() => setOpen(null)} className="!px-0 !pb-[calc(0.75rem+env(safe-area-inset-bottom))] !pt-2.5">
          <span className="mx-auto block h-1 w-9 rounded-full bg-ink/20" aria-hidden="true" />
          <div className="flex items-center gap-3.5 px-5 pb-3 pt-4">
            <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl">
              <DockPicture id={picture} />
            </span>
            <div className="min-w-0">
              <p className="font-show text-[21px] font-extrabold leading-tight tracking-[-0.03em]">The Dock</p>
              {members > 0 && (
                <p className="text-[14px] text-mute">
                  {members} {members === 1 ? "member" : "members"}
                </p>
              )}
            </div>
          </div>
          {rows.map((x) => {
            const look = "tap flex min-h-[52px] w-full items-center gap-4 px-5 text-left text-[16px] font-medium active:bg-ink/[0.06]";
            const inside = (
              <>
                <Icon name={x.icon} size={21} className="shrink-0 text-mute" />
                <span className="min-w-0 flex-1 truncate">{x.label}</span>
                {x.now && <span className="shrink-0 text-[14.5px] font-normal text-mute">{x.now}</span>}
              </>
            );
            return x.href ? (
              <Link key={x.id} href={x.href} className={look}>
                {inside}
              </Link>
            ) : (
              <button key={x.id} type="button" onClick={pick(x.run!)} className={look}>
                {inside}
              </button>
            );
          })}
        </Modal>
      )}
      <p role="status" className={note ? "absolute inset-x-3 top-[calc(100%-46px)] rounded-xl bg-[#15171e] px-3 py-2 text-[14px] font-medium text-white shadow-lg" : "sr-only"}>
        {note}
      </p>
    </div>
  );
}
