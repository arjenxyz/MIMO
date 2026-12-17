"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useLearner } from "@/lib/store/LearnerProvider";
import * as remote from "@/lib/store/remote";
import { readTheme, saveTheme, type ThemePref } from "@/lib/theme";
import { Icon } from "../ui/Icon";
import { Loading } from "../ui/Loading";
import { useLoginModal } from "../ui/LoginModalProvider";

const THEMES: { value: ThemePref; label: string }[] = [
  { value: "system", label: "Sistem" },
  { value: "light", label: "Açık" },
  { value: "dark", label: "Koyu" },
];

function Group({ title, id, children }: { title: string; id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="flex flex-col gap-2">
      <h2 className="label px-1">{title}</h2>
      {children}
    </section>
  );
}

function ThemePicker() {
  const [pref, setPref] = useState<ThemePref>("system");
  useEffect(() => setPref(readTheme()), []);
  const pick = (p: ThemePref) => {
    setPref(p);
    saveTheme(p);
  };
  return (
    <div role="radiogroup" aria-label="Görünüm" className="card grid grid-cols-3 gap-1 p-1.5">
      {THEMES.map((t) => {
        const on = pref === t.value;
        return (
          <button
            key={t.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => pick(t.value)}
            className={`tap min-h-[44px] rounded-xl text-[15px] font-semibold transition-colors ${on ? "bg-co text-white dark:text-paper" : "text-mute hover:bg-soft hover:text-ink"}`}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

function NumberRow({ id, label, hint, value, options, onChange }: {
  id: string; label: string; hint: string; value: number; options: number[]; onChange: (n: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-4">
      <label htmlFor={id} className="min-w-0">
        <span className="block font-semibold">{label}</span>
        <span className="block text-[14px] text-mute">{hint}</span>
      </label>
      <select id={id} className="input w-24 shrink-0" value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {(options.includes(value) ? options : [...options, value].sort((a, b) => a - b)).map((n) => (
          <option key={n} value={n}>{n}</option>
        ))}
      </select>
    </div>
  );
}

export default function SettingsPage() {
  const { ready, settings, updateSettings, user, sync, developer } = useLearner();
  const { openLogin } = useLoginModal();
  const [syncing, setSyncing] = useState(false);
  if (!ready) return <Loading />;

  const signOut = async () => {
    await remote.supabase()?.auth.signOut();
    window.location.href = "/";
  };

  return (
    <div className="flex flex-col gap-7 pop">
      <h1 className="headword text-[34px]">Ayarlar</h1>

      <Group title="Hesap" id="hesap">
        {!remote.hasBackend ? (
          <div className="card px-5 py-4 text-[15px] text-mute">İlerlemen bu cihazda saklanıyor.</div>
        ) : user ? (
          <div className="card divide-y divide-line">
            <div className="flex items-center gap-3 px-5 py-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-co text-[18px] font-bold uppercase text-white dark:text-paper">
                {(user.email ?? "?").charAt(0)}
              </span>
              <div className="min-w-0">
                <p className="truncate font-semibold">{user.email}</p>
                <p className="text-[14px] text-mute">İlerlemen cihazların arasında eşitleniyor.</p>
              </div>
            </div>
            <button
              type="button"
              className="tap flex min-h-[52px] w-full items-center justify-between px-5 text-left font-semibold disabled:opacity-60"
              disabled={syncing}
              onClick={async () => {
                setSyncing(true);
                try { await sync(); } finally { setSyncing(false); }
              }}
            >
              {syncing ? "Eşitleniyor…" : "Şimdi eşitle"}
              <Icon name="upload" size={18} className="text-mute" />
            </button>
            {developer && (
              <Link href="/dev" className="tap flex min-h-[52px] items-center justify-between px-5 font-semibold">
                Geliştirici paneli
                <Icon name="arrow" size={18} className="text-mute" />
              </Link>
            )}
          </div>
        ) : (
          <div className="card flex items-center gap-3 px-5 py-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-soft text-co">
              <Icon name="user" />
            </span>
            <p className="min-w-0 flex-1 text-[15px] text-mute">Giriş yaparsan ilerlemen diğer cihazlarına da gelir.</p>
            <button type="button" onClick={() => openLogin("/settings")} className="btn btn-primary shrink-0">Giriş yap</button>
          </div>
        )}
      </Group>

      <Group title="Görünüm">
        <ThemePicker />
      </Group>

      <Group title="Çalışma">
        <div className="card divide-y divide-line">
          <NumberRow
            id="daily" label="Günlük yeni kelime" hint="Bu sayıya ulaşınca istersen devam edebilirsin"
            value={settings.dailyNew} options={[10, 20, 30, 50, 75, 100]}
            onChange={(n) => void updateSettings({ dailyNew: n })}
          />
          <NumberRow
            id="cap" label="Günlük tekrar sınırı" hint="Bir günde en fazla bu kadar tekrar"
            value={settings.reviewCap} options={[60, 120, 200, 300]}
            onChange={(n) => void updateSettings({ reviewCap: n })}
          />
        </div>
      </Group>

      <Group title="Yardım">
        <Link href="/rehber" className="card tap flex min-h-[56px] items-center justify-between px-5 font-semibold">
          MIMO nasıl kullanılır?
          <Icon name="arrow" size={18} className="text-mute" />
        </Link>
      </Group>

      {user && remote.hasBackend && (
        <button
          type="button"
          onClick={() => void signOut()}
          className="tap min-h-[52px] w-full rounded-2xl bg-badbg font-semibold text-bad"
        >
          Çıkış yap
        </button>
      )}

      <footer className="flex flex-col items-center gap-4 pb-2 pt-4 text-center">
        <div className="flex max-w-[440px] flex-col gap-1.5 text-[13px] leading-relaxed text-mute">
          <p>
            Kelime listesi, Oxford University Press&apos;in yayımladığı <span className="font-medium text-ink">The Oxford 3000™</span> listesidir.
          </p>
          <p>Türkçe anlamlar, örnek cümleler ve alıştırmalar MIMO için hazırlandı.</p>
          <p>MIMO, Oxford University Press ile ya da herhangi bir sınav kurumuyla bağlantılı değildir.</p>
        </div>
        <Image
          src="/imza.png"
          alt="Arjen Esen imzası"
          width={1536}
          height={320}
          className="h-auto w-full max-w-[360px] object-contain dark:invert"
        />
      </footer>
    </div>
  );
}
