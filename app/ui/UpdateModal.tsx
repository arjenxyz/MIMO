"use client";

import { useEffect, useRef, useState } from "react";
import { whenSaved } from "@/lib/store/local";
import { PondScene } from "./pond/PondScene";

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
      <div className="gate-backdrop absolute inset-0 bg-[#0f2371]/55 backdrop-blur-[3px]" aria-hidden />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="update-title"
        aria-describedby="update-text"
        className="gate-card relative w-full max-w-[400px] overflow-hidden rounded-[28px] bg-paper p-6 pt-8 text-center shadow-[0_30px_80px_-20px_rgb(15_18_32/0.45)]"
      >
        <PondScene h={170} act="walk" friends className="-mx-6 -mt-8" />

        <p className="relative mt-3 inline-flex items-center gap-1.5 rounded-full bg-hl px-3 py-1 text-[12px] font-bold uppercase tracking-[0.08em] text-[#15171e]">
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
