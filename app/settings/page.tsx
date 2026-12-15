"use client";

import Link from "next/link";
import { useLearner } from "@/lib/store/LearnerProvider";
import * as remote from "@/lib/store/remote";
import { Loading } from "../ui/Loading";
import { useEffect, useState } from "react";
import { readTheme, saveTheme, type ThemePref } from "@/lib/theme";

const THEMES: { value: ThemePref; label: string }[] = [
  { value: "system", label: "Sistem" },
  { value: "light", label: "Açık" },
  { value: "dark", label: "Koyu" },
];

function ThemePicker() {
  const [pref, setPref] = useState<ThemePref>("system");
  useEffect(() => setPref(readTheme()), []);
  const pick = (p: ThemePref) => {
    setPref(p);
    saveTheme(p);
  };
  return (
    <section className="card px-5 py-4">
      <h2 id="theme-label" className="font-semibold">Görünüm</h2>
      <div role="radiogroup" aria-labelledby="theme-label" className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-soft p-1">
        {THEMES.map((t) => {
          const on = pref === t.value;
          return (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => pick(t.value)}
              className={`tap min-h-[44px] rounded-lg text-[15px] font-semibold transition-colors ${on ? "bg-paper text-co shadow-sm" : "text-mute hover:text-ink"}`}
            >
              {t.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export default function SettingsPage() {
  const { ready, settings, updateSettings, user, sync, developer } = useLearner();
  if (!ready) return <Loading />;

  return (
    <div className="flex flex-col gap-6 pop">
      <h1 className="headword text-[34px]">Ayarlar</h1>

      <ThemePicker />

      <section className="card divide-y divide-line">
        <div className="flex items-center justify-between gap-4 px-5 py-4">
          <label htmlFor="daily" className="min-w-0">
            <span className="block font-semibold">Günlük yeni kelime</span>
          </label>
          <select id="daily" className="input w-24 shrink-0" value={settings.dailyNew} onChange={(e) => void updateSettings({ dailyNew: Number(e.target.value) })}>
            {[0, 5, 10, 15, 20, 30].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <div className="flex items-center justify-between gap-4 px-5 py-4">
          <label htmlFor="cap" className="min-w-0">
            <span className="block font-semibold">Günlük tekrar sınırı</span>
          </label>
          <select id="cap" className="input w-24 shrink-0" value={settings.reviewCap} onChange={(e) => void updateSettings({ reviewCap: Number(e.target.value) })}>
            {[60, 120, 200, 300].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
      </section>

      <section className="card px-5 py-4">
        <h2 className="font-semibold">Hesap</h2>
        {!remote.hasBackend ? (
          <p className="mt-1 text-[15px] text-mute">Veriler bu cihazda.</p>
        ) : user ? (
          <>
            <p className="mt-1 text-[15px]">{user.email}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {developer && <Link href="/dev" className="btn btn-primary">Geliştirici paneli</Link>}
              <button type="button" className="btn btn-ghost" onClick={() => void sync()}>Şimdi eşitle</button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={async () => {
                  await remote.supabase()?.auth.signOut();
                  window.location.href = "/";
                }}
              >
                Çıkış yap
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="mt-1 text-[15px] text-mute">İlerlemeni diğer cihazlarına taşımak için giriş yap.</p>
            <Link href="/login?next=/settings" className="btn btn-primary mt-3">Giriş yap</Link>
          </>
        )}
      </section>

      <section className="text-[14px] text-mute">
        <p>Kelime listesi: The Oxford 3000™ (Oxford University Press). Anlamlar ve örnekler MIMO&apos;ya aittir. Alıştırmalar hiçbir sınav kurumuyla bağlantılı değildir.</p>
      </section>
    </div>
  );
}
