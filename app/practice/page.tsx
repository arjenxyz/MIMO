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
import { BookSpot, ListenSpot, ReadSpot } from "@/app/ui/art/Art";
import { Art, Fish, Pad } from "@/app/ui/pond/bits";
import { PondPage, POND_H2 } from "@/app/ui/pond/PondPage";
import { BOOK, BOTTLE, CARDS, SAIL, SPOT_BOX } from "@/lib/pondSpots";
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
      const k = Math.min(1, Math.max(0, (t - start) / 1100));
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

  const reading = Boolean(graded?.length);
  const floats = [
    { href: "/practice/irregular", title: "Irregular verbs", text: `${IRREGULAR_VERBS.length} verbs, one at a time`, art: SAIL },
    { href: "/taboo", title: "Taboo", text: "A word game for teams", art: CARDS },
    reading
      ? { href: "/practice/levels", title: "Reading by level", text: `${graded!.length} short texts`, art: BOOK }
      : { href: "/practice/example", title: "Example passages", text: `${EXAMPLE_PASSAGES.length} short texts with gaps`, art: BOOK },
  ];
  const chooseLevel = (l: remote.ReadLevel) => {
    setLevel(l);
    try {
      localStorage.setItem(LEVEL_KEY, l);
    } catch {
      // Kept for this visit only.
    }
  };

  return (
    <PondPage
      title="Practice"
      note="Pick one and use your words."
      line={(wide) => (wide ? 236 : 226)}
      height={(wide) => (wide ? 548 : 886)}
      scene={({ x, wide, side, room }) => (
        <>
          <div className="absolute inset-y-0 right-0" style={{ left: side }} aria-hidden="true">
            <Fish colour="lime" s={0.5} y={wide ? 500 : 838} time={24} late={9} />
            <Fish colour="coral" s={0.62} y={wide ? 478 : 604} time={31} late={22} left />
          </div>
          <div className="absolute" style={{ left: wide ? x(33.5) - 50 : x(82) - 42, top: wide ? 356 : 306 }} aria-hidden="true">
            <Pad s={wide ? 0.8 : 0.68} />
          </div>
          <span data-perch="pad" className="absolute block h-px" style={{ left: wide ? x(33.5) - 40 : x(82) - 34, width: 84, top: wide ? 404 : 348 }} />
          <nav data-tour="pc-kinds" aria-label="Kinds of practice" className="absolute" style={{ left: side, right: 0, top: 150, height: wide ? 350 : 690 }}>
            {floats.map((f, i) => {
              const s = wide ? Math.min(1.4, room / 720) : [1.1, 0.98, 0.98][i];
              const left = (wide ? [17, 50, 82] : [37, 62, 38])[i];
              const y = (wide ? [192, 206, 196] : [166, 390, 594])[i];
              return (
                <Link key={f.href} href={f.href} className="tap group absolute flex -translate-x-1/2 flex-col items-center rounded-2xl outline-offset-4 focus-visible:outline-hl" style={{ left: `${left}%`, top: y - 126 * s }}>
                  <span className="pond-bob block" style={{ ["--bob" as string]: "4px", animationDelay: `-${i * 1.7}s` }} aria-hidden="true">
                    <Art art={f.art} box={SPOT_BOX} s={s} />
                  </span>
                  <span className="-mt-2 h-2.5 rounded-full bg-white/30" style={{ width: 150 * s }} aria-hidden="true" />
                  <span className="mt-3 flex items-center gap-3 whitespace-nowrap rounded-2xl bg-white py-2 pl-4 pr-3 text-left text-[#15171e] transition-colors group-hover:bg-hl">
                    <span>
                      <b className="block font-show text-[19px] leading-tight">{f.title}</b>
                      <span className="text-[15px] text-[#4a5066]">{f.text}</span>
                    </span>
                    <Icon name="arrow" size={20} />
                  </span>
                </Link>
              );
            })}
          </nav>
        </>
      )}
    >
      <div className="flex flex-col gap-10">
        {developer && closedForOthers && (
          <Link href="/dev" className="tap flex items-center justify-between gap-3 rounded-2xl bg-warnbg px-5 py-3 text-warn">
            <span className="text-[15px]">The daily sets are closed to everyone else. You see them as the developer.</span>
            <span className="flex shrink-0 items-center gap-1 font-semibold">
              Panel <Icon name="arrow" size={18} />
            </span>
          </Link>
        )}

        <ReadingCard graded={graded} solved={solved} level={level} onLevel={chooseLevel} />

        {open && (
          <section aria-labelledby="today-set">
            <h2 id="today-set" className={POND_H2}>
              Today&apos;s set
            </h2>
            <p className="mt-1 text-[16px] text-mute">
              {latest ? new Date(`${latest}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long" }) : "Ready-made"}: {todayRead.length} {todayRead.length === 1 ? "passage" : "passages"}, {todayListen.length} listening{" "}
              {todayListen.length === 1 ? "sentence" : "sentences"}.
            </p>
            <Link href="/practice/read-complete?set=today" className="press mt-4 inline-flex min-h-[52px] items-center gap-2 rounded-2xl bg-hl px-6 font-show text-[18px] font-bold text-[#15171e] hover:bg-[#dcf53f]">
              Start today&apos;s set <Icon name="arrow" size={20} />
            </Link>
          </section>
        )}

        {(open || reading) && (
          <section aria-labelledby="more-h">
            <h2 id="more-h" className={POND_H2}>
              More practice
            </h2>
            <ul className="mt-3 grid gap-x-12 lg:grid-cols-2">
              {open && (
                <>
                  <More href="/practice/listen-type" art={<ListenSpot className="h-[52px] w-[52px]" />} title="Listening" text={`Listen and type what you hear${avg("listen_type") !== null ? `. Your average is ${avg("listen_type")}%` : ""}`} />
                  <More href="/practice/read-complete" art={<ReadSpot className="h-[52px] w-[52px]" />} title="Daily passages" text={`Harder texts, every day${avg("read_complete") !== null ? `. Your average is ${avg("read_complete")}%` : ""}`} />
                </>
              )}
              {reading && <More href="/practice/example" art={<BookSpot className="h-[52px] w-[52px]" />} title="Example passages" text={`${EXAMPLE_PASSAGES.length} short passages to try the gaps`} />}
            </ul>
          </section>
        )}

        {!open && <ComingSoon progress={progress} graded={graded?.length ?? 0} />}
      </div>
    </PondPage>
  );
}

/** Reading by level: the three levels, how far each one is, and the next passage. */
function ReadingCard({ graded, solved, level, onLevel }: { graded: DetItem[] | null; solved: Set<number>; level: remote.ReadLevel; onLevel: (l: remote.ReadLevel) => void }) {
  if (graded === null) return <section className="h-[230px] animate-pulse rounded-3xl bg-soft/60" aria-busy="true" aria-label="Reading by level" />;
  if (!graded.length) return null;
  const list = graded.filter((p) => p.cefr === level);
  const finished = list.filter((p) => solved.has(p.id)).length;
  const next = list.find((p) => !solved.has(p.id));
  return (
    <section data-tour="pc-read" data-perch aria-labelledby="read-title">
      <h2 id="read-title" className={POND_H2}>
        Read and fill the gaps
      </h2>
      <p className="mt-1 text-[16px] text-mute">Every gap is an Oxford word of your level.</p>

      <div role="tablist" aria-label="Level" className="mt-5 grid grid-cols-3 gap-2 sm:max-w-[620px] sm:gap-3">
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
              className={`tap press flex min-h-[84px] flex-col justify-between rounded-2xl px-3.5 py-3 text-left transition-colors ${on ? "bg-co text-white" : "bg-soft text-ink hover:bg-line"}`}
            >
              <span className="flex w-full items-baseline justify-between gap-1">
                <b className="font-show text-[24px] leading-none">{l}</b>
                <span className={`text-[14px] tabular-nums ${on ? "text-white" : "text-mute"}`}>
                  {n}/{all.length}
                </span>
              </span>
              <span className={`mt-1 hidden text-[14px] leading-tight sm:block ${on ? "text-white" : "text-mute"}`}>{LEVEL_NOTE[l]}</span>
              <span className={`mt-2 block h-2 w-full overflow-hidden rounded-full ${on ? "bg-white/30" : "bg-line"}`} aria-hidden="true">
                <span className={`block h-full rounded-full ${on ? "bg-hl" : "bg-co"}`} style={{ width: `${all.length ? Math.round((n / all.length) * 100) : 0}%` }} />
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-6 flex flex-col gap-4 sm:max-w-[620px] sm:flex-row sm:items-center">
        {next ? (
          <>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] text-mute">{finished ? "Next for you" : "Start here"}</span>
              <b className="mt-0.5 block font-show text-[21px] leading-tight">{next.title}</b>
            </span>
            <Link href={`/practice/read-complete?id=${next.id}`} className="press inline-flex min-h-[54px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-hl px-6 font-show text-[18px] font-bold text-[#15171e] hover:bg-[#dcf53f]">
              {finished ? "Go on reading" : "Start reading"} <Icon name="arrow" size={20} />
            </Link>
          </>
        ) : (
          <span className="flex-1 text-[17px] font-semibold">You finished every {level} passage. Try the next level!</span>
        )}
      </div>
      <Link href="/practice/levels" className="tap mt-3 inline-flex min-h-[44px] items-center gap-1.5 text-[16px] font-semibold text-co hover:underline">
        See all {list.length} {level} passages <Icon name="arrow" size={16} />
      </Link>
    </section>
  );
}

function More({ href, art, title, text }: { href: string; art: React.ReactNode; title: string; text: string }) {
  return (
    <li className="border-t border-line">
      <Link href={href} className="tap group flex min-h-[92px] items-center gap-4 rounded-xl py-2">
        <span className="grid h-[68px] w-[76px] shrink-0 place-items-center rounded-2xl bg-soft">{art}</span>
        <span className="min-w-0 flex-1">
          <b className="block font-show text-[19px] leading-snug group-hover:underline">{title}</b>
          <span className="block text-[15px] leading-snug text-mute">{text}</span>
        </span>
        <Icon name="arrow" size={20} className="text-co transition-transform group-hover:translate-x-0.5" />
      </Link>
    </li>
  );
}

/** What is still being written: the daily listening and reading sets. */
function ComingSoon({ progress, graded }: { progress: remote.PracticeProgress | null; graded: number }) {
  // The server counts every passage; the graded ones are already open above.
  const passages = useCountUp(Math.max(0, (progress?.passages ?? 0) - graded));
  const sentences = useCountUp(progress?.sentences ?? 0);
  const written = progress ? [passages > 0 && `${passages} passages`, sentences > 0 && `${sentences} sentences`].filter(Boolean).join(" and ") : "";
  return (
    <section aria-labelledby="soon-title" data-perch className="flex items-center gap-4 border-t border-line pt-6">
      <span className="grid h-[76px] w-[84px] shrink-0 place-items-center rounded-2xl bg-soft" aria-hidden="true">
        <Art art={BOTTLE} box={[-34, -56, 80, 104]} s={0.6} />
      </span>
      <div className="min-w-0">
        <h2 id="soon-title" className={POND_H2}>
          Coming soon
        </h2>
        <p className="mt-0.5 text-[16px] leading-snug text-mute">Daily listening and reading. We are writing it now{written ? `: ${written} so far` : ""}.</p>
      </div>
    </section>
  );
}
