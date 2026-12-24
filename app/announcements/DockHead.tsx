"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { setPlay, usePlay } from "@/lib/emotePlayPref";
import { useDockTheme } from "@/lib/dockThemePref";
import { clock, clockOf, useQuiet } from "@/lib/quiet";
import { Icon } from "../ui/Icon";
import { DockHill } from "./DockHill";
import { DockPier } from "./DockSign";

type Picture = "hill" | "dock";
const PICTURE_KEY = "mimo.dockPicture";

const ROUND = "tap grid h-10 w-10 shrink-0 place-items-center rounded-full text-white hover:bg-white/20";
const ITEM = "tap flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] font-medium text-ink hover:bg-co/[0.09] focus-visible:bg-co/[0.09]";

function Item({ icon, children, onClick, href, checked }: { icon: Parameters<typeof Icon>[0]["name"]; children: ReactNode; onClick?: () => void; href?: string; checked?: boolean }) {
  const inside = (
    <>
      <Icon name={icon} size={18} className="shrink-0 text-co" />
      <span className="min-w-0 flex-1">{children}</span>
      {checked !== undefined && (
        <span className={`grid h-[22px] w-[22px] shrink-0 place-items-center rounded-md border-2 ${checked ? "border-co bg-co text-white" : "border-mute/50"}`} aria-hidden="true">
          {checked && <Icon name="check" size={14} />}
        </span>
      )}
    </>
  );
  return href ? (
    <Link role="menuitem" tabIndex={-1} href={href} className={ITEM} onClick={onClick}>
      {inside}
    </Link>
  ) : (
    <button type="button" role={checked === undefined ? "menuitem" : "menuitemcheckbox"} aria-checked={checked} tabIndex={-1} className={ITEM} onClick={onClick}>
      {inside}
    </button>
  );
}
const Line = () => <div role="separator" className="mx-3 my-1.5 h-px bg-line" />;

/** The top of the channel list: a living picture, the way back to MIMO, and a menu under the name of the community. */
export function DockHead({
  signedIn,
  unread,
  onlyNew,
  onOnlyNew,
  onReadAll,
  onQuiet,
  onMine,
  onThemes,
  onRoom,
  onSettings,
  onMake,
  onUnlock,
}: {
  signedIn: boolean;
  /** How many channels have something new. */
  unread: number;
  onlyNew: boolean;
  onOnlyNew: () => void;
  onReadAll: () => void;
  /** Opens the quiet hours. */
  onQuiet: () => void;
  /** Opens your own part, with who may write to you. */
  onMine: () => void;
  /** Opens the themes. */
  onThemes: () => void;
  /** Make a watch room; missing while there are none. */
  onRoom?: () => void;
  /** For the developer. */
  onSettings?: () => void;
  /** The developer’s account, but signed in another way: the settings need the developer sign-in. */
  onUnlock?: () => void;
  onMake?: (what: "channel" | "category") => void;
}) {
  const { quiet, until } = useQuiet();
  const theme = useDockTheme();
  const play = usePlay();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [picture, setPicture] = useState<Picture>("hill");
  const box = useRef<HTMLDivElement>(null);
  const name = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    try {
      if (localStorage.getItem(PICTURE_KEY) === "dock") setPicture("dock");
    } catch {}
  }, []);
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

  function changePicture() {
    const next: Picture = picture === "hill" ? "dock" : "hill";
    setPicture(next);
    try {
      localStorage.setItem(PICTURE_KEY, next);
    } catch {}
  }

  return (
    <div ref={box} onKeyDown={keys} className="relative z-20 -mx-4 mb-3 mt-[calc(-1*env(safe-area-inset-top))] shrink-0 md:mt-0">
      <div className="relative h-[calc(142px+env(safe-area-inset-top))] overflow-hidden pt-[env(safe-area-inset-top)] text-white md:h-[142px] md:pt-0">
        {picture === "hill" ? <DockHill /> : <DockPier />}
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
          className="rise absolute inset-x-3 top-[calc(54px+env(safe-area-inset-top))] max-h-[calc(100dvh-80px)] overflow-y-auto rounded-[20px] bg-paper p-1.5 shadow-[0_18px_44px_-10px_rgb(22_50_156/0.45)] ring-1 ring-ink/[0.07] md:top-[54px]"
        >
          <Item icon="userPlus" onClick={pick(() => void invite())}>
            Invite a friend
          </Item>
          {onSettings && (
            <>
              <Item icon="settings" onClick={pick(onSettings)}>
                The Dock settings
              </Item>
              <Item icon="plus" onClick={pick(() => onMake?.("channel"))}>
                Make a channel
              </Item>
              <Item icon="hash" onClick={pick(() => onMake?.("category"))}>
                Make a category
              </Item>
              <Line />
            </>
          )}
          {onUnlock && (
            <Item icon="settings" onClick={pick(onUnlock)}>
              The Dock settings
              <span className="block text-[13px] font-medium leading-snug text-mute">Sign in with ArjenHub to open them</span>
            </Item>
          )}
          {onRoom && (
            <Item icon="play" onClick={pick(onRoom)}>
              Make a watch room
            </Item>
          )}
          <Line />
          <Item
            icon="check"
            onClick={pick(() => {
              onReadAll();
              setNote(unread ? "All read. Nice and clean!" : "Nothing new. You read it all.");
            })}
          >
            Mark all as read
          </Item>
          <Item icon="bell" checked={onlyNew} onClick={onOnlyNew}>
            Only what’s new
          </Item>
          {play.possible && (
            <Item icon="smile" checked={play.on} onClick={() => setPlay(!play.on)}>
              Emoji run around
            </Item>
          )}
          <Item icon="moon" onClick={pick(onQuiet)}>
            <span className="flex items-baseline justify-between gap-2">
              Quiet hours
              <span className="text-[13px] font-semibold text-mute">{until ? `to ${clockOf(until)}` : quiet.on ? `${clock(quiet.from)}–${clock(quiet.to)}` : "Off"}</span>
            </span>
          </Item>
          <Line />
          <Item icon="palette" onClick={pick(onThemes)}>
            <span className="flex items-baseline justify-between gap-2">
              Themes
              <span className="text-[13px] font-semibold text-mute">{theme.name}</span>
            </span>
          </Item>
          <Item icon="refresh" onClick={changePicture}>
            Change the picture
          </Item>
          {signedIn && (
            <Item icon="lock" onClick={pick(onMine)}>
              Who can write to me
            </Item>
          )}
          <Line />
          <Item icon="info" href="/rules">
            Rules
          </Item>
          <Item icon="flag" href="/feedback">
            Tell us a problem
          </Item>
        </div>
      )}
      <p role="status" className={note ? "absolute inset-x-3 top-[calc(100%-46px)] rounded-xl bg-[#15171e] px-3 py-2 text-[14px] font-medium text-white shadow-lg" : "sr-only"}>
        {note}
      </p>
    </div>
  );
}
