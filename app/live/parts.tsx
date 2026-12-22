"use client";

import Link from "next/link";
import { Icon } from "../ui/Icon";
import { setSoundOn, useSoundOn } from "@/lib/live/sound";

/** The top of a live game sub-page: a way back to the live game home and the page title. */
export function LiveSubTop({
  label,
  title,
  art,
  back = { href: "/live", label: "Live game" },
}: {
  label: string;
  title: string;
  art?: React.ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <header className="flex flex-col gap-3">
      <Link
        href={back.href}
        className="tap -ml-2 inline-flex min-h-[44px] items-center gap-1.5 self-start rounded-xl px-2 text-[15px] font-semibold text-mute hover:bg-soft hover:text-ink"
      >
        <Icon name="back" size={18} /> {back.label}
      </Link>
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="rise label" style={{ animationDelay: "0ms" }}>
            {label}
          </p>
          <h1 className="rise headword mt-1 text-[36px] leading-none" style={{ animationDelay: "60ms" }}>
            {title}
          </h1>
        </div>
        {art && (
          <span className="rise -mb-1 shrink-0" style={{ animationDelay: "120ms" }}>
            {art}
          </span>
        )}
      </div>
    </header>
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
