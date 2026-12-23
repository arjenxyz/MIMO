"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Maintenance } from "@/lib/store/remote";
import { PondEnd } from "./pond/PondScene";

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

  if (ended)
    return (
      <main role="status" aria-live="polite">
        <PondEnd lang="tr" act="hop" title="Geri döndük" note="MIMO açılıyor…" />
      </main>
    );

  return (
    <main role="status" aria-live="polite">
      <PondEnd
        lang="tr"
        act="walk"
        friends
        label="Bakım çalışması"
        title="Kısa bir bakımdayız"
        note="MIMO'yu senin için yeniliyoruz. Birazdan geri döneceğiz; kelimelerin ve ilerlemen yerinde duruyor."
      >
        {maintenance.message && (
          <div className="rounded-2xl bg-soft px-5 py-4 text-left">
            <p className="text-[15px] font-semibold text-co">Geliştiriciden not</p>
            <p className="mt-1 whitespace-pre-line break-words text-[17px] leading-relaxed">{maintenance.message}</p>
          </div>
        )}

        <button type="button" onClick={() => void checkNow()} disabled={checking} className="press btn btn-primary min-h-[54px] w-full gap-2 text-[17px]">
          <svg className={`h-[18px] w-[18px] ${checking ? "spin" : ""}`} viewBox="0 0 24 24" aria-hidden>
            <path d="M4 12a8 8 0 0 1 14-5.3M20 4v5h-5M20 12a8 8 0 0 1-14 5.3M4 20v-5h5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {checking ? "Bakılıyor…" : "Şimdi kontrol et"}
        </button>

        <Link
          href="/dev?arjenhub=1"
          onClick={() => sessionStorage.setItem("mimo.dev.returnTo", `${window.location.pathname}${window.location.search}${window.location.hash}`)}
          className="tap mx-auto mt-4 grid min-h-[44px] place-items-center px-3 text-[14px] text-mute underline-offset-2 hover:underline"
          lang="en"
        >
          Developer sign-in
        </Link>
      </PondEnd>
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
