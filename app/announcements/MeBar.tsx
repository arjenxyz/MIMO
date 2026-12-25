"use client";

import type { ComponentProps, ReactNode } from "react";
import type { Look } from "@/lib/market";
import { Icon } from "../ui/Icon";
import { NotesTab } from "./Notes";
import { Avatar as UserPicture } from "../ui/Avatar";
import { BannerArt, Framed } from "./Wear";

/**
 * Who you are, at the bottom of the channels and of the Market: a small profile card that wears your own banner and
 * frame. In the Market it shows at once what you put on. Without a banner it is a plain card in the colours of the Dock.
 * Your notifications are a thin tab behind it.
 */
export function MeBar({ known, user, name, look, state, quiet, unread, onProfile, onNotes, onSettings, onSignIn }: { /** We know if somebody is signed in. */ known: boolean; user: ComponentProps<typeof UserPicture>["user"] | null; name: string; look?: Look; /** What you do now. */ state: string; quiet: boolean; unread: number; onProfile: () => void; onNotes: () => void; onSettings: () => void; onSignIn: () => void }) {
  const banner = user ? look?.banner : undefined;
  const settings = (
    <button type="button" onClick={onSettings} aria-haspopup="dialog" aria-label="Your Dock settings" title="Your Dock settings" className={barButton(Boolean(banner))}>
      <Icon name="settings" size={18} />
    </button>
  );
  let body: ReactNode = <span className="flex-1" />;
  if (known && user)
    body = (
      <>
        <button type="button" onClick={onProfile} aria-haspopup="dialog" title="You in The Dock" className={`tap relative flex h-full min-w-0 flex-1 items-center gap-3 rounded-2xl pl-2.5 text-left focus-visible:!-outline-offset-[3px] ${banner ? "focus-visible:!outline-white" : ""}`}>
          <span className="relative shrink-0">
            <Framed item={look?.frame} size={38}>
              <UserPicture user={user} size={38} />
            </Framed>
            <span className={`absolute -bottom-0.5 -right-0.5 h-[14px] w-[14px] rounded-full border-2 ${banner ? "border-[#141a3c]" : "border-paper"} ${quiet ? "bg-co" : banner ? "bg-[#2fd07c]" : "bg-ok"}`} aria-hidden="true" />
          </span>
          <span className="relative min-w-0">
            {/* Darker behind the words, however long they are, so they are easy to read on every picture. */}
            {banner && <span className="pointer-events-none absolute -bottom-10 -left-[62px] -right-[72px] -top-10 -z-10 mix-blend-multiply bg-[linear-gradient(90deg,rgb(90_94_132),rgb(94_98_136)_calc(100%_-_68px),#fff)]" aria-hidden="true" />}
            <span className="block truncate text-[15px] font-bold leading-tight">{name}</span>
            <span className={`mt-0.5 block truncate text-[12.5px] leading-tight ${banner ? "text-white/90" : "text-mute"}`}>{state}</span>
          </span>
        </button>
        <span className="relative shrink-0 pr-2.5">{settings}</span>
      </>
    );
  else if (known)
    body = (
      <>
        <button type="button" onClick={onSignIn} className="tap flex h-full flex-1 items-center gap-2.5 rounded-2xl pl-4 focus-visible:!-outline-offset-[3px] text-left text-[15px] font-semibold text-co hover:bg-co/[0.06]">
          <Icon name="user" size={20} />
          Sign in
        </button>
        <span className="shrink-0 pr-2">{settings}</span>
      </>
    );
  return (
    <div className="-mx-2 -mb-2 mt-2 flex shrink-0 flex-col">
      {known && user && <NotesTab unread={unread} onOpen={onNotes} />}
      <div className={`group relative isolate flex h-[58px] items-center gap-1 overflow-hidden rounded-2xl ${banner ? "bg-[#141a3c] text-white shadow-[0_6px_16px_-8px_rgb(8_16_60/0.6)]" : "bg-paper text-ink ring-1 ring-line"}`}>
        {banner && (
          <span className="absolute inset-0 -z-10 block" aria-hidden="true">
            {/* The banner is higher than this card: its middle and most of its sky are seen. */}
            <span className="absolute inset-x-0 -top-3 block h-[94px]">
              <BannerArt key={banner.id} item={banner} still="hover" />
            </span>
          </span>
        )}
        {body}
      </div>
    </div>
  );
}
/** `over`: it stands on a picture. */
const barButton = (over: boolean) => `tap grid h-11 w-11 shrink-0 place-items-center rounded-full md:h-9 md:w-9 ${over ? "bg-[#0b1030]/50 text-white hover:bg-[#0b1030]/80 focus-visible:!outline-white" : "text-ink hover:bg-ink/[0.06] hover:text-co"}`;
