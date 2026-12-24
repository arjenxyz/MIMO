"use client";

import { useState } from "react";
import { EMOJI_GROUPS, findEmoji, type Emoji } from "@/lib/emoji";
import { EMOTE_NAMES, emoteLabel, findEmotes, type EmoteName } from "@/lib/emoteNames";
import { setPlay, usePlay } from "@/lib/emotePlayPref";
import { Icon } from "../ui/Icon";
import { AnyEmoji, Emote } from "./Emote";

const TAB = "mimo.emojiTab";
const readTab = (): "mimo" | "emoji" => {
  try {
    return localStorage.getItem(TAB) === "emoji" ? "emoji" : "mimo";
  } catch {
    return "mimo";
  }
};
const FRIENDS = [
  { title: "Mimo", start: "mimo-" },
  { title: "Friends", start: "" },
].map((g) => ({ title: g.title, list: EMOTE_NAMES.filter((e) => e.code.startsWith("mimo-") === Boolean(g.start)) }));

/** Every emoji of the chat, the moving ones first; to look through or to find by its English word. */
export function EmojiPicker({ onPick, focus = false, play = false }: { onPick: (e: string) => void; focus?: boolean; /** Offers the switch for emoji that run on the screen. */ play?: boolean }) {
  const [q, setQ] = useState("");
  const running = usePlay();
  const [tab, setTab] = useState(readTab);
  const [on, setOn] = useState<Emoji | null>(null);
  const looking = q.trim() !== "";
  const moving = looking ? findEmotes(q) : [];
  const found = looking ? findEmoji(q) : [];
  const shown = on ?? (tab === "mimo" ? { e: `:${EMOTE_NAMES[0].code}:`, name: EMOTE_NAMES[0].name } : EMOJI_GROUPS[0].list[0]);
  const pick = (t: "mimo" | "emoji") => {
    setTab(t);
    setOn(null);
    try {
      localStorage.setItem(TAB, t);
    } catch {}
  };
  const grid = (list: Emoji[]) => (
    <div className="grid grid-cols-7 gap-0.5">
      {list.map((x) => (
        <button
          key={x.e}
          type="button"
          onClick={() => onPick(x.e)}
          onMouseEnter={() => setOn(x)}
          onFocus={() => setOn(x)}
          aria-label={x.name}
          className="tap grid h-11 place-items-center rounded-lg text-[23px] leading-none hover:bg-soft"
        >
          {x.e}
        </button>
      ))}
    </div>
  );
  const emotes = (list: EmoteName[]) => (
    <div className="grid grid-cols-5 gap-0.5">
      {list.map((x) => {
        const e = { e: `:${x.code}:`, name: x.name };
        return (
          <button key={x.code} type="button" onClick={() => onPick(e.e)} onMouseEnter={() => setOn(e)} onFocus={() => setOn(e)} aria-label={emoteLabel(x)} title={x.name} className="tap grid h-[60px] place-items-center rounded-lg hover:bg-soft">
            <Emote e={x} size={48} quiet />
          </button>
        );
      })}
    </div>
  );
  const part = (title: string, body: React.ReactNode) => (
    <section key={title} className="mb-2">
      <h3 className="px-1 py-1 text-[12.5px] font-semibold text-mute">{title}</h3>
      {body}
    </section>
  );
  return (
    <div className="flex min-h-0 flex-col">
      <label className="flex items-center gap-2 rounded-xl border-2 border-line bg-paper px-3 focus-within:border-co">
        <Icon name="search" size={16} className="shrink-0 text-mute" />
        <input
          value={q}
          autoFocus={focus}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            if (moving[0]) onPick(`:${moving[0].code}:`);
            else if (found[0]) onPick(found[0].e);
          }}
          placeholder="Find an emoji in English"
          aria-label="Find an emoji"
          className="min-h-[42px] min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-mute"
        />
      </label>
      {!looking && (
        <div className="mt-2 flex border-b border-line text-[14.5px] font-semibold">
          {(["mimo", "emoji"] as const).map((t) => (
            <button key={t} type="button" aria-pressed={tab === t} onClick={() => pick(t)} className={`tap -mb-px min-h-[38px] flex-1 border-b-2 ${tab === t ? "border-co text-co" : "border-transparent text-mute hover:text-ink"}`}>
              {t === "mimo" ? "Mimo and friends" : "Emoji"}
            </button>
          ))}
        </div>
      )}
      <div key={looking ? "find" : tab} className="mt-1.5 h-[232px] overflow-y-auto overscroll-contain">
        {looking ? (
          moving.length || found.length ? (
            <>
              {moving.length > 0 && emotes(moving)}
              {found.length > 0 && grid(found)}
            </>
          ) : (
            <p className="px-1 py-3 text-[14.5px] text-mute">No emoji for this word. Try “happy” or “cat”.</p>
          )
        ) : tab === "mimo" ? (
          FRIENDS.map((g) => part(g.title, emotes(g.list)))
        ) : (
          EMOJI_GROUPS.map((g) => part(g.title, grid(g.list)))
        )}
      </div>
      {play && running.possible && (looking ? moving.length > 0 : tab === "mimo") && (
        <button type="button" role="switch" aria-checked={running.on} onClick={() => setPlay(!running.on)} className="tap mt-1.5 flex min-h-[44px] items-center gap-3 border-t border-line px-1 pt-1.5 text-left">
          <span className="min-w-0 flex-1 text-[14px] font-semibold leading-tight">
            Emoji run around
            <span className="block text-[13px] font-medium text-mute">{running.on ? "Send one alone and watch it." : "They stay in the message."}</span>
          </span>
          <span className={`h-[24px] w-[42px] shrink-0 rounded-full p-[3px] transition-colors ${running.on ? "bg-co" : "bg-mute/40"}`} aria-hidden="true">
            <span className={`block h-[18px] w-[18px] rounded-full bg-white transition-transform motion-reduce:transition-none ${running.on ? "translate-x-[18px]" : ""}`} />
          </span>
        </button>
      )}
      <p className="mt-2 hidden h-[36px] items-center gap-2 border-t border-line pt-2 text-[14.5px] md:flex" aria-hidden="true">
        <span className="text-[22px] leading-none">
          <AnyEmoji e={shown.e} size={28} />
        </span>
        <span className="font-semibold">{shown.name}</span>
      </p>
    </div>
  );
}
