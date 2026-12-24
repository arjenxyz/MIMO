"use client";

import { useRef, useState, type ReactNode } from "react";
import { useDockPicture } from "@/lib/dockThemePref";
import { Icon, type IconName } from "../ui/Icon";
import { Modal } from "../ui/Modal";
import { DockPicture } from "./DockPicture";

export type SettingsPage<T extends string> = {
  id: T;
  label: string;
  icon: IconName;
  /** What stands on the page, for the search. */
  words: readonly string[];
  /** Shown at the end of the row: how it is set now, or a number. */
  now?: ReactNode;
};
export type SettingsGroup<T extends string> = { head: string; tabs: readonly SettingsPage<T>[] };

const round = "tap grid h-11 w-11 shrink-0 place-items-center rounded-full";

/**
 * The window for settings. On a big screen: the list on the left and the page on the right, over The Dock.
 * On a phone it takes the whole screen: first the list under a picture, then the page with a way back.
 */
export function SettingsFrame<T extends string>({
  label,
  groups,
  tab,
  onTab,
  onClose,
  paged,
  onPaged,
  face,
  card,
  leave = (run) => run(),
  children,
}: {
  label: string;
  groups: readonly SettingsGroup<T>[];
  tab: T;
  onTab: (t: T) => void;
  onClose: () => void;
  /** On a phone: the page is open, not the list. */
  paged: boolean;
  onPaged: (on: boolean) => void;
  /** Under the picture, on a phone. */
  face: ReactNode;
  /** At the top of the list, on a big screen. */
  card: ReactNode;
  /** Asks first when something is not saved yet. */
  leave?: (run: () => void) => void;
  children: ReactNode;
}) {
  const [find, setFind] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const picture = useDockPicture();
  const q = find.trim().toLowerCase();
  const all = groups.flatMap((g) => [...g.tabs]);
  const open = all.find((t) => t.id === tab) ?? all[0];
  // The word that was found stands under the name of its page.
  const shown = groups
    .map((g) => ({
      head: g.head,
      tabs: g.tabs.flatMap((t) => {
        const word = t.words.find((w) => w.toLowerCase().includes(q));
        const name = t.label.toLowerCase().includes(q);
        return !q || name || word ? [{ ...t, hit: q && !name ? word : undefined }] : [];
      }),
    }))
    .filter((g) => g.tabs.length > 0);
  const go = (t: T) => {
    onTab(t);
    scroller.current?.scrollTo(0, 0);
  };
  const close = () => leave(onClose);
  // The back button of a phone goes to the list first.
  const back = () => (paged && window.innerWidth < 768 ? leave(() => onPaged(false)) : close());

  return (
    <Modal full label={label} onClose={close} onBack={back}>
      <div className="flex h-full min-h-0">
        <aside className={`${paged ? "hidden md:flex" : "flex"} min-h-0 w-full shrink-0 flex-col bg-rail md:w-[256px]`}>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[calc(1.5rem+env(safe-area-inset-bottom))] md:px-3 md:pb-4 md:pt-3">
            <div className="md:hidden">
              <div className="relative h-[calc(142px+env(safe-area-inset-top))] overflow-hidden">
                <DockPicture id={picture} />
                <button type="button" onClick={close} aria-label="Close settings" className="tap absolute right-3 top-[calc(0.75rem+env(safe-area-inset-top))] grid h-11 w-11 place-items-center rounded-full bg-[#101a60]/75 text-white">
                  <Icon name="close" size={20} />
                </button>
              </div>
              <div className="px-4">{face}</div>
            </div>
            <div className="hidden md:block">{card}</div>
            <label className="relative mx-4 mt-4 block md:mx-0 md:mt-2">
              <Icon name="search" size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mute md:left-3" />
              <input
                type="search"
                value={find}
                onChange={(e) => setFind(e.target.value)}
                placeholder="Search"
                aria-label="Search the settings"
                autoComplete="off"
                className="min-h-[48px] w-full rounded-full bg-paper pl-10 pr-3 text-[16px] outline-none ring-1 ring-line focus:ring-2 focus:ring-co md:min-h-[38px] md:rounded-xl md:pl-9 md:text-[15px]"
              />
            </label>
            <nav aria-label={label} className="px-4 md:px-0">
              {shown.map((g) => (
                <div key={g.head} className="mt-5 md:mt-4 md:border-t md:border-line md:pt-4 md:first:border-0 md:first:pt-0">
                  <h3 className="mb-1.5 px-3 text-[13.5px] font-semibold text-mute md:mb-1">{g.head}</h3>
                  <ul className="overflow-hidden rounded-[20px] bg-paper md:rounded-none md:bg-transparent">
                    {g.tabs.map((t) => (
                      <li key={t.id} className="border-t border-line first:border-0 md:mb-0.5 md:border-0">
                        <button
                          type="button"
                          onClick={() => go(t.id)}
                          aria-current={tab === t.id ? "page" : undefined}
                          className={`tap flex min-h-[56px] w-full items-center gap-3 px-3.5 py-1.5 text-left text-[16px] font-medium md:min-h-[40px] md:rounded-xl md:px-3 md:text-[15px] ${tab === t.id ? "md:bg-ink/[0.08] md:font-semibold" : "md:text-mute md:hover:bg-ink/[0.04] md:hover:text-ink"}`}
                        >
                          <Icon name={t.icon} size={19} className="shrink-0 text-co md:text-current" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate">{t.label}</span>
                            {t.hit && <span className="block truncate text-[13px] font-normal text-mute">{t.hit}</span>}
                          </span>
                          {t.now !== undefined && t.now !== null && <span className={`shrink-0 text-[14px] font-medium tabular-nums text-mute md:text-[13px] ${typeof t.now === "number" ? "" : "md:hidden"}`}>{t.now}</span>}
                          <Icon name="chevron" size={17} className="shrink-0 text-mute md:hidden" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              {shown.length === 0 && (
                <p role="status" className="px-3 pt-6 text-[15px] text-mute">
                  Nothing with “{find.trim()}”.
                </p>
              )}
            </nav>
          </div>
        </aside>

        <div className={`${paged ? "flex" : "hidden md:flex"} min-h-0 min-w-0 flex-1 flex-col`}>
          <div className="flex shrink-0 items-center gap-1 border-b border-line px-1.5 pt-[env(safe-area-inset-top)] md:h-14 md:pl-8 md:pr-2.5 md:pt-0">
            <button type="button" onClick={() => leave(() => onPaged(false))} aria-label="All settings" className={`${round} hover:bg-soft md:hidden`}>
              <Icon name="back" size={20} />
            </button>
            <h2 className="flex-1 truncate text-center font-show text-[17px] font-bold md:text-left">{open.label}</h2>
            <button type="button" onClick={close} aria-label="Close settings" className={`${round} text-mute hover:bg-soft hover:text-ink`}>
              <Icon name="close" size={20} />
            </button>
          </div>
          <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-5 md:px-8 md:pb-10 md:pt-6">{children}</div>
        </div>
      </div>
    </Modal>
  );
}
