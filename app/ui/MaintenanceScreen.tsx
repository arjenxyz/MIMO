"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Maintenance } from "@/lib/store/remote";
import { Mark } from "./Mark";

function clock(ms: number | string) {
  return new Date(ms).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
}

/** What everyone but the developer sees while maintenance is on. It looks again by itself. */
export function MaintenanceScreen({
  maintenance,
  lastChecked,
  onCheck,
  ended,
}: {
  maintenance: Maintenance;
  lastChecked: number | null;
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
    <main className="relative grid min-h-[100dvh] place-items-center overflow-hidden px-5 py-10">
      {/* Background: soft moving light and a faint dot grid. */}
      <span className="drift pointer-events-none absolute -left-24 top-[8%] h-72 w-72 rounded-full bg-co/20 blur-3xl" aria-hidden />
      <span className="drift-slow pointer-events-none absolute -right-20 bottom-[6%] h-80 w-80 rounded-full bg-hl/35 blur-3xl" aria-hidden />
      <span
        className="pointer-events-none absolute inset-0 opacity-[0.5] [background-image:radial-gradient(rgb(var(--line))_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]"
        aria-hidden
      />

      <div className="stagger relative flex w-full max-w-[440px] flex-col items-center text-center" role="status" aria-live="polite">
        <div className="relative grid h-[168px] w-[168px] place-items-center" aria-hidden>
          {ended ? (
            <span className="pop-in grid h-[104px] w-[104px] place-items-center rounded-full bg-ok text-paper shadow-[0_18px_40px_-12px_rgb(var(--ok)/0.7)]">
              <svg viewBox="0 0 24 24" className="h-12 w-12">
                <path className="draw" d="M5 12.5 10 17 19 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          ) : (
            <>
              <span className="ripple absolute inset-3 rounded-full border-2 border-co/30" />
              <span className="ripple ripple-2 absolute inset-3 rounded-full border-2 border-co/25" />
              <svg className="spin-slow absolute inset-0" viewBox="0 0 168 168">
                <circle cx="84" cy="84" r="80" fill="none" stroke="rgb(var(--co) / 0.3)" strokeWidth="2" strokeDasharray="2 10" strokeLinecap="round" />
              </svg>
              <svg className="spin-rev absolute inset-[18px]" viewBox="0 0 132 132">
                <circle cx="66" cy="66" r="63" fill="none" stroke="rgb(var(--co) / 0.55)" strokeWidth="3" strokeDasharray="70 330" strokeLinecap="round" />
              </svg>
              <span className="orbit absolute inset-0">
                <span className="absolute left-1/2 top-[-3px] h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-hl shadow-[0_0_16px_rgb(233_255_94/0.9)]" />
              </span>
              <span className="float-up relative">
                <Mark size={84} className="rounded-[20px] shadow-[0_18px_36px_-12px_rgb(43_68_214/0.75)]" />
              </span>
            </>
          )}
        </div>

        {ended ? (
          <>
            <h1 className="headword mt-6 text-[36px] leading-tight">Geri döndük</h1>
            <p className="mt-2 text-[16px] text-mute">MIMO açılıyor…</p>
          </>
        ) : (
          <>
            <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-line bg-paper/80 px-3 py-1 text-[13px] font-semibold text-warn backdrop-blur">
              <span className="pulse-dot h-2 w-2 rounded-full bg-warn" aria-hidden />
              Bakım çalışması
            </p>
            <h1 className="headword mt-4 text-[38px] leading-[1.08] md:text-[46px]">Kısa bir bakımdayız</h1>
            <p className="mt-3 max-w-[360px] text-[16px] leading-relaxed text-mute">
              MIMO&apos;yu senin için yeniliyoruz. Birazdan geri döneceğiz; kelimelerin ve ilerlemen yerinde duruyor.
            </p>

            {maintenance.message && (
              <div className="mt-5 w-full rounded-2xl border border-line bg-paper/85 px-4 py-3 text-left backdrop-blur">
                <p className="label">Geliştiriciden not</p>
                <p className="mt-1 whitespace-pre-line break-words text-[15px]">{maintenance.message}</p>
              </div>
            )}

            <div className="mt-6 w-full max-w-[320px]">
              <div className="relative h-1.5 overflow-hidden rounded-full bg-soft" aria-hidden>
                <span className="indeterminate absolute inset-y-0 w-1/3 rounded-full bg-co" />
              </div>
              <p className="mt-2.5 text-[13px] text-mute">
                {maintenance.since ? `${clock(maintenance.since)}'den beri · ` : ""}
                Sayfa kendini yokluyor{lastChecked ? ` · son kontrol ${clock(lastChecked)}` : ""}
              </p>
            </div>

            <button type="button" onClick={() => void checkNow()} disabled={checking} className="press tap btn btn-ghost mt-5 min-h-[44px] bg-paper/80 px-4 text-[15px] backdrop-blur">
              <svg className={`h-[18px] w-[18px] ${checking ? "spin" : ""}`} viewBox="0 0 24 24" aria-hidden>
                <path d="M4 12a8 8 0 0 1 14-5.3M20 4v5h-5M20 12a8 8 0 0 1-14 5.3M4 20v-5h5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {checking ? "Bakılıyor…" : "Şimdi kontrol et"}
            </button>

            <Link href="/login?next=/dev" className="tap mt-8 text-[13px] text-mute underline-offset-2 hover:underline">
              Geliştirici girişi
            </Link>
          </>
        )}
      </div>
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
