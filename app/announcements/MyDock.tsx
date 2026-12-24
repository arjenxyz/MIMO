"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { setPlay, usePlay } from "@/lib/emotePlayPref";
import { clock, clockOf, useQuiet } from "@/lib/quiet";
import { DockPrivacy } from "../account/DockPrivacy";
import { Icon } from "../ui/Icon";
import { Modal, ModalHead } from "../ui/Modal";
import { Switch } from "../ui/SettingsParts";
import type { RoleTag } from "./Members";
import { VoiceDevices } from "./VoiceDevices";
import { ThemePicker } from "./Themes";

/** "voice" is the settings, at the part about voice rooms. */
export type MyTab = "me" | "settings" | "voice";

function Row({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-4 px-4 py-3.5">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        <p className="text-[14px] text-mute">{hint}</p>
      </div>
      {children}
    </div>
  );
}
const Heading = ({ children }: { children: ReactNode }) => <h3 className="mb-2 mt-5 text-[15px] font-bold first:mt-0">{children}</h3>;

/** Your own part of The Dock: how members see you, and settings that change only The Dock. The rest of MIMO has its own pages. */
export function MyDock({
  tab: first,
  me,
  onlyNew,
  onOnlyNew,
  muted,
  onUnmute,
  onQuiet,
  onClose,
}: {
  tab: MyTab;
  /** Null: not signed in, so there are only settings. */
  me: { id: string; name: string; picture: ReactNode; developer: boolean; tag: RoleTag } | null;
  onlyNew: boolean;
  onOnlyNew: () => void;
  muted: { id: string; name: string }[];
  onUnmute: (id: string) => void;
  onQuiet: () => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"me" | "settings">(me && first === "me" ? "me" : "settings");
  const voice = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (first === "voice") requestAnimationFrame(() => voice.current?.scrollIntoView({ block: "start" }));
  }, [first]);
  const { quiet, until } = useQuiet();
  const play = usePlay();
  const tabs = useRef<HTMLDivElement>(null);
  const arrows = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const next = tab === "me" ? "settings" : "me";
    setTab(next);
    tabs.current?.querySelector<HTMLElement>(`#my-${next}`)?.focus();
  };
  return (
    <Modal onClose={onClose} labelledBy="my-dock" width={480}>
      <ModalHead id="my-dock" title="You in The Dock" onClose={onClose} note="These settings change only The Dock." />
      {me && (
        <div ref={tabs} role="tablist" aria-labelledby="my-dock" onKeyDown={arrows} className="mb-4 grid grid-cols-2 gap-1 rounded-2xl bg-soft p-1">
          {(["me", "settings"] as const).map((t) => (
            <button
              key={t}
              id={`my-${t}`}
              type="button"
              role="tab"
              aria-selected={tab === t}
              aria-controls="my-panel"
              tabIndex={tab === t ? 0 : -1}
              onClick={() => setTab(t)}
              className={`tap inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl text-[15px] font-semibold ${tab === t ? "bg-paper text-ink shadow-[0_1px_3px_rgb(var(--ink)/0.12)]" : "text-mute hover:text-ink"}`}
            >
              <Icon name={t === "me" ? "user" : "settings"} size={17} />
              {t === "me" ? "Me" : "Settings"}
            </button>
          ))}
        </div>
      )}
      <div id="my-panel" role={me ? "tabpanel" : undefined} aria-labelledby={me ? `my-${tab}` : undefined}>
        {me && tab === "me" ? (
          <>
            <div className="mb-4 flex items-center gap-4 rounded-[20px] bg-mist p-4">
              {me.picture}
              <div className="min-w-0">
                <p className="headword break-words text-[23px] leading-tight">{me.name}</p>
                <p className="mt-0.5 text-[14px] text-mute">Members see this name and picture.</p>
                {(me.developer || me.tag) && (
                  <p className="mt-2 flex flex-wrap gap-1.5 text-[12.5px] font-bold">
                    {me.developer && <span className="rounded-full bg-co px-2.5 py-0.5 text-white">developer</span>}
                    {me.tag && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-2.5 py-0.5">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: me.tag.color }} aria-hidden="true" />
                        {me.tag.name}
                      </span>
                    )}
                  </p>
                )}
              </div>
            </div>
            <DockPrivacy me={me.id} />
          </>
        ) : (
          <>
            <Heading>Theme</Heading>
            <ThemePicker />
            <Heading>Messages</Heading>
            <div className="card divide-y divide-line">
              <Row title="Quiet hours" hint={until ? `Quiet to ${clockOf(until)}` : quiet.on ? `${clock(quiet.from)}–${clock(quiet.to)}` : "No marks for new messages, when you want."}>
                <button type="button" onClick={onQuiet} className="btn btn-ghost min-h-[40px] shrink-0 px-4 text-[15px]">
                  Change
                </button>
              </Row>
              <Row title="Only what’s new" hint="The list shows channels with new messages.">
                <Switch on={onlyNew} label="Only what’s new" onClick={onOnlyNew} />
              </Row>
              {play.possible && (
                <Row title="Emoji run around" hint="Big emoji move over the page.">
                  <Switch on={play.on} label="Emoji run around" onClick={() => setPlay(!play.on)} />
                </Row>
              )}
            </div>
            <div ref={voice} className="scroll-mt-4">
              <Heading>Voice rooms</Heading>
            </div>
            <VoiceDevices />
            <Heading>Muted channels</Heading>
            {muted.length === 0 ? (
              <p className="text-[14.5px] text-mute">None. To mute a channel, open its menu in the list: right-click it, or press the three dots.</p>
            ) : (
              <ul className="card divide-y divide-line">
                {muted.map((c) => (
                  <li key={c.id} className="flex min-h-[52px] items-center gap-2 py-1.5 pl-4 pr-2">
                    <Icon name="bellOff" size={17} className="shrink-0 text-mute" />
                    <span className="min-w-0 flex-1 truncate">#{c.name}</span>
                    <button type="button" onClick={() => onUnmute(c.id)} aria-label={`Unmute #${c.name}`} className="btn btn-ghost min-h-[40px] shrink-0 px-3.5 text-[15px]">
                      Unmute
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
