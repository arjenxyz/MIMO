"use client";

import { useEffect, useRef, useState } from "react";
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
    setTimeout(() => (onPreviewDone ? onPreviewDone() : window.location.reload()), 900);
  }

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center p-4" role="presentation">
      <div className="gate-backdrop absolute inset-0 bg-[#05070f]/45 backdrop-blur-[2px]" aria-hidden />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="update-title"
        aria-describedby="update-text"
        className="gate-card relative w-full max-w-[400px] rounded-3xl border border-line bg-paper p-6 shadow-xl"
      >
        <div className="relative grid h-14 w-14 place-items-center" aria-hidden>
          <span className="halo absolute h-14 w-14 rounded-[16px] bg-co/25" />
          <span className="halo-late absolute h-14 w-14 rounded-[16px] bg-co/20" />
          <Mark size={56} className="relative rounded-[16px]" />
        </div>

        <p className="mt-6 text-[13px] font-semibold uppercase tracking-[0.12em] text-co">Güncelleme</p>
        <h2 id="update-title" className="headword mt-1.5 text-[30px] leading-tight">
          Yeni sürüm hazır
        </h2>
        <p id="update-text" className="mt-2 text-[16px] leading-relaxed text-mute">
          MIMO yenilendi. Devam etmek için güncelle; verdiğin cevaplar kayıtlı, hiçbiri kaybolmaz.
        </p>

        {to && (
          <p className="mt-5 flex items-center gap-2 text-[14px] tabular-nums">
            {from && (
              <>
                <span className="text-mute">Sürüm {from}</span>
                <span className="text-mute" aria-hidden>→</span>
              </>
            )}
            <span className="rounded-md bg-soft px-2 py-0.5 font-semibold">Sürüm {to}</span>
          </p>
        )}

        <button
          ref={button}
          type="button"
          onClick={update}
          disabled={updating}
          className="press btn btn-primary relative mt-6 w-full overflow-hidden text-[17px] disabled:opacity-100"
        >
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
              "Şimdi güncelle"
            )}
          </span>
        </button>
      </div>
    </div>
  );
}
