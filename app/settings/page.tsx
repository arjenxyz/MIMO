"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useLearner } from "@/lib/store/LearnerProvider";
import { setSoundOn, soundOn } from "@/lib/taboo/sound";
import { Loading } from "../ui/Loading";
import { NewsTicker } from "../ui/NewsTicker";
import { LinkRow, Section } from "../ui/SettingsParts";
import { Squiggle } from "../ui/Scribble";
import { PageHero } from "../ui/PageHero";
import { SettingsArt } from "../ui/art/Art";
import { Icon } from "../ui/Icon";
import { resetTour } from "../ui/tour/Tour";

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

function Segments<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; hint?: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid gap-1 rounded-xl bg-soft p-1"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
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

export default function SettingsPage() {
  const { ready, settings, updateSettings, packs, reviews } = useLearner();
  const router = useRouter();
  const [sound, setSound] = useState(true);
  const [savedStudy, showStudy] = useSaved();
  const [savedLook, showLook] = useSaved();

  useEffect(() => {
    setSound(soundOn());
  }, []);

  if (!ready) return <Loading />;

  const activePacks = packs.filter((p) => settings.activePackIds.includes(p.id)).length;
  const words = new Set(reviews.map((r) => r.senseId)).size;

  return (
    <div lang="en" className="flex flex-col gap-7 pb-4">
      <PageHero label="Make it yours" title={<Squiggle>Settings</Squiggle>} art={<SettingsArt className="w-full" />}>
        Study and sound. Your profile, sync and data are on the{" "}
        <Link href="/account" className="font-semibold text-co underline decoration-co/30 underline-offset-4 hover:decoration-co">
          Account page
        </Link>
        .
      </PageHero>

      <Section title="Study" id="study" delay={100} saved={savedStudy}>
        <div className="card divide-y divide-line overflow-hidden">
          <Row title="New words a day" hint="You can study more after this if you want.">
            <Segments
              label="New words a day"
              value={settings.dailyNew}
              options={[10, 15, 20, 30, 50, 100].map((n) => ({ value: n, label: String(n) }))}
              onChange={(n) => {
                void updateSettings({ dailyNew: n });
                showStudy();
              }}
            />
          </Row>
          <Row title="Reviews a day" hint="The most reviews in one day.">
            <Segments
              label="Reviews a day"
              value={settings.reviewCap}
              options={[60, 120, 200, 300].map((n) => ({ value: n, label: String(n) }))}
              onChange={(n) => {
                void updateSettings({ reviewCap: n });
                showStudy();
              }}
            />
          </Row>
          <LinkRow
            href="/packs"
            icon="packs"
            title="Your packs"
            hint={`${activePacks} ${activePacks === 1 ? "pack" : "packs"} on · ${words} words studied`}
          />
        </div>
      </Section>

      <Section title="Sound" id="look" delay={160} saved={savedLook}>
        <div className="card divide-y divide-line">
          <div className="flex items-center gap-4 px-5 py-4">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">Game sounds</p>
              <p className="text-[14px] text-mute">Sounds in Taboo.</p>
            </div>
            <Switch
              on={sound}
              label="Game sounds"
              onClick={() => {
                setSoundOn(!sound);
                setSound(!sound);
                showLook();
              }}
            />
          </div>
        </div>
      </Section>

      <Section title="Help" id="help" delay={280}>
        <div className="card divide-y divide-line overflow-hidden">
          <LinkRow href="/rehber" icon="today" title="How MIMO works" hint="Short help for every page." />
          <button
            type="button"
            onClick={() => {
              resetTour();
              router.push("/");
            }}
            className="tap flex min-h-[60px] w-full items-center gap-3 px-5 py-3 text-left hover:bg-soft/60"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-soft text-co">
              <Icon name="refresh" size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Show the tour again</span>
              <span className="block text-[14px] text-mute">A short tour of the app, on the home page.</span>
            </span>
            <Icon name="arrow" size={18} className="shrink-0 text-mute" />
          </button>
          <LinkRow href="/feedback?from=/settings" icon="flag" title="Report a problem or share an idea" hint="It goes straight to the developer." />
          <LinkRow href="/about" icon="info" title="About MIMO" hint="What it is, what it's built with and who makes it." />
          <LinkRow href="/privacy" icon="lock" title="Privacy" hint="What data MIMO keeps, and your rights (KVKK)." />
          <LinkRow href="/terms" icon="copy" title="Terms of use" hint="The rules for using MIMO." />
          <LinkRow href="/rules" icon="users" title="Community rules" hint="How we treat each other in the chat." />
          <LinkRow href="/licenses" icon="sound" title="Licences" hint="Who made the music and sounds in MIMO." />
          <LinkRow href="/taboo" icon="cards" title="Taboo" hint="A word game for teams." />
        </div>
      </Section>

      <NewsTicker aboveMenu={false} />
    </div>
  );
}
