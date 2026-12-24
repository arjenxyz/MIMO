"use client";

import { useState } from "react";
import type { CommunitySettings } from "@/lib/chat";
import { BotAvatar } from "../BotAvatar";
import { call, type Dock } from "./data";
import { Block, Page, Problem, Toggle, input } from "./parts";

export function Bot({ d }: { d: Dock }) {
  const [next, setNext] = useState<CommunitySettings | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const s = next ?? d.settings;
  const save = (patch: Partial<CommunitySettings>) => {
    const all = { ...s, ...patch };
    setNext(all);
    void call("community_settings_save", { p: all }).then(async (e) => {
      setErr(e);
      await d.load();
      setNext(null);
    });
  };
  return (
    <Page title="Daily posts" lead="What the MIMO bot writes in The Dock by itself." action={<BotAvatar />}>
      <Problem>{err}</Problem>
      <Block title="Word of the day">
        <Toggle title="Post a word every day" note="One Oxford 3000 word in #word-of-the-day." on={s.wotd_on} disabled={!d.ready} onClick={() => save({ wotd_on: !s.wotd_on })} />
        <Toggle title="Ask a question with it" note="The bot asks for a sentence with the word in #english-practice." on={s.question_on && s.wotd_on} disabled={!d.ready || !s.wotd_on} onClick={() => save({ question_on: !s.question_on })} />
        <label className="flex items-center justify-between gap-4 py-3 last:pb-0">
          <span className="min-w-0">
            <span className="block text-[16px] font-semibold leading-snug">Time in Turkey</span>
            <span className="mt-0.5 block text-[14px] leading-snug text-mute">After 9:00, the word comes when someone opens MIMO.</span>
          </span>
          <select value={s.wotd_hour} disabled={!d.ready || !s.wotd_on} onChange={(e) => save({ wotd_hour: Number(e.target.value) })} className={`${input} !w-[104px] shrink-0 font-semibold disabled:opacity-50`}>
            {Array.from({ length: 24 }, (_, h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, "0")}:00
              </option>
            ))}
          </select>
        </label>
      </Block>
      <Block title="News from MIMO">
        <Toggle title="Post update notes" note="The bot writes in #updates when something new is live." on={s.updates_on} disabled={!d.ready} onClick={() => save({ updates_on: !s.updates_on })} />
      </Block>
    </Page>
  );
}
