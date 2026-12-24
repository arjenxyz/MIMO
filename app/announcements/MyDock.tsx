"use client";

import { useState, type ReactNode } from "react";
import { saveBanner, useBanners, useLooks } from "@/lib/dockBanners";
import { Framed } from "./Wear";
import { useDockTheme } from "@/lib/dockThemePref";
import { clock, clockOf, useQuiet } from "@/lib/quiet";
import { DockPrivacy } from "../account/DockPrivacy";
import { Icon } from "../ui/Icon";
import { Switch } from "../ui/SettingsParts";
import { PicturePicker } from "./DockPicture";
import { Face, ROLE, type Member } from "./Members";
import { ProfileFace, type CardRole } from "./ProfileCard";
import { SettingsFrame, type SettingsGroup } from "./SettingsFrame";
import { ThemePicker } from "./Themes";

export type MyTab = "me" | "privacy" | "look" | "news" | "muted";

function Row({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-4 px-4 py-4">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        <p className="text-[14px] text-mute">{hint}</p>
      </div>
      {children}
    </div>
  );
}
function Part({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="mb-8 last:mb-0">
      <h3 className="text-[16px] font-bold">{title}</h3>
      {note && <p className="text-[14px] text-mute">{note}</p>}
      <div className="mt-2.5">{children}</div>
    </section>
  );
}

/** Your own part of The Dock: how members see you, and settings that change only The Dock. The rest of MIMO has its own pages. */
export function MyDock({
  tab: first,
  list,
  me,
  onlyNew,
  onOnlyNew,
  muted,
  onUnmute,
  onQuiet,
  onMarket,
  onClose,
}: {
  tab: MyTab;
  /** On a phone: begin with the list, not with the page. */
  list: boolean;
  /** Null: not signed in, so there are only settings. */
  me: { member: Member; roles: CardRole[] } | null;
  onlyNew: boolean;
  onOnlyNew: () => void;
  muted: { id: string; name: string }[];
  onUnmute: (id: string) => void;
  onQuiet: () => void;
  onMarket: () => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<MyTab>(me || (first !== "me" && first !== "privacy") ? first : "look");
  const [paged, setPaged] = useState(!list);
  const { quiet, until } = useQuiet();
  const theme = useDockTheme();
  const banner = useBanners()[me?.member.key ?? ""] ?? "hill";
  const look = useLooks()[me?.member.key ?? ""];
  const [bad, setBad] = useState<string | null>(null);
  const groups: SettingsGroup<MyTab>[] = [
    ...(me ? [{ head: "You", tabs: [{ id: "me", label: "My profile", icon: "user", words: ["Banner", "Preview"] }, { id: "privacy", label: "Privacy", icon: "lock", words: ["Who can write to me", "Message requests", "Blocked members"] }] } as const] : []),
    {
      head: "The Dock for you",
      tabs: [
        { id: "look", label: "Appearance", icon: "palette", words: ["Theme", "Colours", "Dark: Midnight"], now: theme.name },
        { id: "news", label: "Notifications", icon: "bell", words: ["Quiet hours", "Only what’s new"], now: until || quiet.on ? "Quiet hours" : undefined },
        { id: "muted", label: "Muted channels", icon: "bellOff", words: ["Unmute"], now: muted.length || undefined },
      ],
    },
  ];
  const m = me?.member;
  return (
    <SettingsFrame
      label="Your Dock settings"
      groups={groups}
      tab={tab}
      onTab={(t) => {
        setTab(t);
        setPaged(true);
      }}
      paged={paged}
      onPaged={setPaged}
      onClose={onClose}
      face={
        m ? (
          <div className="flex items-end gap-3">
            <span className="relative -mt-10 shrink-0 rounded-full bg-rail p-[5px]">
              <Framed item={look?.frame} size={84}>
                <Face m={m} size={84} />
              </Framed>
              <span className="absolute bottom-1 right-1 h-6 w-6 rounded-full border-[5px] border-rail bg-ok" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 pb-1 pt-2">
              <p className="headword break-words text-[24px] leading-tight">{m.name}</p>
              <p className="text-[14px] text-mute">{ROLE[m.role].chip}</p>
            </div>
          </div>
        ) : (
          <p className="headword pt-4 text-[24px] leading-tight">Your Dock settings</p>
        )
      }
      card={
        m ? (
          <button type="button" onClick={() => setTab("me")} className="tap flex w-full items-center gap-3 rounded-2xl bg-paper p-2.5 text-left ring-1 ring-line hover:ring-mute/50">
            <Framed item={look?.frame} size={42}>
              <Face m={m} size={42} />
            </Framed>
            <span className="min-w-0">
              <span className="block truncate text-[15.5px] font-bold leading-tight">{m.name}</span>
              <span className="block text-[13px] text-mute">See my profile</span>
            </span>
          </button>
        ) : (
          <p className="px-3 py-2 font-show text-[17px] font-bold">Your Dock settings</p>
        )
      }
    >
      {tab === "me" && me && m ? (
        <div className="flex flex-col gap-7 lg:flex-row lg:items-start">
          <div className="min-w-0 flex-1">
            <button type="button" onClick={onMarket} className="tap mb-8 flex w-full items-center gap-3.5 rounded-2xl bg-co/[0.08] p-3.5 text-left hover:bg-co/[0.13]">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-co text-white">
                <Icon name="store" size={22} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold leading-tight">Frames, cards and more banners</span>
                <span className="mt-0.5 block text-[14px] text-mute">Get them in the Market with your mimos.</span>
              </span>
              <Icon name="chevron" size={16} className="shrink-0 text-mute" />
            </button>
            <Part title="My banner" note="It stands on your card. Every member sees it.">
              <PicturePicker label="My banner" now={look?.banner ? null : banner} onPick={(id) => void saveBanner(m.key, id).then(setBad)} />
              <p role="status" className={bad ? "mt-2.5 rounded-xl bg-badbg px-3.5 py-2.5 text-[14.5px] text-bad" : "sr-only"}>
                {bad}
              </p>
            </Part>
          </div>
          <div className="order-first w-full lg:order-none lg:w-[300px] lg:shrink-0">
            <h3 className="text-[16px] font-bold">Preview</h3>
            <p className="text-[14px] text-mute">Members see you like this.</p>
            <div className="mt-2.5 overflow-hidden rounded-[24px] bg-paper ring-1 ring-line max-lg:max-w-[360px]">
              <ProfileFace m={m} roles={me.roles} banner={banner} look={look} />
            </div>
          </div>
        </div>
      ) : tab === "privacy" && m ? (
        <Part title="Who can write to me">
          <DockPrivacy me={m.key} />
        </Part>
      ) : tab === "look" ? (
        <Part title="Theme" note="Only you see it.">
          <div className="max-w-[460px]">
            <ThemePicker />
          </div>
        </Part>
      ) : tab === "news" ? (
        <div className="card divide-y divide-line">
          <Row title="Quiet hours" hint={until ? `Quiet to ${clockOf(until)}` : quiet.on ? `${clock(quiet.from)}–${clock(quiet.to)}` : "No marks for new messages, when you want."}>
            <button type="button" onClick={onQuiet} className="btn btn-ghost min-h-[40px] shrink-0 px-4 text-[15px]">
              Change
            </button>
          </Row>
          <Row title="Only what’s new" hint="The list shows channels with new messages.">
            <Switch on={onlyNew} label="Only what’s new" onClick={onOnlyNew} />
          </Row>
        </div>
      ) : muted.length === 0 ? (
        <p className="text-[15px] leading-relaxed text-mute">You muted no channel. To mute one, open its menu in the list: right-click it, or press the three dots.</p>
      ) : (
        <ul className="card divide-y divide-line">
          {muted.map((c) => (
            <li key={c.id} className="flex min-h-[56px] items-center gap-2 py-1.5 pl-4 pr-2">
              <Icon name="bellOff" size={17} className="shrink-0 text-mute" />
              <span className="min-w-0 flex-1 truncate">#{c.name}</span>
              <button type="button" onClick={() => onUnmute(c.id)} aria-label={`Unmute #${c.name}`} className="btn btn-ghost min-h-[40px] shrink-0 px-3.5 text-[15px]">
                Unmute
              </button>
            </li>
          ))}
        </ul>
      )}
    </SettingsFrame>
  );
}
