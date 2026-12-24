"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { dockId, useAccounts } from "@/lib/accounts";
import { friendOf } from "@/lib/cast";
import { daysSince } from "@/lib/presence";
import { Icon } from "../ui/Icon";
import { PixelFriend } from "../ui/pond/PixelFriend";
import { DockPicture } from "./DockPicture";
import { MOVING_CARDS, cardStyle } from "@/lib/marketArt";
import { itemUrl, type Look } from "@/lib/market";
import { BannerArt, Framed } from "./Wear";
import { MovingCard } from "./MovingCard";
import { Face, ROLE, type Member } from "./Members";

const fmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });
const GAP = 24;

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-3 first:border-0 first:pt-0 last:pb-0">
      <h3 className="mb-1 text-[12.5px] font-bold text-mute">{title}</h3>
      {children}
    </section>
  );
}

export type CardRole = { id: number; name: string; color: string };

/** What stands on the card: the picture, what they do now, and their roles. Also the preview in your own settings. */
export function ProfileFace({ m, roles, look, manage, corner, children }: { m: Member; roles: CardRole[]; /** What they wear from the Market. */ look?: Look; manage?: ReactNode; corner?: ReactNode; children?: ReactNode }) {
  const bot = m.role === "bot" ? friendOf(m.name) : null;
  const on = m.online || m.you || bot !== null;
  const accounts = useAccounts();
  const id = bot ? null : dockId(accounts.find((a) => (m.role === "developer" ? a.developer : a.id === m.key)));
  const moves = look?.card && !look.card.image && look.card.id in MOVING_CARDS ? look.card.id : null;
  const days = daysSince(m.joined);
  const since = bot ? bot.since : m.joined && !Number.isNaN(Date.parse(m.joined)) ? fmt.format(new Date(m.joined)) : null;
  return (
    <div style={look?.card ? (cardStyle(look.card.id, itemUrl(look.card), look.card.dark) ?? undefined) : undefined}>
        <div className="relative h-[120px] overflow-hidden" style={bot ? { backgroundColor: bot.back } : undefined}>
          {bot ? (
            <span className="absolute -bottom-1 right-6">
              <PixelFriend who={bot.who} scale={5} act="hop" />
            </span>
          ) : look?.banner ? (
            <BannerArt item={look.banner} />
          ) : (
            <DockPicture id="hill" />
          )}
          {corner}
        </div>

        <div className="relative px-4 pb-4">
          {moves && <MovingCard id={moves} />}
          <div className="relative">
          <div className="flex items-start gap-2">
            <span className="relative -mt-11 shrink-0 rounded-full bg-paper p-[5px]">
              <Framed item={look?.frame} size={82} live>
                <Face m={m} size={82} />
              </Framed>
              {!bot && <span className={`absolute bottom-1 right-1 h-6 w-6 rounded-full border-[5px] border-paper ${on ? "bg-ok" : "bg-mute"}`} aria-hidden="true" />}
            </span>
            {/* What they do now, said by them. */}
            <p className="relative mt-2.5 min-w-0 rounded-2xl rounded-tl-[4px] bg-soft px-3 py-1.5 text-[14px] font-medium leading-snug">{bot ? bot.job : m.role === "developer" && on ? "Building MIMO" : on ? "Online now" : "Away"}</p>
          </div>

          <h2 className="headword mt-1.5 break-words text-[25px] leading-[1.15]">{bot ? bot.name : m.name}</h2>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[14.5px] text-mute">
            {m.role !== "guest" && (
              <span className="grid h-[17px] w-[17px] shrink-0 place-items-center rounded-full bg-co text-white">
                <Icon name="check" size={11} />
              </span>
            )}
            {ROLE[m.role].chip}
            {m.you && " · you"}
            {id && <span className="ml-0.5 rounded-lg bg-soft px-2 py-0.5 text-[13.5px] font-semibold tabular-nums text-ink">{id}</span>}
          </p>

          <div className="mt-3.5 rounded-2xl bg-soft p-3.5">
            {(bot || m.role === "developer") && (
              <Part title="About">
                <p className="text-[15px] leading-relaxed">{bot ? bot.about : ROLE.developer.note}</p>
              </Part>
            )}
            <Part title={m.role === "guest" ? "First visit" : bot ? "Here since" : "Member since"}>
              <p className="text-[15px]">
                {since ?? "Not known"}
                {!bot && days !== null && <span className="text-mute"> · {days === 0 ? "first day" : days === 1 ? "1 day" : `${days} days`}</span>}
              </p>
            </Part>
            {manage ? (
              <Part title="Roles">{manage}</Part>
            ) : (
              roles.length > 0 && (
                <Part title={roles.length === 1 ? "Role" : "Roles"}>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {roles.map((r) => (
                      <li key={r.id} className="inline-flex min-h-[28px] items-center gap-1.5 rounded-lg bg-paper px-2.5 text-[13.5px] font-semibold">
                        <span className="h-2.5 w-2.5 rounded-full ring-1 ring-ink/20" style={{ backgroundColor: r.color }} aria-hidden="true" />
                        {r.name}
                      </li>
                    ))}
                  </ul>
                </Part>
              )
            )}
          </div>
          {children}
          {/* Here the characters live. */}
          {moves && <div className="h-[86px]" aria-hidden="true" />}
          </div>
        </div>
    </div>
  );
}

/** Who somebody is in The Dock: the hill behind them, what they do now, and their roles. It opens next to the name that was pressed. */
export function ProfileCard({ m, roles, look, onClose, onSettings, manage }: { m: Member; roles: CardRole[]; look?: Look; onClose: () => void; /** Your own card. */ onSettings?: () => void; manage?: ReactNode }) {
  const card = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const [spot, setSpot] = useState<CSSProperties | null>(null);
  useLayoutEffect(() => {
    const from = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    const el = card.current!;
    const at = from?.getBoundingClientRect();
    if (at && at.width > 0 && window.innerWidth >= 768) {
      const left = at.left > window.innerWidth / 2 ? at.left - el.offsetWidth - GAP : at.right + GAP;
      setSpot({
        position: "absolute",
        left: Math.max(12, Math.min(left, window.innerWidth - el.offsetWidth - 12)),
        top: Math.max(12, Math.min(at.top - 24, window.innerHeight - el.offsetHeight - 12)),
      });
    }
    close.current?.focus();
    return () => from?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  // The keyboard stays in the card while it is open.
  const stay = (e: KeyboardEvent) => {
    if (e.key !== "Tab") return;
    const all = [...card.current!.querySelectorAll<HTMLElement>("button")];
    const end = e.shiftKey ? all[0] : all[all.length - 1];
    if (document.activeElement !== end) return;
    e.preventDefault();
    (e.shiftKey ? all[all.length - 1] : all[0]).focus();
  };

  return (
    <div className={`fixed inset-0 z-[60] ${spot ? "" : "grid place-items-center overflow-y-auto bg-ink/30 p-4"}`} onClick={onClose}>
      <div
        ref={card}
        role="dialog"
        aria-modal="true"
        aria-label={m.name}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={stay}
        style={spot ?? undefined}
        className="pop max-h-[calc(100dvh-24px)] w-full max-w-[320px] overflow-y-auto rounded-[24px] bg-paper shadow-[0_20px_50px_-12px_rgb(8_16_60/0.45)] ring-1 ring-ink/[0.08]"
      >
        <ProfileFace
          m={m}
          roles={roles}
          look={look}
          manage={manage}
          corner={
            <button ref={close} type="button" onClick={onClose} aria-label="Close" className="tap absolute right-2.5 top-2.5 grid h-9 w-9 place-items-center rounded-full bg-[#101a60]/75 text-white hover:bg-[#101a60]">
            <Icon name="close" size={17} />
          </button>
          }
        >
          {onSettings && (
            <button type="button" onClick={onSettings} className="btn btn-primary press mt-3 min-h-[46px] w-full">
              <Icon name="settings" size={17} /> Your Dock settings
            </button>
          )}
        </ProfileFace>
      </div>
    </div>
  );
}
