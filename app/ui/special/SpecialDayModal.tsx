"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useLearner } from "@/lib/store/LearnerProvider";
import { dateLabel } from "@/lib/specialDays";
import { anyModalOpen, Modal } from "../Modal";
import { Flag, FLAG_RED } from "./Emblem";
import { DayScene } from "./Scenes";
import { Icon } from "../Icon";
import { playDaySound } from "@/lib/daySound";
import { useSpecialDay } from "./useSpecialDay";

const SEEN_KEY = "mimo.specialDaySeen";
const SOUND_KEY = "mimo.daySound";
const QUIET = [/^\/live/, /^\/login/, /^\/auth/];
const CONFETTI = Array.from({ length: 18 }, (_, i) => i);

/** Light confetti in the flag's colours, falling once. */
function Confetti() {
  return (
    <div className="day-confetti pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {CONFETTI.map((i) => (
        <span
          key={i}
          style={{
            left: `${(i * 53) % 100}%`,
            animationDelay: `${(i % 6) * 140}ms`,
            animationDuration: `${1700 + ((i * 37) % 900)}ms`,
            background: i % 3 === 0 ? FLAG_RED : "#fff",
            transform: `rotate(${(i * 47) % 180}deg)`,
          }}
        />
      ))}
    </div>
  );
}

/**
 * On a national day, a window that marks it: once a day on this device, never over lessons or games.
 * Days of remembrance get a calm window with no effects. On 10 Kasım at 09.05 the page stops for a minute.
 */
export function SpecialDayModal() {
  const now = useSpecialDay();
  const path = usePathname() || "/";
  const { ready, settings } = useLearner();
  const [open, setOpen] = useState(false);
  const [moment, setMoment] = useState(false);
  const shownFor = useRef<string | null>(null);
  const quiet = QUIET.some((re) => re.test(path)) || !ready || !settings.onboarded;
  const key = now ? `${now.day.id}-${now.year}` : null;

  useEffect(() => {
    if (!now || !key || quiet || open) return;
    if (shownFor.current === key && !now.preview) return;
    let seen = false;
    try {
      seen = !now.preview && localStorage.getItem(SEEN_KEY) === key;
    } catch {}
    if (seen) return;
    let t = 0;
    const tryOpen = () => {
      if (anyModalOpen()) {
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

  // Sound: off until the learner turns it on; then it plays from their tap, never by itself.
  const [sound, setSound] = useState(false);
  const stopSound = useRef<(() => void) | null>(null);
  const played = useRef(false);
  useEffect(() => {
    try {
      setSound(localStorage.getItem(SOUND_KEY) === "on");
    } catch {}
    return () => stopSound.current?.();
  }, []);
  useEffect(() => {
    if (open) played.current = false;
  }, [open]);
  const play = () => {
    if (!now) return;
    stopSound.current?.();
    stopSound.current = playDaySound(now.day.id);
    played.current = true;
  };
  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    try {
      localStorage.setItem(SOUND_KEY, next ? "on" : "off");
    } catch {}
    if (next) play();
    else stopSound.current?.();
  };
  // With sound left on, the first tap in the window plays it (browsers allow sound only after a tap).
  const wake = (e: React.PointerEvent) => {
    if (!sound || played.current) return;
    if ((e.target as HTMLElement).closest("[aria-pressed]")) return;
    play();
  };

  // 09.05 on 10 Kasım: once per minute it is on.
  const momentDone = useRef(false);
  useEffect(() => {
    if (now?.moment && !momentDone.current && !QUIET.some((re) => re.test(path))) {
      momentDone.current = true;
      setOpen(false);
      setMoment(true);
    }
    if (!now?.moment && !now?.preview) setMoment(false);
  }, [now?.moment, now?.preview, path]);

  if (moment)
    return (
      <div role="dialog" aria-modal="true" aria-labelledby="day-moment" className="day-moment fixed inset-0 z-[80] grid place-items-center bg-paper/95 px-6 text-center backdrop-blur-sm">
        <div className="max-w-[420px]">
          <Flag height={40} className="mx-auto" />
          <p className="mt-6 font-serif text-[44px] leading-none text-ink">09.05</p>
          <p id="day-moment" className="mt-4 text-[17px] leading-relaxed text-ink/80">
            Gazi Mustafa Kemal Atatürk&apos;ü saygı, sevgi ve özlemle anıyoruz.
          </p>
          <button type="button" onClick={() => setMoment(false)} className="tap mt-8 min-h-[44px] px-4 text-[15px] text-mute hover:text-ink">
            Kapat
          </button>
        </div>
      </div>
    );

  if (!open || !now) return null;
  const { day, years } = now;
  const celebrate = day.kind === "celebrate";
  const close = () => {
    stopSound.current?.();
    setOpen(false);
  };

  return (
    <Modal onClose={close} labelledBy="day-title" describedBy="day-text" width={440} className="!p-0">
      <div onPointerDownCapture={wake}>
        <div className={`relative overflow-hidden ${celebrate ? "" : "border-b border-line"}`}>
          <DayScene id={day.id} year={now.year} years={years} label={day.name} />
          {celebrate && <Confetti />}
          <button
            type="button"
            onClick={toggleSound}
            aria-pressed={sound}
            aria-label={sound ? "Sesi kapat" : "Sesi aç"}
            className="tap absolute right-2.5 top-2.5 grid h-10 w-10 place-items-center rounded-full border border-ink/20 bg-paper/90 text-ink backdrop-blur hover:bg-paper"
          >
            <Icon name={sound ? "sound" : "soundOff"} size={19} />
          </button>
        </div>

        <div className="px-6 pb-6 pt-5 text-center">
          <p className="text-[14px] text-mute">
            {dateLabel(day)}
            {years !== null && (
              <>
                {" "}
                · {years}. {day.yearLabel ?? "yıl"}
              </>
            )}
          </p>
          <h2 id="day-title" className="mt-1.5 font-serif text-[27px] font-bold leading-tight text-ink">
            {day.title}
          </h2>
          {day.title !== day.name && <p className="mt-1 text-[14px] font-medium text-ink/70">{day.name}</p>}
          <p id="day-text" className="mt-3 text-[16px] leading-relaxed text-ink/85">
            {day.text}
          </p>
          <button type="button" onClick={close} className={`press btn mt-6 w-full ${celebrate ? "btn-primary" : "btn-ghost"}`}>
            {day.button}
          </button>
        </div>
      </div>
    </Modal>
  );
}
