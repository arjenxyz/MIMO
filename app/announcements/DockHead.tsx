"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useDockPicture, useDockTheme } from "@/lib/dockThemePref";
import { clock, clockOf, useQuiet } from "@/lib/quiet";
import { Icon } from "../ui/Icon";
import { DockPicture } from "./DockPicture";

const ROUND = "tap grid h-10 w-10 shrink-0 place-items-center rounded-full text-white hover:bg-white/20";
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

/** Something that is on, off or chosen: two of them stand side by side at the top of the menu. */
function Tile({ icon, children, now, on = false, onClick }: { icon: Parameters<typeof Icon>[0]["name"]; children: ReactNode; now: ReactNode; on?: boolean; onClick: () => void }) {
  return (
    <button type="button" role="menuitem" tabIndex={-1} onClick={onClick} className="tap flex min-w-0 flex-col gap-2 rounded-2xl bg-ink/[0.05] p-3 text-left hover:bg-ink/[0.08] focus-visible:bg-ink/[0.08]">
      <span className={`grid h-8 w-8 place-items-center rounded-full ${on ? "bg-co text-white" : "bg-co/[0.12] text-co"}`}>
        <Icon name={icon} size={17} />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[14.5px] font-semibold leading-tight">{children}</span>
        <span className="mt-0.5 block truncate text-[13px] leading-tight text-mute">{now}</span>
      </span>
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
        <>
          {/* The channels stay where they are, out of focus, until the menu closes. */}
          <div className="modal-fade absolute inset-x-0 top-full h-[calc(100dvh-142px-env(safe-area-inset-top))] bg-rail/60 backdrop-blur-[7px] md:h-[calc(100dvh-142px)]" aria-hidden="true" onClick={close} />
          <div
            ref={menu}
            id={id}
            role="menu"
            aria-label="The Dock"
            // It comes down out of the picture, as wide as the picture, with soft lower corners.
            className="dock-unfold absolute inset-x-0 top-full max-h-[calc(100dvh-170px)] overflow-y-auto rounded-b-[26px] bg-paper p-3 shadow-[0_22px_40px_-18px_rgb(6_14_64/0.45)]"
          >
            <div className="grid grid-cols-2 gap-2">
              <Tile icon="moon" on={Boolean(until)} onClick={pick(onQuiet)} now={until ? `On to ${clockOf(until)}` : quiet.on ? `${clock(quiet.from)}–${clock(quiet.to)}` : "Off"}>
                Quiet hours
              </Tile>
              <Tile icon="palette" onClick={pick(onThemes)} now={theme.name}>
                Themes
              </Tile>
            </div>
            <div className="mt-2 flex flex-col">
              <Item
                icon="check"
                now={unread > 0 && <span className="rounded-full bg-co px-1.5 text-[12px] font-semibold tabular-nums text-white">{unread}</span>}
                onClick={pick(() => {
                  onReadAll();
                  setNote(unread ? "All read. Nice and clean!" : "Nothing new. You read it all.");
                })}
              >
                Mark all as read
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
          </div>
        </>
      )}
      <p role="status" className={note ? "absolute inset-x-3 top-[calc(100%-46px)] rounded-xl bg-[#15171e] px-3 py-2 text-[14px] font-medium text-white shadow-lg" : "sr-only"}>
        {note}
      </p>
    </div>
  );
}
