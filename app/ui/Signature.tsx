"use client";

import { useEffect, useRef, useState } from "react";

const SITE = "https://arjenofficial.com";
const SECONDS = 5;

/** "Arjen tarafından ♥ ile kodlandı", with Arjen leading to the developer's site after a short countdown. */
export function Signature() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    if (left === null) return;
    if (left <= 0) {
      window.location.href = SITE;
      return;
    }
    const t = setTimeout(() => setLeft((n) => (n === null ? null : n - 1)), 1000);
    return () => clearTimeout(t);
  }, [left]);

  function open(e: React.MouseEvent) {
    // A plain click asks first; a new-tab click goes straight there.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    dialog.current?.showModal();
    setLeft(SECONDS);
  }

  function cancel() {
    setLeft(null);
    dialog.current?.close();
  }

  return (
    <>
      <p className="text-[12px] text-mute">
        <a href={SITE} onClick={open} className="font-semibold text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
          Arjen
        </a>{" "}
        tarafından{" "}
        <span className="text-co" aria-hidden="true">♥</span>
        <span className="sr-only">sevgi</span> ile kodlandı
      </p>

      <dialog
        ref={dialog}
        onCancel={cancel}
        aria-labelledby="leave-title"
        aria-describedby="leave-text"
        className="leave w-[calc(100%-2rem)] max-w-[360px] rounded-3xl border border-line bg-paper p-6 text-left text-ink"
      >
        <h2 id="leave-title" className="text-[20px] font-bold">Geliştiricinin sitesine gidiyorsun</h2>
        <p id="leave-text" className="mt-2 text-[15px] leading-relaxed text-mute">
          MIMO&apos;dan çıkıp Arjen&apos;in kendi sitesi arjenofficial.com açılacak.
        </p>
        <p className="mt-4 text-[15px]" aria-live="polite">
          {left !== null && left > 0 ? (
            <>
              <span className="font-bold tabular-nums">{left}</span> saniye içinde yönlendiriliyorsun.
            </>
          ) : (
            "Yönlendiriliyorsun…"
          )}
        </p>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-soft" aria-hidden="true">
          {left !== null && <div key="bar" className="leave-bar h-full rounded-full bg-co" style={{ animationDuration: `${SECONDS}s` }} />}
        </div>
        <div className="mt-6 grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-ghost" onClick={cancel} autoFocus>
            İptal
          </button>
          <a href={SITE} className="btn btn-primary">
            Şimdi git
          </a>
        </div>
      </dialog>
    </>
  );
}
