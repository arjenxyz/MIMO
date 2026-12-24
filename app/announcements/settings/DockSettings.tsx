"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HILL_SKY } from "@/lib/pixelHill";
import { useSky } from "../../ui/pond/useSky";
import { Icon, type IconName } from "../../ui/Icon";
import { DockHill } from "../DockHill";
import { StaffFeed } from "../Staff";
import { Bans } from "./Bans";
import { Bot } from "./Bot";
import { Channels } from "./Channels";
import { useDock } from "./data";
import { AutoGuard } from "./Guard";
import { Members, Mutes } from "./Members";
import { Overview } from "./Overview";
import { Guard } from "./parts";
import { Roles } from "./Roles";

const GROUPS = [
  { head: "The Dock", tabs: [{ id: "overview", label: "Overview", icon: "dock" }, { id: "channels", label: "Channels", icon: "hash" }] },
  { head: "People", tabs: [{ id: "members", label: "Members", icon: "user" }, { id: "roles", label: "Roles", icon: "users" }] },
  { head: "MIMO bot", tabs: [{ id: "bot", label: "Daily posts", icon: "bolt" }, { id: "guard", label: "Auto moderation", icon: "eye" }] },
  { head: "Safety", tabs: [{ id: "mutes", label: "Muted members", icon: "soundOff" }, { id: "bans", label: "Bans", icon: "block" }, { id: "audit", label: "Audit log", icon: "copy" }] },
] as const satisfies readonly { head: string; tabs: readonly { id: string; label: string; icon: IconName }[] }[];
export type SettingsTab = (typeof GROUPS)[number]["tabs"][number]["id"];
const TABS: readonly { id: SettingsTab; label: string }[] = GROUPS.flatMap((g) => [...g.tabs]);
export const isSettingsTab = (v: string | null): v is SettingsTab => TABS.some((t) => t.id === v);

/** The settings of The Dock, over the whole screen. On a phone the list comes first, then the page. */
export function DockSettings({ tab: first, edit, onClose }: { tab?: SettingsTab; edit?: string | null; onClose: () => void }) {
  const d = useDock();
  const sky = useSky() ?? "day";
  const [tab, setTab] = useState<SettingsTab>(first ?? "overview");
  // A second press on the open tab starts its page again.
  const [turn, setTurn] = useState(0);
  const [paged, setPaged] = useState(Boolean(first));
  const [shake, setShake] = useState(0);
  const dirty = useRef(false);
  const box = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const setDirty = useCallback((on: boolean) => {
    dirty.current = on;
    if (!on) setShake(0);
  }, []);
  const leave = useCallback((run: () => void) => (dirty.current ? setShake((n) => n + 1) : run()), []);
  const guard = useMemo(() => ({ setDirty, shake, leave }), [setDirty, shake, leave]);
  const go = (t: SettingsTab) =>
    leave(() => {
      setTab(t);
      setTurn((n) => n + 1);
      setPaged(true);
      scroller.current?.scrollTo(0, 0);
    });

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    return () => before?.focus?.();
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      // A question on top of the settings closes first.
      if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector("[role=alertdialog]")) leave(onClose);
      if (e.key !== "Tab") return;
      const all = [...(box.current?.querySelectorAll<HTMLElement>("button,input,select,textarea,a[href]") ?? [])].filter((x) => x.offsetParent && !(x as HTMLButtonElement).disabled);
      const end = e.shiftKey ? all[0] : all.at(-1);
      if (document.activeElement === end || (e.shiftKey && document.activeElement === box.current)) {
        e.preventDefault();
        (e.shiftKey ? all.at(-1) : all[0])?.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [leave, onClose]);

  const page = {
    overview: () => <Overview d={d} go={go} />,
    channels: () => <Channels d={d} edit={turn === 0 ? edit : null} />,
    members: () => <Members d={d} />,
    roles: () => <Roles d={d} />,
    bot: () => <Bot d={d} />,
    guard: () => <AutoGuard d={d} />,
    mutes: () => <Mutes d={d} />,
    bans: () => <Bans d={d} />,
    audit: () => (
      <div className="-mx-3 -mt-5 md:-mx-6 md:-mt-7">
        <StaffFeed channel="audit-log" />
      </div>
    ),
  }[tab];
  const round = "tap grid h-11 w-11 shrink-0 place-items-center rounded-full";

  return (
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label="The Dock settings" className="fixed inset-0 z-[70] flex bg-paper outline-none">
      <aside className={`${paged ? "hidden md:flex" : "flex"} min-h-0 w-full flex-col bg-[rgb(247_248_252)] md:w-auto md:min-w-[264px] md:flex-[1_0_264px] md:items-end`}>
        <div className="min-h-0 w-full flex-1 overflow-y-auto overscroll-contain pb-[calc(1.5rem+env(safe-area-inset-bottom))] md:w-[264px] md:px-3 md:pt-6">
          <div className="relative h-[calc(142px+env(safe-area-inset-top))] overflow-hidden md:h-[142px] md:rounded-[18px]" style={{ backgroundColor: HILL_SKY[sky] }}>
            <DockHill />
            <div className="absolute inset-x-0 top-0 flex items-start justify-between pl-4 pr-1.5 pt-[calc(0.5rem+env(safe-area-inset-top))] text-white">
              <h2 className="pt-2 font-show text-[20px] font-bold leading-tight tracking-[-0.02em]">The Dock settings</h2>
              <button type="button" onClick={() => leave(onClose)} aria-label="Close settings" className={`${round} hover:bg-white/20 md:hidden`}>
                <Icon name="close" size={21} />
              </button>
            </div>
          </div>
          <nav aria-label="Settings" className="px-3 md:px-0">
            {GROUPS.map((g) => (
              <div key={g.head} className="mt-5">
                <h3 className="mb-1 px-3 text-[13.5px] font-semibold text-mute">{g.head}</h3>
                <ul className="overflow-hidden rounded-2xl bg-paper md:rounded-none md:bg-transparent">
                  {g.tabs.map((t) => (
                    <li key={t.id} className="border-t border-line first:border-0 md:border-0">
                      <button
                        type="button"
                        onClick={() => go(t.id)}
                        aria-current={tab === t.id ? "page" : undefined}
                        className={`tap flex min-h-[52px] w-full items-center gap-3 px-3.5 text-left text-[16px] font-medium md:min-h-[40px] md:rounded-xl md:px-3 md:text-[15.5px] ${tab === t.id ? "md:bg-ink/[0.08] md:font-semibold" : "md:text-mute md:hover:bg-ink/[0.04] md:hover:text-ink"}`}
                      >
                        <Icon name={t.icon} size={18} className="shrink-0 text-co md:text-current" />
                        <span className="flex-1">{t.label}</span>
                        {t.id === "mutes" && d.mutes.length > 0 && <span className="rounded-full bg-soft px-2 text-[13px] font-semibold tabular-nums text-mute">{d.mutes.length}</span>}
                        <Icon name="chevron" size={17} className="text-mute md:hidden" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
      </aside>

      <div className={`${paged ? "flex" : "hidden md:flex"} min-h-0 min-w-0 flex-1 flex-col md:flex-[1_1_820px]`}>
        <div className="flex shrink-0 items-center gap-1 px-1.5 pt-[env(safe-area-inset-top)] shadow-[0_1px_0_rgb(var(--ink)/0.07)] md:hidden">
          <button type="button" onClick={() => leave(() => setPaged(false))} aria-label="All settings" className={`${round} hover:bg-soft`}>
            <Icon name="back" size={20} />
          </button>
          <p className="flex-1 truncate text-center text-[16px] font-bold">{TABS.find((t) => t.id === tab)?.label}</p>
          <button type="button" onClick={() => leave(onClose)} aria-label="Close settings" className={`${round} hover:bg-soft`}>
            <Icon name="close" size={20} />
          </button>
        </div>
        <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="flex min-h-full items-stretch">
            <div className="w-full min-w-0 max-w-[740px] px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-5 md:px-10 md:pb-14 md:pt-12">
              <Guard.Provider value={guard}>
                <div key={`${tab}.${turn}`}>{page()}</div>
              </Guard.Provider>
            </div>
            <div className="hidden shrink-0 pr-6 pt-12 md:block">
              <button type="button" onClick={() => leave(onClose)} aria-label="Close settings" className="tap sticky top-12 flex flex-col items-center gap-1 text-mute hover:text-ink">
                <span className="grid h-10 w-10 place-items-center rounded-full border-2 border-current">
                  <Icon name="close" size={18} />
                </span>
                <span className="text-[13px] font-semibold">Esc</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
