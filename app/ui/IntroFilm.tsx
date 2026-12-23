"use client";

/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useRef, useState } from "react";
import { Marker } from "./Scribble";

/**
 * A short film the first time someone opens MIMO: the idea behind Claude, how Claude grew,
 * how MIMO was built with it, and what MIMO is. About 30 seconds, and it can be skipped.
 * The dates come from Anthropic's own news pages (anthropic.com/news). No logos, only words and drawings.
 */

export const INTRO_KEY = "mimo.intro.v1";

/** Has this device seen the film? */
export function introSeen() {
  try {
    return localStorage.getItem(INTRO_KEY) === "1";
  } catch {
    return true;
  }
}

function markSeen() {
  try {
    localStorage.setItem(INTRO_KEY, "1");
  } catch {
    // Shown again next time.
  }
}

/** Claude's public releases, from anthropic.com/news. */
const MILESTONES = [
  { when: "2023", what: "Claude is launched" },
  { when: "Mar 2024", what: "Claude 3" },
  { when: "Jun 2024", what: "Claude 3.5 Sonnet" },
  { when: "May 2025", what: "Claude 4" },
  { when: "Jul 2026", what: "Claude Opus 5" },
  { when: "Dec 2026", what: "Claude Opus 5.6" },
];

const SCENES = [
  { key: "idea", label: "The idea", ms: 5500 },
  { key: "growth", label: "Growing up", ms: 6500 },
  { key: "meet", label: "Meeting MIMO", ms: 5500 },
  { key: "mimo", label: "This is MIMO", ms: 6000 },
  { key: "end", label: "Your turn", ms: 5000 },
] as const;

export function IntroFilm({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  // Time left in the scene on screen, kept when the film is paused.
  const left = useRef<{ i: number; ms: number }>({ i: 0, ms: SCENES[0].ms });
  const startedAt = useRef(0);
  const closeBtn = useRef<HTMLButtonElement>(null);

  const finish = useCallback(() => {
    markSeen();
    onDone();
  }, [onDone]);

  const go = useCallback(
    (n: number) => {
      if (n >= SCENES.length) return finish();
      setI(Math.max(0, n));
    },
    [finish],
  );

  // Each scene moves on by itself; holding the screen pauses it.
  useEffect(() => {
    if (paused) return;
    const ms = left.current.i === i ? left.current.ms : SCENES[i].ms;
    startedAt.current = Date.now();
    const t = setTimeout(() => go(i + 1), ms);
    return () => {
      clearTimeout(t);
      left.current = { i, ms: Math.max(400, ms - (Date.now() - startedAt.current)) };
    };
  }, [i, paused, go]);

  useEffect(() => {
    closeBtn.current?.focus();
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      else if (e.key === "ArrowRight" || e.key === " ") go(i + 1);
      else if (e.key === "ArrowLeft") go(i - 1);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [i, go, finish]);

  const scene = SCENES[i];

  return (
    <div
      lang="en"
      role="dialog"
      aria-modal="true"
      aria-label="The story of MIMO"
      className="fixed inset-0 z-[130] flex select-none flex-col overflow-hidden bg-paper text-ink"
    >
      {/* Soft shapes behind every scene */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="drift absolute -left-24 -top-24 h-72 w-72 rounded-full bg-hl/50 blur-2xl" />
        <div className="drift-slow absolute -bottom-28 -right-20 h-80 w-80 rounded-full bg-co/10 blur-2xl" />
        <div className="absolute inset-0 [background-image:radial-gradient(rgb(var(--line))_1.2px,transparent_1.2px)] [background-size:22px_22px] opacity-60" />
      </div>

      {/* Progress, like stories */}
      <div className="relative z-10 flex gap-1.5 px-4 pt-[max(14px,env(safe-area-inset-top))]">
        {SCENES.map((s, k) => (
          <div key={s.key} className={`film-bar h-1 flex-1 overflow-hidden rounded-full bg-ink/10 ${k === i ? "now" : ""} ${paused ? "paused" : ""}`}>
            <span
              key={k === i ? `${s.key}-${i}` : s.key}
              className="block h-full rounded-full bg-ink"
              style={{ ["--len" as string]: `${s.ms}ms`, ["--done" as string]: k < i ? 1 : 0 }}
            />
          </div>
        ))}
      </div>
      <div className="relative z-10 flex items-center justify-between px-4 pt-3">
        <p className="label">
          {i + 1} / {SCENES.length} · {scene.label}
        </p>
        <button ref={closeBtn} type="button" onClick={finish} className="press rounded-full border border-ink/70 bg-paper px-4 py-1.5 text-[14px] font-semibold">
          Skip
        </button>
      </div>

      {/* The scene. Tap the right side for the next scene, the left side to go back; hold to pause. */}
      <div
        className="relative z-0 flex min-h-0 flex-1 items-center justify-center px-6"
        onPointerDown={() => setPaused(true)}
        onPointerUp={(e) => {
          setPaused(false);
          const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
          if (e.clientX - r.left < r.width * 0.3) go(i - 1);
          else go(i + 1);
        }}
        onPointerCancel={() => setPaused(false)}
        onPointerLeave={() => setPaused(false)}
      >
        <div key={scene.key} className="w-full max-w-[460px]" aria-live="polite">
          {scene.key === "idea" && <Idea />}
          {scene.key === "growth" && <Growth />}
          {scene.key === "meet" && <Meet />}
          {scene.key === "mimo" && <Mimo />}
          {scene.key === "end" && <End onStart={finish} />}
        </div>
      </div>

      <div className="relative z-10 flex items-center justify-between gap-3 px-4 pb-[max(16px,env(safe-area-inset-bottom))]">
        <p className="text-[11px] leading-snug text-mute">
          Claude is made by Anthropic. MIMO is an independent app built with Claude.
        </p>
        {i < SCENES.length - 1 && (
          <button type="button" onClick={() => go(i + 1)} className="press shrink-0 rounded-full bg-ink px-4 py-2 text-[14px] font-semibold text-paper">
            Next
          </button>
        )}
      </div>
    </div>
  );
}

function Chapter({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <p className="film-in tb-hand text-[20px] text-co" style={{ animationDelay: "0ms" }}>
      chapter {n} · {children}
    </p>
  );
}

/** 1. A small light, a question, an idea. */
function Idea() {
  return (
    <div className="text-center">
      <svg viewBox="0 0 160 160" className="mx-auto h-[150px] w-[150px] text-ink" aria-hidden="true">
        <circle cx="80" cy="70" r="56" className="film-glow fill-hl" />
        <path
          className="film-draw"
          d="M58 92c-10-8-16-19-16-32a38 38 0 1 1 76 0c0 13-6 24-16 32-4 3-6 8-6 13v5H64v-5c0-5-2-10-6-13Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path className="film-draw" style={{ animationDelay: "600ms" }} d="M66 122h28M70 132h20" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        <path className="film-draw" style={{ animationDelay: "900ms" }} d="M70 78l10 10 10-10" fill="none" stroke="rgb(var(--co))" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <Chapter n={1}>the idea</Chapter>
      <h2 className="film-in headword mt-2 text-[32px] leading-[1.12] sm:text-[38px]" style={{ animationDelay: "250ms" }}>
        What if an AI could be <Marker delay={1200}>helpful</Marker>, honest and safe?
      </h2>
      <p className="film-in mx-auto mt-4 max-w-[340px] text-[17px] leading-relaxed text-mute" style={{ animationDelay: "900ms" }}>
        A team of researchers wanted AI that works for the good of people, for a long time. That idea became Claude.
      </p>
    </div>
  );
}

/** 2. A line through the years. */
function Growth() {
  return (
    <div>
      <div className="text-center">
        <Chapter n={2}>growing up</Chapter>
        <h2 className="film-in headword mt-2 text-[30px] leading-[1.12] sm:text-[36px]" style={{ animationDelay: "200ms" }}>
          Every year it learned to <Marker delay={900}>read, write and think</Marker> better.
        </h2>
      </div>
      <ol className="relative mx-auto mt-6 max-w-[320px] pl-8">
        <span aria-hidden="true" className="film-grow absolute bottom-2 left-[11px] top-2 w-[3px] rounded-full bg-ink/80" style={{ animationDelay: "500ms" }} />
        {MILESTONES.map((m, k) => (
          <li key={m.what} className="film-in relative py-1.5" style={{ animationDelay: `${700 + k * 520}ms` }}>
            <span
              aria-hidden="true"
              className={`film-pop absolute -left-[27px] top-[13px] h-3.5 w-3.5 rounded-full border-2 border-ink ${k === MILESTONES.length - 1 ? "bg-co" : "bg-hl"}`}
              style={{ animationDelay: `${700 + k * 520}ms` }}
            />
            <span className="block text-[13px] font-semibold uppercase tracking-wide text-mute">{m.when}</span>
            <span className={`block text-[18px] ${k === MILESTONES.length - 1 ? "font-semibold" : ""}`}>{m.what}</span>
          </li>
        ))}
      </ol>
      <p className="film-in mt-3 text-center text-[11px] text-mute" style={{ animationDelay: "3800ms" }}>
        Dates from anthropic.com/news
      </p>
    </div>
  );
}

/** 3. A chat bubble and MIMO's mark come together. */
function Meet() {
  return (
    <div className="text-center">
      <div className="relative mx-auto flex h-[150px] max-w-[300px] items-center justify-center gap-6">
        <div className="film-fly-l grid h-[92px] w-[110px] place-items-center rounded-[26px] rounded-bl-[6px] border-2 border-ink bg-paper shadow-[4px_5px_0_rgb(var(--ink))]" style={{ rotate: "-6deg" }}>
          <span className="writing flex gap-1.5" aria-hidden="true">
            <span className="h-3 w-3 rounded-full bg-ink" />
            <span className="h-3 w-3 rounded-full bg-ink" />
            <span className="h-3 w-3 rounded-full bg-ink" />
          </span>
        </div>
        <span className="film-pop font-hand text-[44px] leading-none text-co" style={{ animationDelay: "700ms" }} aria-hidden="true">
          +
        </span>
        <div className="film-fly-r rounded-[26px] border-2 border-ink bg-hl p-3 shadow-[4px_5px_0_rgb(var(--ink))]" style={{ rotate: "6deg" }}>
          <img src="/mimo.png" alt="" className="h-[64px] w-[64px] rounded-[16px]" />
        </div>
      </div>
      <Chapter n={3}>2026</Chapter>
      <h2 className="film-in headword mt-2 text-[32px] leading-[1.12] sm:text-[38px]" style={{ animationDelay: "350ms" }}>
        MIMO, <Marker delay={1100}>built with Claude</Marker>
      </h2>
      <p className="film-in mx-auto mt-4 max-w-[340px] text-[17px] leading-relaxed text-mute" style={{ animationDelay: "900ms" }}>
        An idea, a lot of questions, and Claude writing code next to us. Screen by screen, word by word.
      </p>
    </div>
  );
}

/** 4. What MIMO is, in MIMO's own cards. */
function Mimo() {
  const cards = [
    { big: "3,000", small: "Oxford words, A1 to B2", tone: "bg-hl", rot: "-5deg", side: "l" },
    { big: "apple", small: "elma", tone: "bg-paper", rot: "4deg", side: "r", word: true },
    { big: "15 min", small: "a little every day", tone: "bg-paper", rot: "3deg", side: "l" },
    { big: "Play", small: "read, listen, Taboo, live games", tone: "bg-co/15", rot: "-4deg", side: "r" },
  ];
  return (
    <div className="text-center">
      <Chapter n={4}>this is MIMO</Chapter>
      <div className="mx-auto mt-4 grid max-w-[340px] grid-cols-2 gap-3">
        {cards.map((c, k) => (
          <div
            key={c.big}
            className={`film-fly-${c.side} rounded-[18px] border-2 border-ink p-3 text-left shadow-[3px_4px_0_rgb(var(--ink))] ${c.tone}`}
            style={{ rotate: c.rot, animationDelay: `${300 + k * 350}ms` }}
          >
            <span className={`block leading-tight ${c.word ? "headword text-[26px]" : "headword text-[24px]"}`}>{c.big}</span>
            <span lang={c.word ? "tr" : "en"} className={`mt-0.5 block text-[13px] ${c.word ? "font-semibold text-co" : "text-mute"}`}>
              {c.small}
            </span>
          </div>
        ))}
      </div>
      <h2 className="film-in headword mt-6 text-[30px] leading-[1.12] sm:text-[36px]" style={{ animationDelay: "1800ms" }}>
        Learn English <Marker delay={2500}>one word at a time</Marker>
      </h2>
    </div>
  );
}

/** 5. The end, and the way in. */
function End({ onStart }: { onStart: () => void }) {
  return (
    <div className="text-center">
      <div className="relative mx-auto h-[132px] w-[132px]">
        <span aria-hidden="true" className="halo absolute inset-0 rounded-[34px] border-2 border-co/50" />
        <span aria-hidden="true" className="halo-late absolute inset-0 rounded-[34px] border-2 border-co/40" />
        <img src="/mimo.png" alt="MIMO" className="film-pop relative h-full w-full rounded-[34px] shadow-[5px_6px_0_rgb(var(--ink))]" />
      </div>
      <h2 className="film-in headword mt-7 text-[34px] leading-[1.1] sm:text-[40px]" style={{ animationDelay: "500ms" }}>
        Now it&apos;s <Marker delay={1200}>your turn</Marker>.
      </h2>
      <p className="film-in mx-auto mt-3 max-w-[320px] text-[17px] text-mute" style={{ animationDelay: "900ms" }}>
        Your words. Every day. Let&apos;s begin.
      </p>
      <button
        type="button"
        onPointerUp={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={onStart}
        className="film-in btn btn-primary cta-sheen press mt-7 min-h-[52px] w-full max-w-[300px] text-[17px]"
        style={{ animationDelay: "1300ms" }}
      >
        Start MIMO <span aria-hidden="true">→</span>
      </button>
    </div>
  );
}
