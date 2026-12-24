"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EPISODE, LENGTH, cuesBetween, lineAt, shotAt } from "@/lib/series/episode1";
import { SeriesSound } from "@/lib/series/sound";
import { leaveLofi } from "@/lib/voice/lofi";
import { Icon } from "../ui/Icon";
import { Poster } from "./Poster";
import { Defs, keepStill } from "./stage/kit";
import { drawScene } from "./stage/scenes";

const SOUND_KEY = "mimo.series.sound";
const TURKISH_KEY = "mimo.series.turkish";
const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {}
};
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Each voice has its own colour under the picture. */
const COLOUR: Record<string, string> = { MIMO: "#9aabff", JUSTO: "#ffd23d", HOPO: "#86d275", DUKO: "#ffb27a", ODA: "#8fd6b0", VELA: "#c8d2ff", BRISK: "#e8c9a0" };
const BUTTON = "tap grid h-11 min-w-[44px] shrink-0 place-items-center rounded-xl px-2.5 text-white hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white";

export function Player() {
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [sound, setSound] = useState(true);
  const [turkish, setTurkish] = useState(false);
  const [canFill, setCanFill] = useState(false);
  const now = useRef(0);
  const root = useRef<HTMLDivElement>(null);
  const audio = useRef<SeriesSound | null>(null);
  const over = time >= LENGTH;

  useEffect(() => {
    const player = new SeriesSound();
    audio.current = player;
    const on = read(SOUND_KEY) !== "off";
    setSound(on);
    player.mute(!on);
    setTurkish(read(TURKISH_KEY) === "on");
    setCanFill(document.fullscreenEnabled === true);
    keepStill(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    return () => player.close();
  }, []);

  const jump = useCallback((to: number) => {
    now.current = Math.min(LENGTH, Math.max(0, to));
    setTime(now.current);
  }, []);
  const play = useCallback(() => {
    leaveLofi();
    audio.current?.start();
    if (now.current >= LENGTH) jump(0);
    setStarted(true);
    setPlaying(true);
  }, [jump]);
  const pause = useCallback(() => setPlaying(false), []);

  // The clock of the film. It draws 30 pictures a second and plays the sounds between two of them.
  useEffect(() => {
    if (!playing) {
      audio.current?.stop();
      return;
    }
    let frame = 0;
    let last = performance.now();
    const step = (at: number) => {
      frame = requestAnimationFrame(step);
      const gone = at - last;
      if (gone < 30) return;
      last = at;
      const from = now.current;
      // After a stop of the browser (a slow phone, a hidden tab) the film goes on where it was.
      const to = Math.min(LENGTH, from + Math.min(gone, 200) / 1000);
      now.current = to;
      const a = shotAt(to);
      for (const s of cuesBetween(from, to)) audio.current?.play(s);
      audio.current?.music(a.shot.mood, Math.max(-0.01, from - a.start), a.t);
      setTime(to);
      if (to >= LENGTH) setPlaying(false);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  useEffect(() => {
    const hide = () => document.hidden && setPlaying(false);
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, []);

  const fill = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void root.current?.requestFullscreen?.().catch(() => {});
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const on = e.target as HTMLElement;
      // Buttons, links and the time bar keep their own keys.
      if (on.closest?.("input") && e.key !== " ") return;
      if (e.key === " " && !on.closest?.("button, a")) {
        e.preventDefault();
        if (playing) pause();
        else play();
      } else if (e.key === "ArrowRight") jump(now.current + 5);
      else if (e.key === "ArrowLeft") jump(now.current - 5);
      else if (e.key === "f") fill();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [playing, play, pause, jump, fill]);

  const { shot, t } = shotAt(time);
  const line = started && !over ? lineAt(shot, t) : null;
  const picture = useMemo(() => drawScene(shot.id, t), [shot, t]);

  return (
    <div ref={root} className="flex min-h-[100dvh] flex-col bg-[#0a0916] text-white">
      <div className="flex items-center gap-2 px-2 pt-[env(safe-area-inset-top)] [@media(max-height:560px)]:hidden">
        <Link href="/series" className="tap inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-[16px] font-semibold hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
          <Icon name="back" size={20} /> Series
        </Link>
        <h1 className="min-w-0 truncate text-[15px] text-white/75">
          {EPISODE.show} · {EPISODE.number}. {EPISODE.title}
        </h1>
      </div>

      <div className="relative flex flex-1 flex-col justify-center">
        <div className="relative mx-auto aspect-video w-full max-w-[calc((100dvh-220px)*16/9)] overflow-hidden bg-[#04040c] [@media(max-height:560px)]:max-w-[calc((100dvh-52px)*16/9)]">
          {started ? (
            <svg viewBox="0 0 1600 900" className="absolute inset-0 h-full w-full" onClick={() => (playing ? pause() : play())} data-shot={shot.id} role="img" aria-label={`${EPISODE.show}, episode ${EPISODE.number}`}>
              <Defs />
              {picture}
            </svg>
          ) : (
            <Poster />
          )}
          {!playing && (
            <div className={`absolute inset-0 grid place-items-center ${over ? "bg-[#04040c]/60" : "pointer-events-none"}`}>
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3">
                <button type="button" onClick={play} className="tap inline-flex min-h-[56px] items-center gap-2.5 rounded-2xl bg-hl px-6 text-[19px] font-semibold text-ink focus-visible:outline focus-visible:outline-4 focus-visible:outline-white">
                  <Icon name={over ? "refresh" : "play"} size={24} /> {over ? "Watch again" : started ? "Go on" : "Play"}
                </button>
                {over && (
                  <Link href="/series" className="tap inline-flex min-h-[56px] items-center rounded-2xl bg-white/15 px-6 text-[19px] font-semibold hover:bg-white/25">
                    Close
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>

        {/* What they say. Under the picture; over it on a phone held sideways. */}
        <div className="mx-auto grid min-h-[104px] w-full max-w-[900px] content-center px-5 py-2 text-center [@media(max-height:560px)]:pointer-events-none [@media(max-height:560px)]:absolute [@media(max-height:560px)]:inset-x-0 [@media(max-height:560px)]:bottom-0 [@media(max-height:560px)]:min-h-0">
          {line && (
            <p className="text-balance [@media(max-height:560px)]:mx-auto [@media(max-height:560px)]:rounded-xl [@media(max-height:560px)]:bg-black/75 [@media(max-height:560px)]:px-3 [@media(max-height:560px)]:py-1">
              <span className={`text-[20px] font-semibold leading-snug sm:text-[24px] ${line.who ? "" : "italic"}`}>
                {line.who && <b style={{ color: COLOUR[line.who] }}>{line.who}: </b>}
                {line.en}
              </span>
              {turkish && (
                <span lang="tr" className="mt-0.5 block text-[16px] leading-snug text-white/75 sm:text-[18px]">
                  {line.tr}
                </span>
              )}
            </p>
          )}
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-[1100px] items-center gap-1 px-2 pb-[calc(6px+env(safe-area-inset-bottom))]">
        <button type="button" className={BUTTON} onClick={playing ? pause : play} aria-label={playing ? "Pause" : "Play"}>
          <Icon name={playing ? "pause" : "play"} size={24} />
        </button>
        <input
          type="range"
          min={0}
          max={LENGTH}
          step={0.1}
          value={time}
          onChange={(e) => {
            setStarted(true);
            jump(Number(e.target.value));
          }}
          aria-label="Time in the episode"
          aria-valuetext={`${clock(time)} of ${clock(LENGTH)}`}
          className="h-11 min-w-0 flex-1 cursor-pointer accent-[#e9ff5e]"
        />
        <span className="hidden shrink-0 px-2 text-[14px] tabular-nums text-white/75 sm:block">
          {clock(time)} / {clock(LENGTH)}
        </span>
        <button
          type="button"
          className={`${BUTTON} text-[15px] font-semibold ${turkish ? "bg-white/20" : ""}`}
          aria-pressed={turkish}
          aria-label="Turkish under the English"
          onClick={() => {
            write(TURKISH_KEY, turkish ? "off" : "on");
            setTurkish(!turkish);
          }}
        >
          TR
        </button>
        <button
          type="button"
          className={BUTTON}
          aria-pressed={sound}
          aria-label="Sound"
          onClick={() => {
            write(SOUND_KEY, sound ? "off" : "on");
            audio.current?.mute(sound);
            setSound(!sound);
          }}
        >
          <Icon name={sound ? "sound" : "soundOff"} size={22} />
        </button>
        {canFill && (
          <button type="button" className={BUTTON} onClick={fill} aria-label="Full screen">
            <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}
