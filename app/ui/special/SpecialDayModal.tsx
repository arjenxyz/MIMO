"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useLearner } from "@/lib/store/LearnerProvider";
import { dateLabel, dayText, type SpecialDay } from "@/lib/specialDays";
import { playDaySound } from "@/lib/daySound";
import { anyModalOpen, Modal } from "../Modal";
import { Icon } from "../Icon";
import { Squiggle } from "../Scribble";
import { DayScene } from "./Scenes";
import { useSpecialDay } from "./useSpecialDay";

const SEEN_KEY = "mimo.specialDaySeen";
const SOUND_KEY = "mimo.daySound";
const QUIET = [/^\/live/, /^\/login/, /^\/auth/];

/** The title with MIMO's squiggle under the day's key words. */
function Title({ day }: { day: SpecialDay }) {
  const i = day.title.indexOf(day.mark);
  if (i < 0) return <>{day.title}</>;
  return (
    <>
      {day.title.slice(0, i)}
      <Squiggle delay={500}>{day.mark}</Squiggle>
      {day.title.slice(i + day.mark.length)}
    </>
  );
}

/** The day's window, in the same shape as MIMO's other windows. */
export function DayWindow({ day, year, years, onClose }: { day: SpecialDay; year: number; years: number | null; onClose: () => void }) {
  const celebrate = day.kind === "celebrate";
  const [sound, setSound] = useState(false);
  const stop = useRef<(() => void) | null>(null);
  const played = useRef(false);

  useEffect(() => {
    try {
      setSound(localStorage.getItem(SOUND_KEY) === "on");
    } catch {}
    return () => stop.current?.();
  }, []);

  const play = () => {
    stop.current?.();
    stop.current = playDaySound(day.id);
    played.current = true;
  };
  const toggle = () => {
    const next = !sound;
    setSound(next);
    try {
      localStorage.setItem(SOUND_KEY, next ? "on" : "off");
    } catch {}
    if (next) play();
    else stop.current?.();
  };
  // With sound left on, the first tap in the window plays it: browsers allow sound only after a tap.
  const wake = (e: React.PointerEvent) => {
    if (!sound || played.current) return;
    if ((e.target as HTMLElement).closest("[data-sound]")) return;
    play();
  };
  const close = () => {
    stop.current?.();
    onClose();
  };

  return (
    <Modal onClose={close} labelledBy="day-title" describedBy="day-text" width={460}>
      <div onPointerDownCapture={wake}>
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="-rotate-1 font-hand text-[21px] leading-none text-co">{day.kicker}</p>
            <h2 id="day-title" className="headword mt-1.5 text-[30px] leading-[1.1]">
              <Title day={day} />
            </h2>
          </div>
          <button
            type="button"
            data-sound=""
            onClick={toggle}
            aria-pressed={sound}
            aria-label={sound ? "Sound off" : "Sound on"}
            title={sound ? "Sound off" : "Sound on"}
            className={`tap -mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-xl hover:bg-soft ${sound ? "text-co" : "text-mute hover:text-ink"}`}
          >
            <Icon name={sound ? "sound" : "soundOff"} size={19} />
          </button>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="tap -mr-2 -mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-xl text-mute hover:bg-soft hover:text-ink"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="mt-4 -rotate-1 overflow-hidden rounded-[20px] border-2 border-ink bg-paper">
          <DayScene id={day.id} year={year} years={years} label={day.name} />
        </div>

        <p className="mt-4 text-[14px] text-mute">
          {dateLabel(day)}
          {years !== null && (
            <>
              {" "}
              · {years} {years === 1 ? "year" : "years"}
            </>
          )}
        </p>
        <p id="day-text" className="mt-1.5 text-[17px] leading-relaxed text-ink">
          {dayText(day, years)}
        </p>
        <p lang="tr" className="mt-2 text-[14px] leading-snug text-mute">
          {day.tr}
        </p>

        <button type="button" onClick={close} className={`press btn mt-5 w-full ${celebrate ? "btn-primary" : "btn-ghost"}`}>
          {day.button}
        </button>
      </div>
    </Modal>
  );
}

/**
 * On a national day, its window opens once a day on this device; never over lessons or games.
 * A window the developer sends to everyone opens too (see DayBroadcast).
 */
export function SpecialDayModal() {
  const now = useSpecialDay();
  const path = usePathname() || "/";
  const { ready, settings } = useLearner();
  const [open, setOpen] = useState(false);
  const shownFor = useRef<string | null>(null);
  const quiet = QUIET.some((re) => re.test(path)) || !ready || !settings.onboarded;
  const key = now ? `${now.day.id}-${now.year}` : null;

  useEffect(() => {
    if (!now || !key || quiet || open || now.moment) return;
    if (shownFor.current === key && !now.preview) return;
    let seen = false;
    try {
      seen = !now.preview && localStorage.getItem(SEEN_KEY) === key;
    } catch {}
    if (seen) return;
    let t = 0;
    const tryOpen = () => {
      if (anyModalOpen() || document.querySelector("[data-respect-minute]")) {
        t = window.setTimeout(tryOpen, 3000);
        return;
      }
      shownFor.current = key;
      if (!now.preview) {
        try {
          localStorage.setItem(SEEN_KEY, key);
        } catch {}
      }
      setOpen(true);
    };
    t = window.setTimeout(tryOpen, 1200);
    return () => window.clearTimeout(t);
    // Re-run only when the day itself changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, quiet, now?.preview]);

  if (!open || !now) return null;
  return <DayWindow day={now.day} year={now.year} years={now.years} onClose={() => setOpen(false)} />;
}
