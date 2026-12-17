"use client";

import { useEffect, useRef, useState } from "react";
import { whenSaved } from "@/lib/store/local";
import { Mark } from "./Mark";

/**
 * A new version is live. This window cannot be closed: the only way on is to
 * update, so nobody keeps using a page that no longer matches the server.
 */
export function UpdateModal({ from, to, onPreviewDone }: { from: string; to: string; onPreviewDone?: () => void }) {
  const [updating, setUpdating] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    button.current?.focus();
    // No Escape, no scrolling the page behind.
    const block = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("keydown", block, true);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", block, true);
      document.body.style.overflow = overflow;
    };
  }, []);

  function update() {
    if (updating) return;
    setUpdating(true);
    // In the developer's preview the button only plays through and closes.
    if (onPreviewDone) {
      setTimeout(onPreviewDone, 900);
      return;
    }
    // Answers still being written finish first; the screen's place in its round
    // is kept for this tab and comes back after the reload.
    void Promise.all([whenSaved(5000), new Promise((r) => setTimeout(r, 900))]).then(() => window.location.reload());
  }

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center p-4" role="presentation">
      <div className="gate-backdrop absolute inset-0 bg-paper/75 backdrop-blur-md dark:bg-[#05070f]/80" aria-hidden />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="update-title"
        aria-describedby="update-text"
        className="gate-card relative w-full max-w-[400px] overflow-hidden rounded-[28px] border border-line bg-paper p-6 pt-8 text-center shadow-[0_30px_80px_-20px_rgb(15_18_32/0.45)]"
      >
        <span className="drift pointer-events-none absolute -left-16 -top-20 h-48 w-48 rounded-full bg-co/20 blur-3xl" aria-hidden />
        <span className="drift-slow pointer-events-none absolute -bottom-24 -right-16 h-48 w-48 rounded-full bg-hl/40 blur-3xl" aria-hidden />

        <div className="relative mx-auto grid h-[132px] w-[132px] place-items-center" aria-hidden>
          <span className="ripple absolute inset-0 rounded-full border-2 border-co/40" />
          <span className="ripple ripple-2 absolute inset-0 rounded-full border-2 border-co/30" />
          <svg className="spin-slow absolute inset-0" viewBox="0 0 132 132">
            <circle cx="66" cy="66" r="62" fill="none" stroke="rgb(var(--co) / 0.35)" strokeWidth="2" strokeDasharray="3 9" strokeLinecap="round" />
          </svg>
          <span className="orbit absolute inset-0">
            <span className="absolute left-1/2 top-[-2px] h-3 w-3 -translate-x-1/2 rounded-full bg-hl shadow-[0_0_14px_rgb(233_255_94/0.9)]" />
          </span>
          <span className="float-up relative">
            <Mark size={72} className="rounded-[18px] shadow-[0_14px_30px_-10px_rgb(43_68_214/0.7)]" />
          </span>
        </div>

        <p className="relative mt-5 inline-flex items-center gap-1.5 rounded-full bg-hl px-3 py-1 text-[12px] font-bold uppercase tracking-[0.08em] text-[#15171e]">
          <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-[#15171e]" aria-hidden />
          Güncelleme
        </p>
        <h2 id="update-title" className="headword relative mt-3 text-[30px] leading-tight">
          Yeni sürüm hazır
        </h2>
        <p id="update-text" className="relative mt-2 text-[15px] leading-relaxed text-mute">
          MIMO yenilendi. Devam etmek için güncelle; verdiğin cevaplar kayıtlı, hiçbiri kaybolmaz.
        </p>

        <button
          ref={button}
          type="button"
          onClick={update}
          disabled={updating}
          className="press btn btn-primary relative mt-6 w-full overflow-hidden text-[17px] disabled:opacity-100"
        >
          {!updating && <span className="sheen pointer-events-none absolute inset-0" aria-hidden />}
          {updating && <span className="update-fill pointer-events-none absolute inset-y-0 left-0 w-full bg-coink" aria-hidden />}
          <span className="relative inline-flex items-center gap-2">
            {updating ? (
              <>
                <svg className="spin h-5 w-5" viewBox="0 0 24 24" aria-hidden>
                  <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="3" />
                  <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
                Güncelleniyor…
              </>
            ) : (
              <>
                <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden>
                  <path d="M4 12a8 8 0 0 1 14-5.3M20 4v5h-5M20 12a8 8 0 0 1-14 5.3M4 20v-5h5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Şimdi güncelle
              </>
            )}
          </span>
        </button>
        {to && (
          <p className="relative mt-3 text-[12px] tabular-nums text-mute">
            {from ? `Sürüm ${from} → ` : ""}
            <span className="font-semibold text-ink">Sürüm {to}</span>
          </p>
        )}
      </div>
    </div>
  );
}
