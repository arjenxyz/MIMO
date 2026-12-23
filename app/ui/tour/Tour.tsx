"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLearner } from "@/lib/store/LearnerProvider";
import { useSectionLocks } from "@/lib/store/sectionLocks";
import { Mark } from "../Mark";
import { Squiggle } from "../Scribble";

/** The home tour's flag; the other tours use mimo.tour.<id>. */
export const TOUR_DONE = "mimo.tour.done";
const keyOf = (id: string) => (id === "home" ? TOUR_DONE : `mimo.tour.${id}`);

export function tourDone(id = "home") {
  try {
    return localStorage.getItem(keyOf(id)) === "1";
  } catch {
    return true;
  }
}

/** Lets Settings bring every tour back: the home page, the menu and each page. */
export function resetTour() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith("mimo.tour")) localStorage.removeItem(k);
  } catch {
    // Private mode: nothing was saved, so they show again anyway.
  }
}

function markDone(id: string) {
  try {
    localStorage.setItem(keyOf(id), "1");
  } catch {
    // Private mode: it may show again next time.
  }
}

export type TourStep = {
  id: string;
  /** data-tour names (or #ids); the first one on screen is used. No targets: a card in the middle. */
  targets?: string[];
  kicker: string;
  title: string;
  text: string;
};

/** The first visible element with one of these data-tour names. */
export function find(targets?: string[]): HTMLElement | null {
  for (const t of targets ?? []) {
    for (const el of document.querySelectorAll<HTMLElement>(t.startsWith("#") ? t : `[data-tour="${t}"]`)) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return el;
    }
  }
  return null;
}

const PAD = 8;
const GAP = 14;
const EDGE = 12;

/** The home page tour. Parts that aren't on this screen are left out when it starts. */
export function useHomeSteps() {
  const { user } = useLearner();
  const locks = useSectionLocks();
  return useMemo<TourStep[]>(
    () => [
      {
        id: "hi",
        kicker: "hello!",
        title: "Welcome to MIMO",
        text: "Let’s look at the app together. It is short.",
      },
      {
        id: "session",
        targets: ["session"],
        kicker: "every day",
        title: "Today’s session",
        text: "Every balloon is a word you are learning. At night the words are stars. When one looks weak, the word needs a review. Study a little every day.",
      },
      {
        id: "quick",
        targets: ["quick"],
        kicker: "only a few minutes?",
        title: "Quick review",
        text: "Study the words that are hard for you.",
      },
      {
        id: "packs",
        targets: ["nav-packs"],
        kicker: "your words",
        title: "Packs",
        text: "The Oxford 3000 words are in small packs. Add a new pack when you are ready.",
      },
      {
        id: "practice",
        targets: ["nav-practice"],
        kicker: locks.practice ? "coming soon" : "more practice",
        title: "Practice",
        text: locks.practice ? "Listening, reading and games with your words. It is not open yet." : "Listening, reading and games with your words.",
      },
      {
        id: "progress",
        targets: ["nav-progress"],
        kicker: "how am I doing?",
        title: "Progress",
        text: "See how many words you know.",
      },
      {
        id: "taboo",
        targets: ["nav-taboo"],
        kicker: "play",
        title: "Taboo",
        text: "A word game for teams. Play it together on one phone or computer.",
      },
      {
        id: "search",
        targets: ["nav-search", "search"],
        kicker: "find a word",
        title: "Dictionary",
        text: "Write a word and see what it means, with examples.",
      },
      {
        id: "account",
        targets: ["account"],
        kicker: user ? "this is you" : "save your words",
        title: user ? "Your account" : "Sign in",
        text: user
          ? "Your words are saved in your account. You can see them on all your devices."
          : "Sign in to save your words. Then you can use them on all your devices.",
      },
      {
        id: "menu",
        targets: ["menu"],
        kicker: "more pages",
        title: "The menu",
        text: "Packs, Practice, Progress, Taboo, Settings and Report or idea are here.",
      },
      {
        id: "settings",
        targets: ["settings"],
        kicker: "your settings",
        title: "Settings",
        text: "Change how many new words you learn every day. You can also see this tour again here.",
      },
      {
        id: "report",
        targets: ["report"],
        kicker: "write to us",
        title: "Report or idea",
        text: "Is something wrong? Do you have an idea? Write to the developer here.",
      },
      {
        id: "bye",
        kicker: "that’s all!",
        title: "You are ready",
        text: "Start today’s session. Good luck!",
      },
    ],
    [user, locks.practice],
  );
}

/**
 * A game-style tour: the page dims, one part at a time is lit up and a drawn note
 * explains it. Each tour (the home page, the menu, a page) shows once per device.
 */
export function Tour({ id, steps, onEnd }: { id: string; steps: TourStep[]; onEnd?: () => void }) {
  // Steps whose part isn't on this screen (the sidebar on a phone, the menu button on a computer) are left out.
  const [shown, setShown] = useState<TourStep[] | null>(null);
  useEffect(() => {
    setShown(steps.filter((s) => !s.targets || find(s.targets)));
  }, [steps]);

  const [i, setI] = useState(0);
  const [box, setBox] = useState<DOMRect | null>(null);
  const [view, setView] = useState({ w: 0, h: 0 });
  const [tip, setTip] = useState({ h: 0 });
  const tipRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const step = shown?.[i];
  const last = shown ? i === shown.length - 1 : false;

  const end = useCallback(() => {
    markDone(id);
    // Back to the top of the page, where the tour began. The menu has its own scroll.
    if (id !== "menu") window.scrollTo({ top: 0 });
    onEnd?.();
  }, [id, onEnd]);

  // Find the lit part, bring it into view, and follow it while the page moves.
  useLayoutEffect(() => {
    if (!step) return;
    const el = find(step.targets);
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.top < 64 || r.bottom > window.innerHeight - 8) el.scrollIntoView({ block: "center", behavior: "auto" });
    }
    const measure = () => {
      setView({ w: window.innerWidth, h: window.innerHeight });
      setBox(el ? el.getBoundingClientRect() : null);
    };
    measure();
    const raf = requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [step]);

  useLayoutEffect(() => {
    if (tipRef.current) setTip({ h: tipRef.current.offsetHeight });
  }, [step, box, view.w]);

  useEffect(() => {
    nextRef.current?.focus({ preventScroll: true });
  }, [i, shown]);

  // Keys: arrows move, Esc skips. The page under it stays still while the tour is up.
  useEffect(() => {
    if (!shown) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        end();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        if (i < shown.length - 1) setI(i + 1);
        else end();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (i > 0) setI(i - 1);
      } else if (e.key === "Tab") {
        // Keep focus on the note's buttons.
        const items = tipRef.current?.querySelectorAll<HTMLElement>("button");
        if (!items?.length) return;
        const first = items[0];
        const lastEl = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      html.style.overflow = before;
    };
  }, [shown, i, end]);

  if (!shown || !step || !view.w) return null;

  // Where the note goes: under the lit part if there's room, else above it, else beside it.
  const width = Math.min(340, view.w - EDGE * 2);
  let left = (view.w - width) / 2;
  let top = (view.h - tip.h) / 2;
  let arrow: { x: number; up: boolean } | null = null;
  let side: "left" | "right" | null = null;
  // The lit area stays a little inside the screen, so its drawn ring is never cut off.
  const hole =
    box &&
    (() => {
      const x = Math.max(6, box.left - PAD);
      const y = Math.max(6, box.top - PAD);
      return { x, y, w: Math.min(view.w - 6, box.right + PAD) - x, h: Math.min(view.h - 6, box.bottom + PAD) - y };
    })();
  if (hole) {
    const cx = hole.x + hole.w / 2;
    const below = hole.y + hole.h + GAP;
    const above = hole.y - GAP - tip.h;
    if (below + tip.h <= view.h - EDGE) {
      top = below;
      arrow = { x: 0, up: true };
    } else if (above >= EDGE) {
      top = above;
      arrow = { x: 0, up: false };
    } else if (hole.x + hole.w + GAP + width <= view.w - EDGE) {
      // A tall part, like the sidebar: put the note to its right.
      side = "right";
      left = hole.x + hole.w + GAP;
      top = Math.min(Math.max(EDGE, hole.y + hole.h / 2 - tip.h / 2), view.h - tip.h - EDGE);
    } else {
      top = Math.max(EDGE, view.h - tip.h - EDGE);
    }
    if (!side) {
      left = Math.min(Math.max(EDGE, cx - width / 2), view.w - width - EDGE);
      if (arrow) arrow.x = Math.min(Math.max(28, cx - left), width - 28);
    }
  }

  return createPortal(
    <div className="tour fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-text">
      {/* Catches taps so the page can't be used mid-tour. */}
      <div className="absolute inset-0" onClick={(e) => e.stopPropagation()} />

      {hole ? (
        <div
          className="tour-hole pointer-events-none absolute rounded-[18px]"
          style={{ left: hole.x, top: hole.y, width: hole.w, height: hole.h }}
          aria-hidden="true"
        >
          <span key={step.id} className="tour-ring absolute -inset-[5px] rounded-[22px] border-[2.5px] border-dashed border-hl" />
        </div>
      ) : (
        <div className="tour-dim pointer-events-none absolute inset-0" aria-hidden="true" />
      )}

      <div
        ref={tipRef}
        key={step.id}
        className="tour-tip absolute rounded-[22px] border-2 border-ink bg-paper p-4 pb-3.5 text-ink shadow-[4px_5px_0_0_rgb(var(--ink)/0.9)]"
        style={{ left, top, width }}
      >
        {arrow && (
          <svg
            viewBox="0 0 28 18"
            className={`absolute h-[18px] w-[28px] text-ink ${arrow.up ? "-top-[17px]" : "-bottom-[17px] rotate-180"}`}
            style={{ left: arrow.x - 14 }}
            aria-hidden="true"
          >
            <path
              d="M2 17.5C8 12 11 6 14 1.5c3 4.5 6 10.5 12 16"
              className="fill-paper"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>
        )}
        <div className="flex items-start gap-3">
          {!hole && <Mark size={40} className="mm-pop shrink-0 rounded-[11px]" />}
          <div className="min-w-0 flex-1">
            <p className="mm-write -rotate-1 font-hand text-[20px] leading-none text-co">{step.kicker}</p>
            <h2 id="tour-title" className="headword mt-1.5 text-[24px] leading-tight">
              {id === "home" && step.id === "hi" ? (
                <>
                  Welcome to <Squiggle delay={400}>MIMO</Squiggle>!
                </>
              ) : (
                step.title
              )}
            </h2>
          </div>
        </div>
        <p id="tour-text" className="mt-2 text-[15px] leading-relaxed text-mute">
          {step.text}
        </p>

        <div className="mt-3 flex items-center gap-1" aria-hidden="true">
          {shown.map((s, n) => (
            <span
              key={s.id}
              className={`h-1.5 rounded-full transition-all duration-300 ${n === i ? "w-5 bg-co" : n < i ? "w-1.5 bg-co/50" : "w-1.5 bg-line"}`}
            />
          ))}
          <span className="ml-auto text-[12px] tabular-nums text-mute">
            {i + 1} / {shown.length}
          </span>
        </div>

        <div className="mt-3 flex items-center gap-2">
          {!last && (
            <button
              type="button"
              onClick={end}
              className="tap -ml-1.5 min-h-[44px] px-1.5 font-hand text-[19px] text-mute underline decoration-dashed underline-offset-4 hover:text-ink"
            >
              skip
            </button>
          )}
          <span className="flex-1" />
          {i > 0 && (
            <button type="button" onClick={() => setI(i - 1)} className="btn btn-ghost press min-h-[44px] px-4">
              Back
            </button>
          )}
          <button
            ref={nextRef}
            type="button"
            onClick={() => (last ? end() : setI(i + 1))}
            className="btn btn-primary press min-h-[44px] gap-1.5 px-5"
          >
            {id === "home" && i === 0 ? "Start" : last ? (id === "home" ? "Start learning" : "Got it") : "Next"}
            {!last && <span aria-hidden="true">→</span>}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/**
 * Starts a tour the first time, once its parts are on screen and nothing else is open on top.
 * `after` names tours that must be finished first; `inMenu` lets it start over the open menu.
 */
export function TourGate({ id, steps, after = [], inMenu = false }: { id: string; steps: TourStep[]; after?: string[]; inMenu?: boolean }) {
  const [on, setOn] = useState(false);
  const stepsRef = useRef(steps);
  stepsRef.current = steps;
  useEffect(() => {
    if (tourDone(id) || after.some((a) => !tourDone(a))) return;
    let t: ReturnType<typeof setTimeout>;
    const tryStart = (tries: number) => {
      // Wait for update, sign-in or menu windows to close, and for the page's parts to load; give up after a minute.
      const busy = [...document.querySelectorAll<HTMLElement>("dialog[open], [role='dialog'][aria-modal='true']")].some(
        (d) => !(inMenu && d.getAttribute("aria-label") === "Menu") && !d.classList.contains("tour"),
      );
      const ready = stepsRef.current.some((s) => s.targets && find(s.targets));
      if (!busy && ready) setOn(true);
      else if (tries < 60) t = setTimeout(() => tryStart(tries + 1), 1000);
    };
    t = setTimeout(() => tryStart(0), inMenu ? 650 : 900);
    return () => clearTimeout(t);
    // The names in after don't change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, inMenu]);
  return on ? <Tour id={id} steps={steps} onEnd={() => setOn(false)} /> : null;
}

/** The home page tour, the first time the home page opens after setup. */
export function HomeTour() {
  const steps = useHomeSteps();
  return <TourGate id="home" steps={steps} />;
}
