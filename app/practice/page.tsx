"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { DetItem } from "@/lib/content/sample";
import { useLearner } from "@/lib/store/LearnerProvider";
import { detAnswers, type DetAnswer } from "@/lib/store/local";
import * as remote from "@/lib/store/remote";
import { EXAMPLE_PASSAGES } from "@/lib/content/examples";
import { IRREGULAR_VERBS } from "@/lib/content/irregularVerbs";
import { Icon } from "../ui/Icon";
import { Loading } from "../ui/Loading";
import { usePracticeAccess } from "./access";
import { Squiggle } from "@/app/ui/Scribble";
import { PageHero } from "@/app/ui/PageHero";
import { BookSpot, CardsSpot, ListenSpot, PracticeArt, PracticeSoonArt, ReadSpot, VerbSpot } from "@/app/ui/art/Art";

function fmtDate(d: string | null) {
  if (!d) return "Ready-made set";
  return new Date(`${d}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
}

export default function PracticePage() {
  const { access, progress, loaded } = usePracticeAccess();
  if (!loaded && access === "checking") return <Loading />;
  if (access === "open" || access === "developer") return <PracticeHome closed={!progress?.open} />;
  return <PracticeLocked progress={progress} />;
}

/** Reading by level is open to everyone, even while the rest of Practice is closed. Hidden until there are passages to read. */
function GradedLink() {
  const [n, setN] = useState(0);
  useEffect(() => {
    remote.detLevelItems().then((r) => setN(r.length)).catch(() => setN(0));
  }, []);
  if (!n) return null;
  return (
    <Link href="/practice/levels" className="rise tap card flex min-h-[60px] items-center gap-3 px-4 hover:border-co" style={{ animationDelay: "200ms" }}>
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-soft"><BookSpot className="h-9 w-9" /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Reading by level</span>
        <span className="block text-[14px] text-mute">A1–B1 · {n} passages</span>
      </span>
      <Icon name="arrow" size={18} className="shrink-0 text-co" />
    </Link>
  );
}

/** Counts up from 0 to n once, so the numbers feel alive. */
function useCountUp(n: number) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!n) return setV(0);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return setV(n);
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 1100);
      setV(Math.round(n * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [n]);
  return v;
}

function PracticeLocked({ progress }: { progress: remote.PracticeProgress | null }) {
  const passages = useCountUp(progress?.passages ?? 0);
  const sentences = useCountUp(progress?.sentences ?? 0);
  return (
    <div className="flex flex-col gap-6">
      <PageHero label="Coming soon" title={<Squiggle>Practice</Squiggle>} art={<PracticeSoonArt className="w-full" />}>
        Listening, reading and games with your words. We&apos;re getting it ready.
      </PageHero>
      <section className="rise relative overflow-hidden rounded-3xl bg-co p-6 text-white dark:text-paper md:p-8">
        <div className="relative">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[13px] font-semibold">
            <span className="writing flex gap-1" aria-hidden>
              <span className="h-1.5 w-1.5 rounded-full bg-hl" />
              <span className="h-1.5 w-1.5 rounded-full bg-hl" />
              <span className="h-1.5 w-1.5 rounded-full bg-hl" />
            </span>
            In progress
          </span>
          <h2 className="mt-4 font-serif text-[30px] font-bold leading-tight md:text-[36px]">We&apos;re writing it now</h2>
          <p className="mt-3 text-[16px] leading-relaxed opacity-95">
            More reading and listening passages are being written every day. Once they&apos;re all ready, this section opens to everyone.
          </p>
          {progress && (progress.passages > 0 || progress.sentences > 0) && (
            <div className="mt-5 grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-white/15 px-4 py-3">
                <p className="font-serif text-[30px] font-bold leading-none tabular-nums">{passages}</p>
                <p className="mt-1 text-[13px] opacity-90">reading passages ready</p>
              </div>
              <div className="rounded-2xl bg-white/15 px-4 py-3">
                <p className="font-serif text-[30px] font-bold leading-none tabular-nums">{sentences}</p>
                <p className="mt-1 text-[13px] opacity-90">listening sentences ready</p>
              </div>
            </div>
          )}
        </div>
      </section>

      <section data-tour="pc-try" className="flex flex-col gap-3">
        <div className="rise" style={{ animationDelay: "120ms" }}>
          <h2 className="text-[22px] font-bold">Try while you wait</h2>
          <p className="text-[15px] text-mute">{EXAMPLE_PASSAGES.length} example passages at A1–A2. Fill in the missing letters.</p>
        </div>
        <Link href="/practice/example" className="rise sheen btn btn-primary w-full text-[17px]" style={{ animationDelay: "180ms" }}>
          Start the examples
        </Link>
        <GradedLink />
        <Link href="/taboo" className="rise tap card flex min-h-[60px] items-center gap-3 px-4 hover:border-co" style={{ animationDelay: "210ms" }}>
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-soft"><CardsSpot className="h-9 w-9" /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Taboo</span>
            <span className="block text-[14px] text-mute">Play the Oxford words in teams</span>
          </span>
          <Icon name="arrow" size={18} className="shrink-0 text-co" />
        </Link>
        <Link href="/practice/irregular" className="rise tap card flex min-h-[60px] items-center gap-3 px-4 hover:border-co" style={{ animationDelay: "225ms" }}>
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-soft"><VerbSpot className="h-9 w-9" /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Irregular verbs</span>
            <span className="block text-[14px] text-mute">{IRREGULAR_VERBS.length} verbs, A1 to B2</span>
          </span>
          <Icon name="arrow" size={18} className="shrink-0 text-co" />
        </Link>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {EXAMPLE_PASSAGES.map((p, i) => (
            <li key={p.id} className="rise" style={{ animationDelay: `${240 + i * 60}ms` }}>
              <Link href={`/practice/example?id=${p.id}`} className="tap card flex min-h-[60px] items-center gap-3 px-4 hover:border-co">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-soft text-[13px] font-bold text-co">{p.cefr}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{p.title}</span>
                <Icon name="arrow" size={18} className="shrink-0 text-co" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function PracticeHome({ closed }: { closed: boolean }) {
  const { ready, developer } = useLearner();
  const [read, setRead] = useState<DetItem[] | null>(null);
  const [listen, setListen] = useState<DetItem[] | null>(null);
  const [done, setDone] = useState<DetAnswer[]>([]);
  const [graded, setGraded] = useState<number | null>(null);

  useEffect(() => {
    remote.detItems("read_complete").then(setRead).catch(() => setRead([]));
    remote.detLevelItems().then((r) => setGraded(r.length)).catch(() => setGraded(0));
    remote.detItems("listen_type").then(setListen).catch(() => setListen([]));
    if (ready) detAnswers().then(setDone).catch(() => setDone([]));
  }, [ready]);

  const latest = read?.[0]?.setDate ?? listen?.[0]?.setDate ?? null;
  const todayRead = useMemo(() => (read ?? []).filter((r) => r.setDate === latest), [read, latest]);
  const todayListen = useMemo(() => (listen ?? []).filter((r) => r.setDate === latest), [listen, latest]);
  const avg = (kind: DetAnswer["kind"]) => {
    const rows = done.filter((d) => d.kind === kind);
    const t = rows.reduce((n, r) => n + r.total, 0);
    return t ? Math.round((rows.reduce((n, r) => n + r.correct, 0) / t) * 100) : null;
  };

  return (
    <div className="flex flex-col gap-5 pop">
      <PageHero label="Every day a new set" title={<Squiggle>Practice</Squiggle>} art={<PracticeArt className="w-full" />}>
        Listen, read and play with the words you learn.
      </PageHero>

      {developer && closed && (
        <Link href="/dev" className="tap flex items-center justify-between gap-3 rounded-2xl bg-warnbg px-5 py-4 text-warn">
          <span className="text-[15px]">Practice is closed to everyone else. You see it as a developer.</span>
          <span className="flex shrink-0 items-center gap-1 font-semibold">Panel <Icon name="arrow" size={18} /></span>
        </Link>
      )}

      <section className="rounded-2xl bg-co p-5 text-white dark:text-paper">
        <p className="text-[15px] opacity-90">Today&apos;s set · {fmtDate(latest)}</p>
        <p className="mt-1 font-serif text-[26px] font-bold leading-tight">
          {todayRead.length} passages, {todayListen.length} listening sentences
        </p>
        <Link href="/practice/read-complete?set=today" className="btn btn-hl mt-4 w-full">Start</Link>
      </section>

      <section data-tour="pc-kinds" className="grid gap-3 sm:grid-cols-2" aria-label="Kinds of practice">
        <Link href="/practice/listen-type" className="tap card flex min-h-[118px] items-center gap-4 p-5 hover:border-co">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-soft"><ListenSpot className="h-11 w-11" /></span>
          <div className="min-w-0 flex-1"><h2 className="font-semibold">Listening</h2><p className="mt-1 text-[14px] text-mute">Listen and type{avg("listen_type") !== null ? ` · your average ${avg("listen_type")}%` : ""}</p></div>
          <Icon name="arrow" className="shrink-0 text-co" />
        </Link>
        <Link href="/practice/read-complete" className="tap card flex min-h-[118px] items-center gap-4 p-5 hover:border-co">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-soft"><ReadSpot className="h-11 w-11" /></span>
          <div className="min-w-0 flex-1"><h2 className="font-semibold">Passages</h2><p className="mt-1 text-[14px] text-mute">Read and fill in the missing letters{avg("read_complete") !== null ? ` · your average ${avg("read_complete")}%` : ""}</p></div>
          <Icon name="arrow" className="shrink-0 text-co" />
        </Link>
        {!!graded && (
          <Link href="/practice/levels" className="tap card flex min-h-[118px] items-center gap-4 p-5 hover:border-co">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-soft"><BookSpot className="h-11 w-11" /></span>
            <div className="min-w-0 flex-1"><h2 className="font-semibold">Reading by level</h2><p className="mt-1 text-[14px] text-mute">A1–B1 · {graded} passages</p></div>
            <Icon name="arrow" className="shrink-0 text-co" />
          </Link>
        )}
        <Link href="/practice/irregular" className="tap card flex min-h-[118px] items-center gap-4 p-5 hover:border-co">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-soft"><VerbSpot className="h-11 w-11" /></span>
          <div className="min-w-0 flex-1"><h2 className="font-semibold">Irregular verbs</h2><p className="mt-1 text-[14px] text-mute">A1–B2 · {IRREGULAR_VERBS.length} verbs, one at a time</p></div>
          <Icon name="arrow" className="shrink-0 text-co" />
        </Link>
        <Link href="/practice/example" className="tap card flex min-h-[118px] items-center gap-4 p-5 hover:border-co">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-soft"><BookSpot className="h-11 w-11" /></span>
          <div className="min-w-0 flex-1"><h2 className="font-semibold">Example passages</h2><p className="mt-1 text-[14px] text-mute">A1–A2 · {EXAMPLE_PASSAGES.length} passages</p></div>
          <Icon name="arrow" className="shrink-0 text-co" />
        </Link>
        <Link href="/taboo" className="tap card flex min-h-[118px] items-center gap-4 p-5 hover:border-co">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-soft"><CardsSpot className="h-11 w-11" /></span>
          <div className="min-w-0 flex-1"><h2 className="font-semibold">Taboo</h2><p className="mt-1 text-[14px] text-mute">A word game for teams</p></div>
          <Icon name="arrow" className="shrink-0 text-co" />
        </Link>
      </section>
    </div>
  );
}
