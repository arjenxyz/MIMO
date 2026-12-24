"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useDockPicture } from "@/lib/dockThemePref";
import { DockPicture } from "../DockPicture";
import { SettingsFrame, type SettingsGroup } from "../SettingsFrame";
import { StaffFeed } from "../Staff";
import { Bans } from "./Bans";
import { Bot } from "./Bot";
import { Channels } from "./Channels";
import { useDock } from "./data";
import { AutoGuard } from "./Guard";
import { MarketSettings } from "./Market";
import { Members, Mutes } from "./Members";
import { Overview } from "./Overview";
import { Guard } from "./parts";
import { Roles } from "./Roles";

const GROUPS = [
  { head: "The Dock", tabs: [{ id: "overview", label: "Overview", icon: "dock", words: ["Welcome message", "Picture at the top"] }, { id: "channels", label: "Channels", icon: "hash", words: ["Who can read", "Who can write", "Slow mode", "Topic", "News channels"] }, { id: "market", label: "Market", icon: "store", words: ["Mimos", "Prices", "Add a frame, card or banner", "Daily limit"] }] },
  { head: "People", tabs: [{ id: "members", label: "Members", icon: "user", words: ["Roles of a member"] }, { id: "roles", label: "Roles", icon: "users", words: ["Permissions", "Members with this role"] }] },
  { head: "Mimo and friends", tabs: [{ id: "bot", label: "Daily posts", icon: "bolt", words: ["Word of the day", "News from MIMO", "Post update notes"] }, { id: "guard", label: "JUSTO", icon: "eye", words: ["Rules", "Your words", "Never stop", "Try a message"] }] },
  { head: "Safety", tabs: [{ id: "mutes", label: "Muted members", icon: "soundOff", words: [] }, { id: "bans", label: "Bans", icon: "block", words: ["Banned accounts", "Blocked emails"] }, { id: "audit", label: "Audit log", icon: "copy", words: [] }] },
] as const satisfies readonly SettingsGroup<string>[];
export type SettingsTab = (typeof GROUPS)[number]["tabs"][number]["id"];
const TABS: readonly { id: SettingsTab; label: string }[] = GROUPS.flatMap((g) => [...g.tabs]);
export const isSettingsTab = (v: string | null): v is SettingsTab => TABS.some((t) => t.id === v);

/** The settings of The Dock, in the same window as your own settings. */
export function DockSettings({ tab: first, edit, onClose }: { tab?: SettingsTab; edit?: string | null; onClose: () => void }) {
  const d = useDock();
  const picture = useDockPicture();
  const [tab, setTab] = useState<SettingsTab>(first ?? "overview");
  // A second press on the open tab starts its page again.
  const [turn, setTurn] = useState(0);
  const [paged, setPaged] = useState(Boolean(first));
  const [shake, setShake] = useState(0);
  const dirty = useRef(false);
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
    });

  const page = {
    overview: () => <Overview d={d} go={go} />,
    channels: () => <Channels d={d} edit={turn === 0 ? edit : null} />,
    market: () => <MarketSettings />,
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
  const groups: SettingsGroup<SettingsTab>[] = GROUPS.map((g) => ({ head: g.head, tabs: g.tabs.map((t) => ({ ...t, now: t.id === "mutes" ? d.mutes.length || undefined : undefined })) }));

  return (
    <SettingsFrame
      label="The Dock settings"
      groups={groups}
      tab={tab}
      onTab={go}
      paged={paged}
      onPaged={setPaged}
      onClose={onClose}
      leave={leave}
      face={<p className="headword pt-4 text-[24px] leading-tight">The Dock settings</p>}
      card={
        <div className="flex items-center gap-3 rounded-2xl bg-paper p-2.5 ring-1 ring-line">
          <span className="relative h-[42px] w-[60px] shrink-0 overflow-hidden rounded-xl">
            <span className="absolute bottom-0 right-0 block h-[142px] w-[200px] origin-bottom-right scale-[0.42]">
              <DockPicture id={picture} still />
            </span>
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[15.5px] font-bold leading-tight">The Dock</span>
            <span className="block text-[13px] text-mute">Settings for everyone</span>
          </span>
        </div>
      }
    >
      <Guard.Provider value={guard}>
        <div key={`${tab}.${turn}`} className="mx-auto max-w-[740px]">
          {page()}
        </div>
      </Guard.Provider>
    </SettingsFrame>
  );
}
