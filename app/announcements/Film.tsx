"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { FILM, FILM_POSTER, filmFile, filmTime, markFilmSeen, openFilm, setFilmPlayer } from "@/lib/dockFilm";
import { joinLofi, leaveLofi, useLofi } from "@/lib/voice/lofi";
import { Icon } from "../ui/Icon";

/** Safari on a computer had its own names for the whole screen until 2023. */
type OldBox = HTMLElement & { webkitRequestFullscreen?: () => void };
type OldDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
const wholeScreen = () => document.fullscreenElement ?? (document as OldDoc).webkitFullscreenElement ?? null;
async function fillScreen(el: HTMLElement) {
  if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: "hide" });
  else (el as OldBox).webkitRequestFullscreen?.();
  // Android turns the picture by itself. Where this isn't possible, .film-stage lies on its side (globals.css).
  await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.("landscape");
}
async function leaveScreen() {
  if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
  else if ((document as OldDoc).webkitFullscreenElement) (document as OldDoc).webkitExitFullscreen?.();
}
/** A phone gets the smaller file. */
const isSmall = () => window.matchMedia("(max-width: 900px), (max-height: 500px)").matches;
const IDLE = 2600;
const ROUND = "tap grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-hl";

/** The film in the channel list: one press and it plays on the whole screen. */
export function FilmRow({ onOpen }: { onOpen?: () => void }) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      title="A short film about The Dock"
      onClick={() => {
        onOpen?.();
        openFilm();
      }}
      className="tap flex min-h-[44px] w-full items-center gap-1.5 rounded-xl px-3 text-left text-[15px] text-mute hover:bg-ink/[0.04] hover:text-ink"
    >
      <Icon name="play" size={17} className="shrink-0" />
      <span className="min-w-0 flex-1 truncate">{FILM.name}</span>
      <span className="shrink-0 text-[12.5px] tabular-nums">
        <span className="sr-only">Film, </span>
        {filmTime(FILM.seconds)}
      </span>
    </button>
  );
}

/** The film over the whole screen. It starts by itself; Close, Esc and the phone's back button leave it at any moment. */
export function FilmPlayer() {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [mounted, setMounted] = useState(false);
  const [on, setOn] = useState(false);
  const [paused, setPaused] = useState(false);
  const [now, setNow] = useState(0);
  const [quiet, setQuiet] = useState(false);
  /** The browser wants a press before the film may start. */
  const [stuck, setStuck] = useState(false);
  const [waits, setWaits] = useState(false);
  const [broken, setBroken] = useState(false);
  const [idle, setIdle] = useState(false);
  const shown = useRef(false);
  const filled = useRef(false);
  const before = useRef<HTMLElement | null>(null);
  const lofi = useRef(false);
  lofi.current = useLofi().on;
  const music = useRef(false);

  useEffect(() => setMounted(true), []);

  const play = useCallback(() => {
    setStuck(false);
    video.current?.play().catch((e: unknown) => {
      if (shown.current && e instanceof DOMException && e.name === "NotAllowedError") setStuck(true);
    });
  }, []);

  /** Call it in a press: the film with sound, over the whole screen. */
  const start = useCallback(() => {
    const el = box.current;
    if (!el) return;
    play();
    fillScreen(el).then(
      () => void (!shown.current && leaveScreen()),
      () => {}, // It fills the window then.
    );
  }, [play]);

  const close = useCallback(() => {
    const v = video.current;
    if (!shown.current || !v) return;
    shown.current = filled.current = false;
    v.pause();
    // The rest of the file isn't loaded any more.
    v.removeAttribute("src");
    v.load();
    setOn(false);
    if (history.state?.mimoFilm) history.back();
    if (music.current) joinLofi();
    // Nothing outside the film can be focused while it has the whole screen.
    void leaveScreen().then(() => !shown.current && before.current?.focus?.({ preventScroll: true }));
  }, []);

  const open = useCallback(() => {
    const v = video.current;
    const el = box.current;
    if (!v || !el || shown.current) return;
    shown.current = true;
    before.current = document.activeElement as HTMLElement | null;
    markFilmSeen();
    // One music at a time.
    music.current = lofi.current;
    if (music.current) leaveLofi();
    // The player must be on the page now: a phone allows the sound and the whole screen only inside the press.
    flushSync(() => {
      setOn(true);
      setNow(0);
      setPaused(false);
      setBroken(false);
      setWaits(true);
      setIdle(false);
    });
    if (!v.getAttribute("src")) v.src = filmFile(isSmall());
    v.currentTime = 0;
    v.muted = false;
    setQuiet(false);
    start();
    history.pushState({ mimoFilm: true }, "");
    el.focus({ preventScroll: true });
  }, [start]);

  useEffect(() => {
    if (!mounted) return;
    const ready = () => {
      const v = video.current;
      if (!v || shown.current) return;
      if (!v.getAttribute("src")) v.src = filmFile(isSmall());
      // Started and stopped in one press: after that the phone lets it play with sound.
      v.play().catch(() => {});
      v.pause();
    };
    setFilmPlayer({ open, ready });
    // A link to the film: /announcements?c=our-story
    let t = 0;
    if (new URLSearchParams(window.location.search).get("c") === FILM.id) {
      window.history.replaceState(window.history.state, "", window.location.pathname);
      t = window.setTimeout(open);
    }
    return () => {
      window.clearTimeout(t);
      setFilmPlayer(null);
    };
  }, [mounted, open]);

  // Leaving the whole screen (Esc, a swipe) or going back closes the film too.
  useEffect(() => {
    if (!on) return;
    const screenChanged = () => {
      if (wholeScreen() === box.current) filled.current = true;
      else if (filled.current) close();
    };
    const back = () => !history.state?.mimoFilm && close();
    document.addEventListener("fullscreenchange", screenChanged);
    document.addEventListener("webkitfullscreenchange", screenChanged);
    window.addEventListener("popstate", back);
    const scroll = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("fullscreenchange", screenChanged);
      document.removeEventListener("webkitfullscreenchange", screenChanged);
      window.removeEventListener("popstate", back);
      document.body.style.overflow = scroll;
    };
  }, [on, close]);

  // The buttons go away while the film plays and nobody moves. Close stays.
  const rest = useRef(0);
  const wake = useCallback(() => {
    setIdle(false);
    window.clearTimeout(rest.current);
    rest.current = window.setTimeout(() => setIdle(true), IDLE);
  }, []);
  useEffect(() => {
    if (!on) return;
    wake();
    return () => window.clearTimeout(rest.current);
  }, [on, wake]);
  const calm = idle && !paused && !stuck && !broken;

  const toggle = useCallback(() => {
    const v = video.current;
    if (!v) return;
    if (v.paused) play();
    else v.pause();
  }, [play]);
  const seek = useCallback((s: number) => {
    const v = video.current;
    if (!v) return;
    v.currentTime = Math.min(Math.max(0, s), (v.duration || FILM.seconds) - 0.1);
    setNow(v.currentTime);
  }, []);
  const mute = useCallback(() => {
    const v = video.current;
    if (v) v.muted = !v.muted;
  }, []);

  // The keys belong to the film while it is open.
  useEffect(() => {
    if (!on) return;
    const key = (e: KeyboardEvent) => {
      e.stopImmediatePropagation();
      wake();
      const at = e.target as HTMLElement;
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      } else if (e.key === "Tab") {
        const all = [...(box.current?.querySelectorAll<HTMLElement>("button, input") ?? [])];
        const i = all.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();
        all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
      } else if (e.ctrlKey || e.metaKey || e.altKey) return;
      else if (e.key === " " && at.tagName !== "BUTTON") {
        e.preventDefault();
        toggle();
      } else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && at.tagName !== "INPUT") seek((video.current?.currentTime ?? 0) + (e.key === "ArrowLeft" ? -5 : 5));
      else if (e.key.toLowerCase() === "m") mute();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [on, close, toggle, seek, mute, wake]);

  // On a phone the first tap only shows the buttons.
  const tap = useRef({ calm: false, touch: false });

  if (!mounted) return null;
  return createPortal(
    <div
      ref={box}
      hidden={!on}
      tabIndex={-1}
      lang="en"
      role="dialog"
      aria-modal="true"
      aria-label="Our story, a short film about The Dock"
      onPointerDownCapture={(e) => {
        tap.current = { calm, touch: e.pointerType === "touch" };
        wake();
      }}
      onPointerMove={wake}
      className={`fixed inset-0 z-[95] overflow-hidden outline-none bg-[#080f3a] text-white ${calm ? "cursor-none" : ""}`}
    >
      <div className="film-stage">
        <video
          ref={video}
          playsInline
          preload="none"
          poster={stuck ? FILM_POSTER : undefined}
          aria-label="Music and pictures, nobody speaks. The words on the screen are in English and Turkish."
          onClick={() => !(tap.current.touch && tap.current.calm) && toggle()}
          onPlay={() => setPaused(false)}
          onPause={() => shown.current && setPaused(true)}
          onPlaying={() => setWaits(false)}
          onWaiting={() => setWaits(true)}
          onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)}
          onVolumeChange={(e) => setQuiet(e.currentTarget.muted)}
          onEnded={close}
          onError={() => shown.current && setBroken(true)}
          className="absolute inset-0 h-full w-full object-contain"
        />
        {broken ? (
          <p role="alert" className="absolute inset-x-6 top-1/2 -translate-y-1/2 text-center text-[17px] font-semibold">
            The film can’t play right now. Check your connection and try again.
          </p>
        ) : stuck ? (
          <button
            type="button"
            onClick={() => {
              start();
              box.current?.focus({ preventScroll: true });
            }}
            className="press absolute left-1/2 top-1/2 inline-flex min-h-[56px] -translate-x-1/2 -translate-y-1/2 items-center gap-2.5 whitespace-nowrap rounded-full bg-hl px-7 text-[18px] font-bold text-[#15171e]"
          >
            <Icon name="play" size={22} />
            Start the film
          </button>
        ) : (
          waits &&
          !paused && (
            <p role="status" className="film-load absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#080f3a]/75 px-5 py-2.5 text-[15px] font-semibold">
              Loading…
            </p>
          )
        )}
        <button
          type="button"
          onClick={close}
          className={`film-close tap absolute inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#080f3a]/75 pl-3 pr-4 text-[15px] font-semibold transition-opacity hover:bg-[#080f3a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-hl ${calm ? "opacity-60" : ""}`}
        >
          <Icon name="close" size={18} />
          Close
        </button>
        <div className={`film-bar absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-[#080f3a]/85 to-transparent transition-opacity ${calm ? "pointer-events-none opacity-0" : ""}`}>
          <button type="button" onClick={toggle} aria-label={paused || stuck ? "Play" : "Pause"} className={ROUND}>
            <Icon name={paused || stuck ? "play" : "pause"} />
          </button>
          <input
            type="range"
            min={0}
            max={FILM.seconds}
            step={0.5}
            value={now}
            onChange={(e) => seek(Number(e.target.value))}
            aria-label="Place in the film"
            aria-valuetext={`${filmTime(now)} of ${filmTime(FILM.seconds)}`}
            className="h-11 min-w-0 flex-1 cursor-pointer accent-hl"
          />
          <span className="shrink-0 text-[14px] font-medium tabular-nums">
            {filmTime(now)} / {filmTime(FILM.seconds)}
          </span>
          <button type="button" onClick={mute} aria-pressed={quiet} aria-label="Sound off" title={quiet ? "Sound on" : "Sound off"} className={ROUND}>
            <Icon name={quiet ? "soundOff" : "sound"} />
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
