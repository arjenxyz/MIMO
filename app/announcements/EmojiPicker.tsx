"use client";

import { useState } from "react";
import { ALL_EMOJI, EMOJI_GROUPS, findEmoji, type Emoji } from "@/lib/emoji";
import { Icon } from "../ui/Icon";

/** Every emoji of the chat, to look through or to find by its English word. */
export function EmojiPicker({ onPick, focus = false }: { onPick: (e: string) => void; focus?: boolean }) {
  const [q, setQ] = useState("");
  const [on, setOn] = useState<Emoji>(ALL_EMOJI[0]);
  const found = q.trim() ? findEmoji(q) : null;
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
            if (found?.[0]) onPick(found[0].e);
          }}
          placeholder="Find an emoji in English"
          aria-label="Find an emoji"
          className="min-h-[42px] min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-mute"
        />
      </label>
      <div className="mt-2 h-[232px] overflow-y-auto overscroll-contain">
        {found ? (
          found.length ? grid(found) : <p className="px-1 py-3 text-[14.5px] text-mute">No emoji for this word. Try “happy” or “cat”.</p>
        ) : (
          EMOJI_GROUPS.map((g) => (
            <section key={g.title} className="mb-2">
              <h3 className="px-1 py-1 text-[12.5px] font-semibold text-mute">{g.title}</h3>
              {grid(g.list)}
            </section>
          ))
        )}
      </div>
      <p className="mt-2 hidden items-center gap-2 border-t border-line pt-2 text-[14.5px] md:flex" aria-hidden="true">
        <span className="text-[22px] leading-none">{on.e}</span>
        <span className="font-semibold">{on.name}</span>
      </p>
    </div>
  );
}
