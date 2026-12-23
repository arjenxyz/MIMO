"use client";

import { useState } from "react";
import { IntroFilm } from "@/app/ui/IntroFilm";
import { Icon } from "@/app/ui/Icon";

/** Plays the short MIMO film again. */
export function WatchIntro() {
  const [on, setOn] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOn(true)} className="press card mt-4 flex w-full items-center gap-3 p-4 text-left hover:border-ink/40">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-hl text-ink">
          <Icon name="play" size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15.5px] font-semibold">Watch the MIMO story</span>
          <span className="block text-[14px] text-mute">30 seconds: the idea behind Claude, and how MIMO was built with it.</span>
        </span>
      </button>
      {on && <IntroFilm onDone={() => setOn(false)} />}
    </>
  );
}
