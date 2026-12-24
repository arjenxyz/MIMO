"use client";

import { useState } from "react";
import { HILL_SKY } from "@/lib/pixelHill";
import { useSky } from "../../ui/pond/useSky";
import { Icon } from "../../ui/Icon";
import { DockHill } from "../DockHill";
import { call, type Dock } from "./data";
import { Block, Page, Problem, SaveBar, input } from "./parts";
import type { SettingsTab } from "./DockSettings";

export function Overview({ d, go }: { d: Dock; go: (t: SettingsTab) => void }) {
  const sky = useSky() ?? "day";
  const [text, setText] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const welcome = text ?? d.settings.welcome;
  const counts: { n: number; one: string; many: string; to: SettingsTab }[] = [
    { n: d.accounts.length, one: "member", many: "members", to: "members" },
    { n: d.channels.filter((c) => !c.archived).length, one: "chat channel", many: "chat channels", to: "channels" },
    { n: d.roles.length, one: "role", many: "roles", to: "roles" },
    { n: d.mutes.length, one: "muted", many: "muted", to: "mutes" },
  ];
  return (
    <Page title="Overview" lead="The Dock at a glance, and the first thing people read in it.">
      <Problem>{err}</Problem>
      <div className="mb-6 overflow-hidden rounded-[20px] ring-1 ring-line">
        <div className="relative h-[136px]" style={{ backgroundColor: HILL_SKY[sky] }}>
          <DockHill />
          <p className="headword absolute left-4 top-3 text-[24px] leading-tight text-white">The Dock</p>
        </div>
        <ul className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
          {counts.map((c) => (
            <li key={c.to} className="bg-paper">
              <button type="button" onClick={() => go(c.to)} className="tap w-full px-4 py-3 text-left hover:bg-soft">
                <span className="block font-show text-[24px] font-bold leading-none tabular-nums">{d.ready ? c.n : "–"}</span>
                <span className="mt-1 block text-[14px] text-mute">{c.n === 1 ? c.one : c.many}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <Block title="Welcome message" note="It stands at the top of #general. Leave it empty to show none.">
        <textarea value={welcome} onChange={(e) => setText(e.target.value.slice(0, 500))} rows={4} aria-label="Welcome message" placeholder="For example: Welcome! Say hello and tell us which words you’re learning." className={`${input} py-2.5 leading-relaxed`} />
        <p className="mt-1 text-right text-[13px] tabular-nums text-mute">{welcome.length} / 500</p>
        {welcome.trim() && (
          <div className="mt-2">
            <p className="mb-1.5 text-[14px] font-semibold">How it looks</p>
            <p className="flex max-w-[560px] items-start gap-2.5 whitespace-pre-wrap break-words rounded-xl bg-hl/40 px-3.5 py-2.5 text-[14.5px] leading-relaxed">
              <Icon name="hash" size={16} className="mt-1 shrink-0 text-mute" />
              <span className="min-w-0">{welcome}</span>
            </p>
          </div>
        )}
      </Block>
      <SaveBar
        dirty={welcome !== d.settings.welcome}
        onReset={() => setText(null)}
        onSave={async () => {
          const e = await call("community_settings_save", { p: { ...d.settings, welcome } });
          setErr(e);
          if (e) return;
          await d.load();
          setText(null);
        }}
      />
    </Page>
  );
}
