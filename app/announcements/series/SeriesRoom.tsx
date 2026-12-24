"use client";

import { useState } from "react";
import { comicFont } from "@/app/fonts";
import { EPISODE } from "@/lib/series/episode1";
import { Icon } from "../../ui/Icon";
import { Player } from "./Player";

/** The series in The Dock: it stands in the place of a channel, like a watch room. */
export function SeriesRoom({ onMenu }: { onMenu: () => void }) {
  const [playing, setPlaying] = useState(false);
  return (
    <section aria-label="Series" className={`${comicFont.variable} flex min-h-0 min-w-0 flex-1 flex-col bg-paper`}>
      {/* On a phone held sideways the film needs the whole height, so the bar goes away while it plays. */}
      <header className={`relative z-[1] flex h-14 shrink-0 items-center gap-1 bg-paper/95 px-2 pt-[env(safe-area-inset-top)] shadow-[0_1px_0_rgb(var(--ink)/0.06),0_2px_6px_rgb(var(--ink)/0.03)] md:h-[64px] md:gap-2 md:px-6 md:pt-0 ${playing ? "[@media(max-height:560px)]:hidden" : ""}`}>
        <button type="button" onClick={onMenu} aria-label="Channels" className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-soft md:hidden">
          <Icon name="menu" />
        </button>
        <Icon name="play" size={20} className="shrink-0 text-co" />
        <h1 className="min-w-0 truncate text-[16px] font-bold">
          {EPISODE.show} <span className="font-normal text-mute">· Season {EPISODE.season}, episode {EPISODE.number}</span>
        </h1>
      </header>
      <Player onPlaying={setPlaying} />
    </section>
  );
}
