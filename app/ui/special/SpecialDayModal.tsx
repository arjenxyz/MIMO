"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useLearner } from "@/lib/store/LearnerProvider";
import { dateLabel } from "@/lib/specialDays";
import { anyModalOpen, Modal } from "../Modal";
import { Emblem, Flag, FLAG_RED } from "./Emblem";
import { useSpecialDay } from "./useSpecialDay";

const SEEN_KEY = "mimo.specialDaySeen";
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
  const close = () => setOpen(false);

  return (
    <Modal onClose={close} labelledBy="day-title" describedBy="day-text" width={420} className="!p-0">
      <div
        className={`relative grid h-[150px] place-items-center overflow-hidden ${celebrate ? "" : "border-b border-line bg-soft"}`}
        style={celebrate ? { background: day.emblem === "flag" ? FLAG_RED : undefined } : undefined}
      >
        {celebrate && day.emblem !== "flag" && <div className="absolute inset-0 bg-co" aria-hidden="true" />}
        {celebrate && <Confetti />}
        <div className={`relative ${celebrate ? "day-rise" : ""}`}>
          {day.emblem === "flag" ? (
            celebrate ? (
              <svg viewBox="0 0 1200 800" width={120} height={80} className="flag-wave" role="img" aria-label="Türk bayrağı">
                <circle cx="425" cy="400" r="200" fill="#fff" />
                <circle cx="475" cy="400" r="160" fill={FLAG_RED} />
                <path fill="#fff" d="M583.334 400l180.901 58.779-111.804-153.885v190.212l111.804-153.885z" />
              </svg>
            ) : (
              <Flag height={52} />
            )
          ) : (
            <span className="grid h-[76px] w-[76px] place-items-center rounded-full bg-paper">
              <Emblem kind={day.emblem} size={44} wave />
            </span>
          )}
        </div>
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
    </Modal>
  );
}
