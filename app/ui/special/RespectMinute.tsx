"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLearner } from "@/lib/store/LearnerProvider";
import { istanbulDate, isNineOFive } from "@/lib/specialDays";
import { playSiren } from "@/lib/daySound";
import { DayScene } from "./Scenes";

/** Anything on the page can start the minute this way (the developer's preview and broadcast do). */
export const RESPECT_EVENT = "mimo:respect-minute";
export const RESPECT_SECONDS = 60;
/** The developer's "Close for everyone" ends it early. */
export const RESPECT_END_EVENT = "mimo:respect-minute-end";

/**
 * 10 Kasım, 09.05: the whole page stops for the minute, on every screen, lessons and games too.
 * It can't be closed, and it ends by itself. A siren made in the browser plays if the browser allows it.
 */
export function RespectMinute() {
  const { developer } = useLearner();
  const [until, setUntil] = useState<number | null>(null);
  const [left, setLeft] = useState(0);
  const [needsTap, setNeedsTap] = useState(false);
  const siren = useRef<ReturnType<typeof playSiren> | null>(null);
  const doneFor = useRef<string | null>(null);
  const root = useRef<HTMLDivElement>(null);

  const start = useCallback((seconds: number) => {
    setUntil(Date.now() + seconds * 1000);
    setLeft(seconds);
  }, []);

  // The real minute, by Türkiye's clock.
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const t = istanbulDate(now);
      if (t.month !== 11 || t.day !== 10) return;
      const key = `${t.year}`;
      if (isNineOFive(t) && doneFor.current !== key) {
        doneFor.current = key;
        start(RESPECT_SECONDS - now.getSeconds());
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [start]);

  // The developer's preview (?ozel-gun=10-kasim&an) and a minute sent to everyone.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (developer && q.get("ozel-gun") === "10-kasim" && q.has("an")) start(RESPECT_SECONDS);
    const on = (e: Event) => start((e as CustomEvent<number>).detail || RESPECT_SECONDS);
    const end = () => setUntil(null);
    window.addEventListener(RESPECT_EVENT, on);
    window.addEventListener(RESPECT_END_EVENT, end);
    return () => {
      window.removeEventListener(RESPECT_EVENT, on);
      window.removeEventListener(RESPECT_END_EVENT, end);
    };
  }, [developer, start]);

  const active = until !== null;

  // The countdown, and the end.
  useEffect(() => {
    if (!until) return;
    const id = window.setInterval(() => {
      const s = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setLeft(s);
      if (s <= 0) setUntil(null);
    }, 250);
    return () => window.clearInterval(id);
  }, [until]);

  // While it is on: no scrolling, no Escape, no Back, and nothing behind it can take the focus.
  useEffect(() => {
    if (!active) return;
    const s = playSiren(Math.max(2, (until! - Date.now()) / 1000));
    siren.current = s;
    setNeedsTap(!s.running);

    const body = document.body;
    const overflow = body.style.overflow;
    body.style.overflow = "hidden";
    const others = [...body.children].filter((el) => el !== root.current) as HTMLElement[];
    const wasInert = others.map((el) => el.inert);
    others.forEach((el) => (el.inert = true));
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    window.addEventListener("keydown", key, true);
    history.pushState(history.state, "");
    const back = () => history.pushState(history.state, "");
    window.addEventListener("popstate", back);
    root.current?.focus();

    return () => {
      s.stop();
      siren.current = null;
      body.style.overflow = overflow;
      others.forEach((el, i) => (el.inert = wasInert[i]));
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("popstate", back);
    };
    // The siren is set up once per minute.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  if (!active || typeof document === "undefined") return null;
  const share = Math.max(0, Math.min(1, left / RESPECT_SECONDS));

  return createPortal(
    <div
      ref={root}
      tabIndex={-1}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="respect-title"
      aria-describedby="respect-text"
      data-respect-minute=""
      data-pause-auto=""
      className="fixed inset-0 z-[300] grid place-items-center overflow-y-auto bg-paper px-6 py-10 text-center outline-none"
    >
      <div className="day-moment w-full max-w-[440px]">
        <div className="-rotate-1 overflow-hidden rounded-[20px] border-2 border-ink bg-paper">
          <DayScene id="10-kasim" year={new Date().getFullYear()} years={null} label="Anıtkabir and the flag at half-mast" />
        </div>
        <p className="mt-6 -rotate-1 font-hand text-[22px] leading-none text-co">10 November</p>
        <p id="respect-title" className="headword mt-1 text-[56px] leading-none">
          09:05
        </p>
        <p id="respect-text" className="mt-4 text-[18px] leading-relaxed text-ink">
          Türkiye stops for one minute. We remember Mustafa Kemal Atatürk.
        </p>
        <p lang="tr" className="mt-2 text-[15px] leading-snug text-mute">
          Gazi Mustafa Kemal Atatürk&apos;ü saygı, sevgi ve özlemle anıyoruz.
        </p>

        <div className="mx-auto mt-7 h-1 w-48 overflow-hidden rounded-full bg-soft" aria-hidden="true">
          <div className="h-full rounded-full bg-ink/60 transition-[width] duration-300 ease-linear" style={{ width: `${share * 100}%` }} />
        </div>
        <p className="mt-2 text-[13px] tabular-nums text-mute" aria-live="off">
          {left} s
        </p>

        {needsTap && (
          <button
            type="button"
            onClick={async () => {
              const ok = await siren.current?.resume();
              if (ok) setNeedsTap(false);
            }}
            className="tap btn btn-ghost mt-5 min-h-[44px] px-4 text-[15px]"
          >
            Tap to hear the siren
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}
