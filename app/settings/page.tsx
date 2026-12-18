"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useLearner } from "@/lib/store/LearnerProvider";
import * as local from "@/lib/store/local";
import * as remote from "@/lib/store/remote";
import { readTheme, saveTheme, type ThemePref } from "@/lib/theme";
import { setSoundOn, soundOn } from "@/lib/taboo/sound";
import { Icon } from "../ui/Icon";
import { Loading } from "../ui/Loading";
import { NewsTicker } from "../ui/NewsTicker";
import { useLoginModal } from "../ui/LoginModalProvider";

const BUILD_NUMBER = process.env.NEXT_PUBLIC_BUILD_NUMBER ?? "";

const THEMES: { value: ThemePref; label: string }[] = [
  { value: "system", label: "Auto" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

function ago(iso: string | null) {
  if (!iso) return null;
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** A short "Saved" mark that shows after a change. */
function useSaved() {
  const [on, setOn] = useState(0);
  const timer = useRef<number>();
  const show = () => {
    window.clearTimeout(timer.current);
    setOn((n) => n + 1);
    timer.current = window.setTimeout(() => setOn(0), 1600);
  };
  return [on, show] as const;
}

function Section({ title, id, delay, saved, children }: { title: string; id: string; delay: number; saved?: number; children: React.ReactNode }) {
  return (
    <section id={id} className="rise flex scroll-mt-20 flex-col gap-2" style={{ animationDelay: `${delay}ms` }} aria-labelledby={`${id}-h`}>
      <div className="flex min-h-[20px] items-center justify-between px-1">
        <h2 id={`${id}-h`} className="label">{title}</h2>
        <span className="text-[13px] font-medium text-ok" aria-live="polite">
          {saved ? (
            <span key={saved} className="set-saved inline-flex items-center gap-1"><Icon name="check" size={14} /> Saved</span>
          ) : null}
        </span>
      </div>
      {children}
    </section>
  );
}

function Segments<T extends string | number>({ label, value, options, onChange }: {
  label: string; value: T; options: { value: T; label: string; hint?: string }[]; onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-1 rounded-xl bg-soft p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`tap flex min-h-[44px] flex-col items-center justify-center rounded-lg px-1 text-[15px] font-semibold transition-colors ${on ? "bg-paper text-ink shadow-sm" : "text-mute hover:text-ink"}`}
          >
            {o.label}
            {o.hint && <span className="text-[12px] font-medium text-mute">{o.hint}</span>}
          </button>
        );
      })}
    </div>
  );
}

function Row({ title, hint, children }: { title: string; hint?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 px-5 py-4">
      <div>
        <p className="font-semibold">{title}</p>
        {hint && <p className="text-[14px] text-mute">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function LinkRow({ href, icon, title, hint }: { href: string; icon: Parameters<typeof Icon>[0]["name"]; title: string; hint?: string }) {
  return (
    <Link href={href} className="tap flex min-h-[60px] items-center gap-3 px-5 py-3 hover:bg-soft/60">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-soft text-co"><Icon name={icon} size={18} /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        {hint && <span className="block text-[14px] text-mute">{hint}</span>}
      </span>
      <Icon name="arrow" size={18} className="shrink-0 text-mute" />
    </Link>
  );
}

/** Where the word list comes from. Folded away so it doesn't crowd the end of the page. */
function CreditsRow() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="credits-text"
        onClick={() => setOpen((v) => !v)}
        className="tap flex min-h-[60px] w-full items-center gap-3 px-5 py-3 text-left hover:bg-soft/60"
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-soft text-co"><Icon name="info" size={18} /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Word list &amp; credits</span>
          <span className="block text-[14px] text-mute">Where the words come from.</span>
        </span>
        <Icon name="arrow" size={18} className={`shrink-0 text-mute transition-transform duration-200 ${open ? "rotate-90" : ""}`} />
      </button>
      {open && (
        <div id="credits-text" className="rise flex flex-col gap-1.5 px-5 pb-4 pl-[68px] text-[13px] leading-relaxed text-mute">
          <p>
            The word list is <span className="font-medium text-ink">The Oxford 3000™</span>, published by Oxford University Press.
          </p>
          <p>The Turkish meanings, example sentences and exercises were written for MIMO.</p>
          <p>MIMO is not connected with Oxford University Press or any exam body.</p>
        </div>
      )}
    </div>
  );
}

function Switch({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      className={`tap relative h-8 w-14 shrink-0 rounded-full transition-colors ${on ? "bg-co" : "bg-line"}`}
    >
      <span className={`absolute top-1 h-6 w-6 rounded-full bg-paper shadow-sm transition-[left] duration-200 ${on ? "left-7" : "left-1"}`} />
    </button>
  );
}

const DATA_LINES = [
  "Your answers are saved on this device.",
  "When you sign in, they are saved to your account too.",
  "We use your email only to sign you in.",
  "MIMO has no ads and no tracking tools.",
];

export default function SettingsPage() {
  const { ready, settings, updateSettings, user, sync, developer, packs, reviews } = useLearner();
  const { openLogin } = useLoginModal();
  const [syncing, setSyncing] = useState<"idle" | "busy" | "failed">("idle");
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemePref>("system");
  const [sound, setSound] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [savedStudy, showStudy] = useSaved();
  const [savedLook, showLook] = useSaved();

  useEffect(() => {
    setTheme(readTheme());
    setSound(soundOn());
    local.lastPulledAt().then(setLastSync).catch(() => {});
  }, []);

  if (!ready) return <Loading />;

  const activePacks = packs.filter((p) => settings.activePackIds.includes(p.id)).length;
  const words = new Set(reviews.map((r) => r.senseId)).size;

  const signOut = async () => {
    await remote.supabase()?.auth.signOut();
    window.location.href = "/";
  };

  const doSync = async () => {
    setSyncing("busy");
    try {
      await sync();
      setLastSync(new Date().toISOString());
      setSyncing("idle");
    } catch {
      setSyncing("failed");
    }
  };

  // A copy of what this device keeps, as a file to keep. Nothing is changed or sent.
  const exportData = async () => {
    setExporting(true);
    try {
      const [s, answers, practice, saved] = await Promise.all([local.getSettings(), local.allReviews(), local.detAnswers(), local.localPacks()]);
      const data = {
        app: "MIMO",
        exportedAt: new Date().toISOString(),
        account: user?.email ?? null,
        settings: s,
        packs: saved.map((p) => ({ id: p.id, name: p.name, words: p.count })),
        answers,
        practice,
      };
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `mimo-data-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div lang="en" className="flex flex-col gap-7 pb-4">
      <h1 className="pop headword text-[34px]">Settings</h1>

      <Section title="Account" id="account" delay={40}>
        {!remote.hasBackend ? (
          <div className="card px-5 py-4 text-[15px] text-mute">Your progress is saved on this device.</div>
        ) : user ? (
          <div className="card divide-y divide-line overflow-hidden">
            <div className="flex items-center gap-3 px-5 py-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-co text-[19px] font-bold uppercase text-white dark:text-paper">
                {(user.email ?? "?").charAt(0)}
              </span>
              <div className="min-w-0">
                <p className="truncate font-semibold">{user.email}</p>
                <p className="text-[14px] text-mute">Your progress is on all your devices.</p>
              </div>
            </div>
            <div className="flex items-center gap-3 px-5 py-3">
              <span className="min-w-0 flex-1 text-[14px] text-mute" aria-live="polite">
                {syncing === "busy" ? "Syncing…" : syncing === "failed" ? "Sync did not work. Try again." : lastSync ? `Last sync ${ago(lastSync)}` : "Not synced yet on this device"}
              </span>
              <button type="button" onClick={() => void doSync()} disabled={syncing === "busy"} className="btn btn-ghost min-h-[40px] shrink-0 px-4 text-[15px]">
                <span className={syncing === "busy" ? "set-spin" : ""}><Icon name="refresh" size={17} /></span>
                Sync now
              </button>
            </div>
            {developer && (
              <Link href="/dev" className="tap flex min-h-[52px] items-center justify-between px-5 font-semibold hover:bg-soft/60">
                Developer panel
                <Icon name="arrow" size={18} className="text-mute" />
              </Link>
            )}
            <button type="button" onClick={() => void signOut()} className="tap flex min-h-[52px] w-full items-center px-5 text-left font-semibold text-bad hover:bg-badbg/60">
              Sign out
            </button>
          </div>
        ) : (
          <div className="card flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
            <span className="flex min-w-0 flex-1 items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-soft text-co"><Icon name="user" /></span>
              <span className="text-[15px] text-mute">Sign in to keep your progress on all your devices.</span>
            </span>
            <button type="button" onClick={() => openLogin("/settings")} className="btn btn-primary shrink-0">Sign in</button>
          </div>
        )}
      </Section>

      <Section title="Study" id="study" delay={100} saved={savedStudy}>
        <div className="card divide-y divide-line overflow-hidden">
          <Row title="New words a day" hint="You can study more after this if you want.">
            <Segments
              label="New words a day"
              value={settings.dailyNew}
              options={[10, 20, 30, 50, 75, 100].map((n) => ({ value: n, label: String(n) }))}
              onChange={(n) => { void updateSettings({ dailyNew: n }); showStudy(); }}
            />
          </Row>
          <Row title="Reviews a day" hint="The most reviews in one day.">
            <Segments
              label="Reviews a day"
              value={settings.reviewCap}
              options={[60, 120, 200, 300].map((n) => ({ value: n, label: String(n) }))}
              onChange={(n) => { void updateSettings({ reviewCap: n }); showStudy(); }}
            />
          </Row>
          <LinkRow href="/packs" icon="packs" title="Your packs" hint={`${activePacks} ${activePacks === 1 ? "pack" : "packs"} on · ${words} words studied`} />
        </div>
      </Section>

      <Section title="Look and sound" id="look" delay={160} saved={savedLook}>
        <div className="card divide-y divide-line">
          <Row title="Theme" hint="Auto uses the setting on your device.">
            <Segments label="Theme" value={theme} options={THEMES} onChange={(t) => { setTheme(t); saveTheme(t); showLook(); }} />
          </Row>
          <div className="flex items-center gap-4 px-5 py-4">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">Game sounds</p>
              <p className="text-[14px] text-mute">Sounds in Taboo.</p>
            </div>
            <Switch on={sound} label="Game sounds" onClick={() => { setSoundOn(!sound); setSound(!sound); showLook(); }} />
          </div>
        </div>
      </Section>

      <Section title="Your data" id="data" delay={220}>
        <div className="card divide-y divide-line overflow-hidden">
          <ul className="flex flex-col gap-2 px-5 py-4 text-[15px] leading-relaxed">
            {DATA_LINES.map((t) => (
              <li key={t} className="flex gap-2.5">
                <span className="mt-[10px] h-1.5 w-1.5 shrink-0 rounded-full bg-co" aria-hidden="true" />
                {t}
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => void exportData()} disabled={exporting} className="tap flex min-h-[60px] w-full items-center gap-3 px-5 py-3 text-left hover:bg-soft/60 disabled:opacity-60">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-soft text-co"><Icon name="download" size={18} /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{exporting ? "Preparing…" : "Download my data"}</span>
              <span className="block text-[14px] text-mute">A file with your answers and settings from this device.</span>
            </span>
          </button>
        </div>
      </Section>

      <Section title="Help" id="help" delay={280}>
        <div className="card divide-y divide-line overflow-hidden">
          <LinkRow href="/rehber" icon="today" title="How MIMO works" hint="Short help for every page." />
          <LinkRow href="/taboo" icon="cards" title="Taboo" hint="A word game for teams in class." />
          <CreditsRow />
        </div>
      </Section>

      <NewsTicker aboveMenu={settings.onboarded} build={BUILD_NUMBER} />
    </div>
  );
}
