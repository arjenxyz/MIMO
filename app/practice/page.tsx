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
import { Marker } from "@/app/ui/Scribble";
import { BookSpot, CardsSpot, ListenSpot, PracticeArt, ReadSpot, VerbSpot } from "@/app/ui/art/Art";
import { solvedPassages } from "@/lib/store/readingSolved";

export default function PracticePage() {
  const { access, progress, loaded } = usePracticeAccess();
  if (!loaded && access === "checking") return <Loading />;
  const open = access === "open" || access === "developer";
  return <PracticeHome open={open} closedForOthers={open && !progress?.open} progress={progress} />;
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

const LEVEL_KEY = "mimo.read.level";
const LEVEL_NOTE: Record<remote.ReadLevel, string> = { A1: "Everyday life", A2: "Trips, work, home", B1: "Ideas and opinions" };

/**
 * Practice home, laid out like the other MIMO pages.
 * `open`: the daily sets can be used (Practice is open, or this is the developer).
 * Reading by level, irregular verbs, Taboo and the examples are open to everyone either way.
 */
function PracticeHome({ open, closedForOthers, progress }: { open: boolean; closedForOthers: boolean; progress: remote.PracticeProgress | null }) {
  const { ready, developer } = useLearner();
  const [graded, setGraded] = useState<DetItem[] | null>(null);
  const [solved, setSolved] = useState<Set<number>>(new Set());
  const [level, setLevel] = useState<remote.ReadLevel>("A1");
  const [read, setRead] = useState<DetItem[] | null>(null);
  const [listen, setListen] = useState<DetItem[] | null>(null);
  const [done, setDone] = useState<DetAnswer[]>([]);

  useEffect(() => {
    remote.detLevelItems().then(setGraded).catch(() => setGraded([]));
    try {
      const v = localStorage.getItem(LEVEL_KEY);
      if (v && (remote.READ_LEVELS as readonly string[]).includes(v)) setLevel(v as remote.ReadLevel);
    } catch {
      // Starts at A1.
    }
  }, []);
  useEffect(() => {
    if (!open) return;
    remote.detItems("read_complete").then(setRead).catch(() => setRead([]));
    remote.detItems("listen_type").then(setListen).catch(() => setListen([]));
  }, [open]);
  useEffect(() => {
    if (!ready) return;
    detAnswers().then(setDone).catch(() => setDone([]));
    solvedPassages().then(setSolved).catch(() => undefined);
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
    <div lang="en" className="flex flex-col gap-8 pb-10">
      <header className="grid items-center gap-4 sm:grid-cols-[1fr_minmax(0,300px)] sm:gap-6">
        <div>
          <p className="rise label">Read, listen and play</p>
          <h1 className="rise headword mt-1 text-[52px] leading-none" style={{ animationDelay: "60ms" }}>
            <Marker delay={450}>Practice</Marker>
          </h1>
          <p className="rise mt-4 max-w-[420px] text-[18px] leading-relaxed text-mute" style={{ animationDelay: "120ms" }}>
            Use the words you learn in real texts. Pick your level and start.
          </p>
        </div>
        <PracticeArt className="rise mx-auto w-full max-w-[220px] sm:max-w-[300px]" />
      </header>

      {developer && closedForOthers && (
        <Link href="/dev" className="tap -mt-4 flex items-center justify-between gap-3 rounded-2xl bg-warnbg px-5 py-3 text-warn">
          <span className="text-[15px]">The daily sets are closed to everyone else. You see them as the developer.</span>
          <span className="flex shrink-0 items-center gap-1 font-semibold">Panel <Icon name="arrow" size={18} /></span>
        </Link>
      )}

      <ReadingCard graded={graded} solved={solved} level={level} onLevel={(l) => {
        setLevel(l);
        try {
          localStorage.setItem(LEVEL_KEY, l);
        } catch {
          // Kept for this visit only.
        }
      }} />

      {open && (
        <section className="rise tb-panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5" style={{ animationDelay: "180ms" }} aria-label="Today's set">
          <span className="grid h-[64px] w-[64px] shrink-0 -rotate-2 place-items-center rounded-[18px] border border-ink/70 bg-co/10">
            <ListenSpot className="h-[48px] w-[48px]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="tb-hand block">today&apos;s set · {latest ? new Date(`${latest}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long" }) : "ready-made"}</span>
            <span className="mt-1 block text-[18px] font-semibold leading-tight">
              {todayRead.length} {todayRead.length === 1 ? "passage" : "passages"}, {todayListen.length} listening {todayListen.length === 1 ? "sentence" : "sentences"}
            </span>
          </span>
          <Link href="/practice/read-complete?set=today" className="btn btn-primary min-h-[48px] px-6 text-[16px]">
            Start
          </Link>
        </section>
      )}

      <nav data-tour="pc-kinds" aria-label="More practice" className="flex flex-col gap-2.5">
        <p className="rise tb-hand" style={{ animationDelay: "220ms" }}>
          more ways to practise
        </p>
        <div data-tour="pc-try" className="stagger grid gap-3 sm:grid-cols-2">
          {open && (
            <>
              <Tile href="/practice/listen-type" art={<ListenSpot className="h-[50px] w-[50px]" />} tint="bg-co/10" title="Listening" text={`Listen and type what you hear${avg("listen_type") !== null ? ` · your average ${avg("listen_type")}%` : ""}`} />
              <Tile href="/practice/read-complete" art={<ReadSpot className="h-[50px] w-[50px]" />} tint="bg-ok/15" title="Daily passages" text={`Harder texts, every day${avg("read_complete") !== null ? ` · your average ${avg("read_complete")}%` : ""}`} />
            </>
          )}
          <Tile href="/practice/irregular" art={<VerbSpot className="h-[50px] w-[50px]" />} tint="bg-hl" title="Irregular verbs" text={`${IRREGULAR_VERBS.length} verbs, A1 to B2, one at a time`} />
          <Tile href="/taboo" art={<CardsSpot className="h-[50px] w-[50px]" />} tint="bg-co/15" title="Taboo" text="A word game for teams" />
          <Tile href="/practice/example" art={<BookSpot className="h-[50px] w-[50px]" />} tint="bg-soft" title="Example passages" text={`${EXAMPLE_PASSAGES.length} short passages to try the gaps`} soft />
        </div>
      </nav>

      {!open && <ComingSoon progress={progress} graded={graded?.length ?? 0} />}
    </div>
  );
}

/** The main card: reading by level, with the three levels, progress on each and the next passage. */
function ReadingCard({ graded, solved, level, onLevel }: { graded: DetItem[] | null; solved: Set<number>; level: remote.ReadLevel; onLevel: (l: remote.ReadLevel) => void }) {
  if (graded === null)
    return <section className="tb-panel h-[260px] animate-pulse bg-soft/50" aria-busy="true" aria-label="Reading by level" />;
  if (!graded.length) return null;
  const list = graded.filter((p) => p.cefr === level);
  const finished = list.filter((p) => solved.has(p.id)).length;
  const next = list.find((p) => !solved.has(p.id));
  return (
    <section data-tour="pc-read" aria-labelledby="read-title" className="rise tb-panel relative overflow-hidden bg-hl/40 p-4 sm:p-6" style={{ animationDelay: "160ms" }}>
      <div className="flex items-start gap-4">
        <span className="hidden h-[84px] w-[84px] shrink-0 -rotate-2 place-items-center rounded-[18px] border border-ink/70 bg-paper sm:grid">
          <ReadSpot className="h-[64px] w-[64px]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="tb-hand">read and fill the gaps</p>
          <h2 id="read-title" className="headword mt-0.5 text-[30px] leading-tight sm:text-[34px]">
            Reading by level
          </h2>
          <p className="mt-1 text-[15px] leading-snug text-mute">{graded.length} passages. Every gap is an Oxford word of your level.</p>
        </div>
      </div>

      <div role="tablist" aria-label="Level" className="mt-4 grid grid-cols-3 gap-2">
        {remote.READ_LEVELS.map((l) => {
          const all = graded.filter((p) => p.cefr === l);
          const n = all.filter((p) => solved.has(p.id)).length;
          const on = level === l;
          return (
            <button
              key={l}
              role="tab"
              type="button"
              aria-selected={on}
              onClick={() => onLevel(l)}
              className={`tap press flex min-h-[78px] flex-col items-start justify-between rounded-2xl border-2 px-3 py-2 text-left transition-colors ${on ? "border-ink bg-paper shadow-[2px_3px_0_0_rgb(var(--ink)/0.9)]" : "border-ink/20 bg-paper/60 hover:border-ink/50"}`}
            >
              <span className="flex w-full items-baseline justify-between gap-1">
                <span className="text-[22px] font-bold leading-none">{l}</span>
                <span className="text-[12px] font-semibold tabular-nums text-mute">
                  {n}/{all.length}
                </span>
              </span>
              <span className="mt-1 hidden text-[12.5px] leading-tight text-mute sm:block">{LEVEL_NOTE[l]}</span>
              <span className="mt-1.5 block h-1.5 w-full overflow-hidden rounded-full bg-line" aria-hidden="true">
                <span className="block h-full rounded-full bg-ok" style={{ width: `${all.length ? Math.round((n / all.length) * 100) : 0}%` }} />
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-col gap-3 rounded-2xl border-2 border-ink bg-paper p-3 sm:flex-row sm:items-center sm:p-4">
        {next ? (
          <>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold uppercase tracking-wide text-mute">{finished ? "next for you" : "start here"}</span>
              <span className="mt-0.5 block truncate font-serif text-[22px] font-bold leading-tight">{next.title}</span>
            </span>
            <Link href={`/practice/read-complete?id=${next.id}`} className="btn btn-primary cta-sheen press min-h-[52px] shrink-0 gap-2 px-6 text-[17px]">
              {finished ? "Go on reading" : "Start reading"} <Icon name="arrow" size={20} />
            </Link>
          </>
        ) : (
          <span className="flex-1 text-[17px] font-semibold">You finished every {level} passage. Try the next level!</span>
        )}
      </div>
      <Link href="/practice/levels" className="tap mt-3 inline-flex items-center gap-1.5 text-[15px] font-semibold text-co hover:underline">
        See all {list.length} {level} passages <Icon name="arrow" size={16} />
      </Link>
    </section>
  );
}

function Tile({ href, art, tint, title, text, soft = false }: { href: string; art: React.ReactNode; tint: string; title: string; text: string; soft?: boolean }) {
  return (
    <Link href={href} className={`press tap group flex min-h-[96px] items-center gap-4 p-3 pr-4 transition-colors ${soft ? "tb-soft hover:border-ink/50" : "tb-panel hover:bg-hl/30"}`}>
      <span className={`grid h-[72px] w-[80px] shrink-0 -rotate-2 place-items-center rounded-[18px] ${soft ? "" : "border border-ink/70"} ${tint} transition-transform duration-300 group-hover:rotate-1`}>{art}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[18px] font-semibold leading-tight">{title}</span>
        <span className="mt-0.5 block text-[14px] leading-snug text-mute">{text}</span>
      </span>
      <span className="text-co transition-transform group-hover:translate-x-0.5">
        <Icon name="arrow" size={20} />
      </span>
    </Link>
  );
}

/** What is still being written: the daily listening and reading sets. */
function ComingSoon({ progress, graded }: { progress: remote.PracticeProgress | null; graded: number }) {
  // The server counts every passage; the graded ones are already open above.
  const passages = useCountUp(Math.max(0, (progress?.passages ?? 0) - graded));
  const sentences = useCountUp(progress?.sentences ?? 0);
  return (
    <section aria-labelledby="soon-title" className="rise tb-soft flex flex-col gap-3 p-4 sm:p-5" style={{ animationDelay: "300ms" }}>
      <div className="flex items-center gap-2">
        <span className="writing flex gap-1" aria-hidden>
          <span className="h-1.5 w-1.5 rounded-full bg-co" />
          <span className="h-1.5 w-1.5 rounded-full bg-co" />
          <span className="h-1.5 w-1.5 rounded-full bg-co" />
        </span>
        <p className="tb-hand">coming soon</p>
      </div>
      <h2 id="soon-title" className="text-[20px] font-bold leading-tight">
        Daily listening and reading sets
      </h2>
      <p className="text-[15px] leading-relaxed text-mute">A new set every day, with harder texts and sentences to listen to and type. We&apos;re writing them now.</p>
      {progress && (progress.passages - graded > 0 || progress.sentences > 0) && (
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-soft px-4 py-3">
            <p className="font-serif text-[28px] font-bold leading-none tabular-nums">{passages}</p>
            <p className="mt-1 text-[13px] text-mute">passages written</p>
          </div>
          <div className="rounded-2xl bg-soft px-4 py-3">
            <p className="font-serif text-[28px] font-bold leading-none tabular-nums">{sentences}</p>
            <p className="mt-1 text-[13px] text-mute">listening sentences</p>
          </div>
        </div>
      )}
    </section>
  );
}
