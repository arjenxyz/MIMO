"use client";

import { Icon } from "../ui/Icon";
import { setSoundOn, useSoundOn } from "@/lib/live/sound";
import { PondPage } from "@/app/ui/pond/PondPage";
import { SCREEN } from "@/lib/pondSpots";

/** A Live game sub-page: the title on the pond, with a way back to the Live game home. */
export function LiveSubPage({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <PondPage title={title} note={note} back={{ href: "/live", label: "Live game" }} spot={SCREEN} max={860}>
      <div lang="en" className="flex flex-col gap-10">
        {children}
      </div>
    </PondPage>
  );
}

/** Switches the game's music and sounds on or off on this device. */
export function SoundToggle({ className = "" }: { className?: string }) {
  const on = useSoundOn();
  return (
    <button
      type="button"
      onClick={() => setSoundOn(!on)}
      aria-pressed={!on}
      aria-label={on ? "Turn sound off" : "Turn sound on"}
      title={on ? "Sound on" : "Sound off"}
      className={`tap grid h-10 w-10 shrink-0 place-items-center rounded-xl hover:bg-soft ${on ? "text-ink" : "text-mute"} ${className}`}
    >
      <Icon name={on ? "sound" : "soundOff"} size={22} />
    </button>
  );
}
