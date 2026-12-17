"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Maintenance } from "@/lib/store/remote";
import { Mark } from "./Mark";

/** What everyone but the developer sees while maintenance is on. It looks again by itself. */
export function MaintenanceScreen({
  maintenance,
  onCheck,
  ended,
}: {
  maintenance: Maintenance;
  onCheck: () => Promise<void>;
  ended: boolean;
}) {
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    document.title = ended ? "Geri döndük · MIMO" : "Bakımdayız · MIMO";
  }, [ended]);

  async function checkNow() {
    setChecking(true);
    await Promise.all([onCheck(), new Promise((r) => setTimeout(r, 700))]);
    setChecking(false);
  }

  return (
    <main className="flex min-h-[100dvh] flex-col px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))]">
      <header className="mx-auto flex w-full max-w-[560px] items-center gap-2 font-serif text-[22px] font-bold tracking-tight">
        <Mark size={24} className="rounded-[6px]" />
        mimo
      </header>

      <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col justify-center py-10" role="status" aria-live="polite">
        {ended ? (
          <div className="stagger flex flex-col items-start">
            <span className="pop-in grid h-14 w-14 place-items-center rounded-full bg-ok text-paper" aria-hidden>
              <svg viewBox="0 0 24 24" className="h-7 w-7">
                <path className="draw" d="M5 12.5 10 17 19 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <h1 className="headword mt-6 text-[40px] leading-[1.05] md:text-[52px]">Geri döndük</h1>
            <p className="mt-3 text-[17px] text-mute">MIMO açılıyor…</p>
          </div>
        ) : (
          <div className="stagger flex flex-col items-start">
            <div className="relative grid place-items-center" aria-hidden>
              <span className="halo absolute h-14 w-14 rounded-[16px] bg-warn/25" />
              <span className="halo-late absolute h-14 w-14 rounded-[16px] bg-warn/20" />
              <span className="relative grid h-14 w-14 place-items-center rounded-[16px] bg-warnbg text-warn">
                <svg viewBox="0 0 24 24" className="h-7 w-7">
                  <path
                    d="M14.7 6.3a4 4 0 0 0-5.3 5.3L4 17l3 3 5.4-5.4a4 4 0 0 0 5.3-5.3l-2.5 2.5-2.4-.6-.6-2.4 2.5-2.5Z"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            </div>

            <p className="mt-7 text-[13px] font-semibold uppercase tracking-[0.12em] text-warn">Bakım çalışması</p>
            <h1 className="headword mt-2 text-[40px] leading-[1.05] md:text-[52px]">Kısa bir bakımdayız</h1>
            <p className="mt-4 max-w-[440px] text-[17px] leading-relaxed text-mute">
              MIMO&apos;yu senin için yeniliyoruz. Birazdan geri döneceğiz; kelimelerin ve ilerlemen yerinde duruyor.
            </p>

            {maintenance.message && (
              <blockquote className="mt-6 max-w-[440px] border-l-2 border-warn pl-4">
                <p className="text-[13px] font-medium text-mute">Geliştiriciden not</p>
                <p className="mt-1 whitespace-pre-line break-words text-[16px]">{maintenance.message}</p>
              </blockquote>
            )}

            <button type="button" onClick={() => void checkNow()} disabled={checking} className="press tap btn btn-ghost mt-8 min-h-[46px] px-4 text-[15px]">
              <svg className={`h-[18px] w-[18px] ${checking ? "spin" : ""}`} viewBox="0 0 24 24" aria-hidden>
                <path d="M4 12a8 8 0 0 1 14-5.3M20 4v5h-5M20 12a8 8 0 0 1-14 5.3M4 20v-5h5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {checking ? "Bakılıyor…" : "Şimdi kontrol et"}
            </button>
          </div>
        )}
      </div>

      <footer className="mx-auto flex min-h-[44px] w-full max-w-[560px] items-center justify-end border-t border-line pt-3 text-[13px] text-mute">
        {!ended && (
          <Link href="/login?next=/dev" className="tap inline-flex min-h-[40px] items-center underline-offset-2 hover:text-ink hover:underline">
            Geliştirici girişi
          </Link>
        )}
      </footer>
    </main>
  );
}

/** The developer still uses the app during maintenance; this reminds them that others can't. */
export function MaintenanceBanner() {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+70px)] z-[60] flex justify-center px-3 md:bottom-auto md:top-3">
      <Link
        href="/dev"
        className="banner-in pointer-events-auto inline-flex items-center gap-2 rounded-full bg-warn px-3.5 py-1.5 text-[13px] font-semibold text-paper shadow-lg"
      >
        <span className="pulse-dot h-2 w-2 rounded-full bg-paper" aria-hidden />
        Bakım modu açık · diğerleri bakım sayfasını görüyor
      </Link>
    </div>
  );
}
