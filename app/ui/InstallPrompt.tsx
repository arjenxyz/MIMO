"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useLearner } from "@/lib/store/LearnerProvider";
import { afterAsk, ASK_DELAY_MS, mayAsk, platformOf, type AskLog, type Platform } from "@/lib/installAsk";
import { Icon } from "./Icon";
import { Mark } from "./Mark";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const LOG_KEY = "mimo.installAsk";
const INSTALLED_KEY = "mimo.installed";

// The browser offers installing only once per page load, often before React is up, so it is caught here.
let deferred: InstallEvent | null = null;
const waiting = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallEvent;
    waiting.forEach((f) => f());
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    try {
      localStorage.setItem(INSTALLED_KEY, "1");
    } catch {}
    waiting.forEach((f) => f());
  });
}

function installed(): boolean {
  if (typeof window === "undefined") return true;
  const standalone =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.matchMedia?.("(display-mode: window-controls-overlay)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return true;
  try {
    return localStorage.getItem(INSTALLED_KEY) === "1";
  } catch {
    return true;
  }
}

function readLog(): AskLog | null {
  try {
    return JSON.parse(localStorage.getItem(LOG_KEY) ?? "null") as AskLog | null;
  } catch {
    return null;
  }
}

/** Something else is on screen that needs the learner: a modal, a tour, a form being typed in. */
function busy(): boolean {
  if (document.querySelector("dialog[open], [role='dialog'][aria-modal='true']")) return true;
  const a = document.activeElement;
  return a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement || a instanceof HTMLSelectElement;
}

const QUIET = [/^\/live/, /^\/login/, /^\/auth/, /^\/dev/];

/**
 * A small box that asks to add MIMO to the phone or computer, 15 seconds after the site opens,
 * twice a day at most. Never once MIMO runs as an installed app, and never over lessons or games.
 */
export function InstallPrompt() {
  const path = usePathname() || "/";
  const { ready, settings } = useLearner();
  const [show, setShow] = useState(false);
  const [steps, setSteps] = useState(false);
  const [platform, setPlatform] = useState<Platform>("other");
  const [canPrompt, setCanPrompt] = useState(false);
  const quiet = QUIET.some((re) => re.test(path)) || !ready || !settings.onboarded;

  useEffect(() => {
    setPlatform(platformOf(navigator.userAgent, navigator.maxTouchPoints ?? 0));
    const sync = () => {
      setCanPrompt(deferred !== null);
      if (installed()) setShow(false);
    };
    sync();
    waiting.add(sync);
    return () => {
      waiting.delete(sync);
    };
  }, []);

  useEffect(() => {
    if (quiet || show) return;
    let timer = 0;
    const tryShow = () => {
      if (installed() || !mayAsk(readLog(), Date.now())) return;
      // Only where there is a way to install: the browser's own button, or steps we can give.
      const p = platformOf(navigator.userAgent, navigator.maxTouchPoints ?? 0);
      if (!deferred && p === "other") return;
      if (busy() || document.visibilityState !== "visible") {
        timer = window.setTimeout(tryShow, 5000);
        return;
      }
      try {
        localStorage.setItem(LOG_KEY, JSON.stringify(afterAsk(readLog(), Date.now())));
      } catch {}
      setSteps(false);
      setShow(true);
    };
    timer = window.setTimeout(tryShow, ASK_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [quiet, show]);

  // Leaving for a lesson or a game hides it.
  useEffect(() => {
    if (quiet) setShow(false);
  }, [quiet]);

  if (!show) return null;

  async function install() {
    if (deferred) {
      const ev = deferred;
      deferred = null;
      setCanPrompt(false);
      await ev.prompt();
      const { outcome } = await ev.userChoice.catch(() => ({ outcome: "dismissed" as const }));
      if (outcome === "accepted") {
        try {
          localStorage.setItem(INSTALLED_KEY, "1");
        } catch {}
      }
      setShow(false);
      return;
    }
    setSteps(true);
  }

  const howTo =
    platform === "ios" ? (
      <>
        Tap <Icon name="upload" size={15} className="mx-0.5 inline -translate-y-px" /> <b>Share</b> at the bottom of Safari, then <b>Add to Home Screen</b>.
      </>
    ) : platform === "mac-safari" ? (
      <>
        In the Safari menu bar, open <b>File</b>, then <b>Add to Dock</b>.
      </>
    ) : (
      <>
        Open the browser menu <b>⋮</b>, then tap <b>Add to Home screen</b> or <b>Install app</b>.
      </>
    );

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="install-title"
      className="rise fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-[400px] rounded-[22px] border-2 border-ink bg-paper p-4 shadow-[3px_4px_0_0_rgb(var(--ink)/0.9)] md:bottom-6 md:left-auto md:right-6 md:mx-0"
    >
      <div className="flex items-start gap-3">
        <Mark size={44} className="shrink-0 -rotate-3 rounded-[12px]" />
        <div className="min-w-0 flex-1">
          <p className="-rotate-1 font-hand text-[19px] leading-none text-co">get the app</p>
          <p id="install-title" className="mt-1 font-semibold leading-snug text-ink">
            Add MIMO to your {platform === "mac-safari" || (platform === "other" && canPrompt && !/Mobi/.test(navigator.userAgent)) ? "computer" : "phone"}
          </p>
          <p className="mt-1 text-[14px] leading-snug text-mute">
            {steps ? howTo : "Open it with one tap, full screen, like any other app. It’s free."}
          </p>
        </div>
        <button type="button" onClick={() => setShow(false)} aria-label="Close" className="tap -mr-1 -mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-full text-mute hover:bg-soft">
          <Icon name="close" size={18} />
        </button>
      </div>
      <div className="mt-3 flex items-center justify-end gap-2">
        <button type="button" onClick={() => setShow(false)} className="tap min-h-[44px] rounded-xl px-3 text-[15px] text-mute hover:text-ink">
          Not now
        </button>
        {!steps && (
          <button type="button" onClick={() => void install()} className="press btn btn-primary min-h-[44px] gap-1.5 px-4 text-[15px]">
            {canPrompt ? "Install" : "Show me how"} <Icon name="arrow" size={16} />
          </button>
        )}
        {steps && (
          <button type="button" onClick={() => setShow(false)} className="press btn btn-primary min-h-[44px] px-4 text-[15px]">
            OK
          </button>
        )}
      </div>
    </div>
  );
}
