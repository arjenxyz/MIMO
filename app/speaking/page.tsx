"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "../ui/Icon";
import { Mark } from "../ui/Mark";
import { ConfirmModal, Modal, ModalHead } from "../ui/Modal";
import { SoundToggle } from "../live/parts";
import { playSfx, preloadSfx } from "@/lib/live/sound";
import { drawFor, fairIndex } from "@/lib/speaking/draw";
import { SPEAKING_QUESTIONS, SPEAKING_TOPICS, type SpeakingTopic } from "@/lib/speaking/questions";

/**
 * The speaking exam board. It runs only on the big screen: no names, no phones, no server.
 * Each speaker presses "Draw a question" themselves. The draw is fair (see lib/speaking/draw),
 * and a speaker never gets the same question twice; other speakers can.
 * Everything is kept on this device, so the exam goes on without internet once the page is open.
 */

type Speaker = { n: number; had: number[] };
type Exam = { speakers: Speaker[]; current: number | null; shown: number | null; ended?: boolean };
type Settings = { perSpeaker: number; seconds: number; topics: SpeakingTopic[] };

const EXAM_KEY = "mimo.speaking.exam";
const SETTINGS_KEY = "mimo.speaking.settings";
const EMPTY: Exam = { speakers: [], current: null, shown: null };
const DEFAULTS: Settings = { perSpeaker: 0, seconds: 0, topics: [] };
/** How long buttons stay locked after a step, so a double click counts once. */
const AFTER_MS = 900;
const BY_N = new Map(SPEAKING_QUESTIONS.map((q) => [q.n, q]));
const TOPIC_LABEL = new Map<string, string>(SPEAKING_TOPICS.map((t) => [t.key, t.label]));

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...(JSON.parse(raw) as T) } : fallback;
  } catch {
    return fallback;
  }
}
function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Kept for this page only.
  }
}

export default function SpeakingPage() {
  const [exam, setExam] = useState<Exam>(EMPTY);
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [ready, setReady] = useState(false);
  const [spinning, setSpinning] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [left, setLeft] = useState<number | null>(null);
  const [panel, setPanel] = useState<"settings" | "summary" | "reset" | "leave" | "end" | null>(null);
  const lock = useRef(false);
  const router = useRouter();

  useEffect(() => {
    setExam(load(EXAM_KEY, EMPTY));
    setSettings(load(SETTINGS_KEY, DEFAULTS));
    setReady(true);
    preloadSfx(["tick", "question", "time-up", "join"]);
    // Keep the page and its files on this device, so the exam goes on without internet.
    if ("serviceWorker" in navigator)
      navigator.serviceWorker
        .register("/speaking-sw.js", { scope: "/speaking" })
        .then(() => navigator.serviceWorker.ready)
        .then((reg) => {
          const keep = performance.getEntriesByType("resource").map((e) => e.name);
          reg.active?.postMessage({ keep });
        })
        .catch(() => {});
  }, []);
  useEffect(() => {
    if (ready) save(EXAM_KEY, exam);
  }, [exam, ready]);
  useEffect(() => {
    if (ready) save(SETTINGS_KEY, settings);
  }, [settings, ready]);

  const pool = useMemo(() => {
    const on = new Set(settings.topics);
    return SPEAKING_QUESTIONS.filter((q) => on.size === 0 || on.has(q.t)).map((q) => q.n);
  }, [settings.topics]);

  const speaker = exam.current !== null ? exam.speakers[exam.current] : null;
  const asked = speaker?.had.length ?? 0;
  const atLimit = settings.perSpeaker > 0 && asked >= settings.perSpeaker;
  const noneLeft = !!speaker && pool.every((n) => speaker.had.includes(n));
  const canDraw = !!speaker && !atLimit && !noneLeft && !spinning && !locked;

  /** Locks every button for a moment, so a double click or a double press counts once. */
  const hold = (ms: number) => {
    lock.current = true;
    setLocked(true);
    setTimeout(() => {
      lock.current = false;
      setLocked(false);
    }, ms);
  };

  const nextSpeaker = useCallback(() => {
    if (lock.current) return;
    hold(AFTER_MS);
    playSfx("join", 0.7);
    setLeft(null);
    setExam((e) => ({ speakers: [...e.speakers, { n: e.speakers.length + 1, had: [] }], current: e.speakers.length, shown: null }));
  }, []);

  const draw = useCallback(() => {
    if (lock.current || !speaker || atLimit) return;
    const pick = drawFor(pool, speaker.had);
    if (pick === null) return;
    lock.current = true;
    setLocked(true);
    setLeft(null);
    // The question is already chosen; the spin only shows other questions flying past.
    let step = 0;
    const steps = 14;
    const spin = () => {
      const fake = SPEAKING_QUESTIONS[fairIndex(SPEAKING_QUESTIONS.length)].q;
      setSpinning(fake);
      playSfx("tick", 0.45);
      step++;
      if (step < steps) setTimeout(spin, 50 + step * step * 0.7);
      else
        setTimeout(() => {
          setSpinning(null);
          playSfx("question", 0.8);
          setExam((e) => {
            if (e.current === null) return e;
            const speakers = e.speakers.map((s, i) => (i === e.current ? { ...s, had: [...s.had, pick] } : s));
            return { ...e, speakers, shown: pick };
          });
          if (settings.seconds > 0) setLeft(settings.seconds);
          setTimeout(() => {
            lock.current = false;
            setLocked(false);
          }, AFTER_MS);
        }, 120);
    };
    spin();
  }, [speaker, atLimit, pool, settings.seconds]);

  // The speaking time counts down, with ticks in the last five seconds.
  useEffect(() => {
    if (left === null || left <= 0) return;
    const t = setTimeout(() => {
      const next = left - 1;
      if (next > 0 && next <= 5) playSfx("tick", 0.6);
      if (next === 0) playSfx("time-up", 0.85);
      setLeft(next);
    }, 1000);
    return () => clearTimeout(t);
  }, [left]);

  // Space, Enter, Page Down and the right arrow (a presenter remote sends these) do the main step.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (panel || exam.ended || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const main = [" ", "Enter", "PageDown", "ArrowRight"].includes(e.key);
      if (!main && e.key.toLowerCase() !== "n") return;
      e.preventDefault();
      if (e.repeat || lock.current) return;
      if (e.key.toLowerCase() === "n" || !speaker || ((atLimit || noneLeft) && exam.shown !== null)) nextSpeaker();
      else draw();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panel, speaker, atLimit, noneLeft, exam.shown, exam.ended, nextSpeaker, draw]);

  const question = exam.shown !== null ? BY_N.get(exam.shown) : null;
  const total = exam.speakers.reduce((a, s) => a + s.had.length, 0);
  const running = exam.speakers.length > 0 && !exam.ended;

  const leave = () => (running ? setPanel("leave") : router.push("/"));
  const newExam = () => {
    setExam(EMPTY);
    setLeft(null);
    setPanel(null);
  };
  const endExam = () => {
    setExam((e) => ({ ...e, current: null, shown: null, ended: true }));
    setLeft(null);
    setPanel(null);
  };

  if (!ready) return null;

  return (
    <div lang="en" className="mx-auto flex min-h-[100dvh] max-w-[1400px] flex-col px-4 py-4 sm:px-8 sm:py-6 print:hidden">
      <header className="flex items-center gap-2">
        <button
          type="button"
          onClick={leave}
          aria-label="Leave the speaking exam"
          className="tap -ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-xl text-mute hover:bg-soft hover:text-ink"
        >
          <Icon name="back" size={22} />
        </button>
        <span className="flex min-w-0 items-center gap-2 pr-2">
          <Mark size={26} className="shrink-0 rounded-[7px]" />
          <span className={`truncate -rotate-1 font-hand text-[21px] text-co ${running ? "hidden sm:inline" : ""}`}>speaking exam</span>
        </span>
        <span className="flex-1" />
        {running && (
          <button
            type="button"
            onClick={() => setPanel("end")}
            className="tap inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border-2 border-ink bg-paper px-3 text-[14.5px] font-semibold text-ink shadow-[2px_2px_0_rgb(var(--ink))] hover:bg-hl"
          >
            <Icon name="flag" size={17} />
            <span>
              End<span className="hidden sm:inline"> exam</span>
            </span>
          </button>
        )}
        {running && (
          <button
            type="button"
            onClick={() => setPanel("summary")}
            className="tap inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-[14.5px] font-semibold text-mute hover:bg-soft hover:text-ink"
          >
            <Icon name="grid" size={18} /> <span className="hidden sm:inline">Summary</span>
          </button>
        )}
        <SoundToggle />
        <button
          type="button"
          onClick={() => setPanel("settings")}
          aria-label="Exam settings"
          className="tap grid h-10 w-10 place-items-center rounded-xl text-mute hover:bg-soft hover:text-ink"
        >
          <Icon name="settings" size={21} />
        </button>
        <FullScreenButton />
      </header>

      <main className="flex flex-1 flex-col items-center justify-center py-6 text-center">
        {exam.ended && (
          <div className="rise flex w-full max-w-[720px] flex-col items-center">
            <p className="-rotate-1 font-hand text-[clamp(24px,3vw,36px)] text-co">well done, everyone ✦</p>
            <h1 className="headword mt-2 text-[clamp(40px,6vw,84px)] leading-none">Exam finished</h1>
            <p className="mt-3 text-[clamp(16px,1.6vw,21px)] text-mute">
              {exam.speakers.length} {exam.speakers.length === 1 ? "speaker" : "speakers"} · {total} {total === 1 ? "question" : "questions"}
            </p>
            <div className="mt-6 w-full">
              <SummaryList exam={exam} />
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button type="button" onClick={newExam} className="btn btn-primary press min-h-[56px] px-6 text-[18px]">
                <Icon name="refresh" size={20} /> New exam
              </button>
              <button type="button" onClick={() => window.print()} className="btn btn-ghost press min-h-[56px] px-6 text-[18px]">
                <Icon name="download" size={20} /> Print
              </button>
              <button type="button" onClick={() => router.push("/")} className="btn btn-ghost press min-h-[56px] px-6 text-[18px]">
                <Icon name="back" size={20} /> Leave
              </button>
            </div>
            <PrintSheet exam={exam} />
          </div>
        )}

        {!speaker && !exam.ended && (
          <div className="rise flex flex-col items-center">
            <p className="-rotate-1 font-hand text-[clamp(24px,3vw,36px)] text-co">ready when you are</p>
            <h1 className="headword mt-2 text-[clamp(44px,7vw,96px)] leading-none">Speaking exam</h1>
            <p className="mt-4 max-w-[34ch] text-[clamp(16px,1.6vw,21px)] text-mute">
              The next speaker comes to the board and draws a question. Every draw is fair, and nobody gets the same question twice.
            </p>
            <BigButton onClick={nextSpeaker} disabled={locked}>
              {exam.speakers.length ? `Speaker ${exam.speakers.length + 1}` : "First speaker"} <Icon name="arrow" size={26} />
            </BigButton>
          </div>
        )}

        {speaker && (spinning || question === null || question === undefined) && (
          <div className="flex w-full flex-col items-center">
            <p className="-rotate-1 font-hand text-[clamp(26px,3vw,40px)] text-co">speaker {speaker.n}</p>
            {spinning ? (
              <p aria-hidden="true" className="mt-6 min-h-[2.6em] max-w-[22ch] font-serif text-[clamp(30px,4.6vw,64px)] font-bold leading-tight text-mute/70 blur-[1px]">
                {spinning}
              </p>
            ) : (
              <>
                <h1 className="headword mt-2 text-[clamp(40px,6vw,84px)] leading-none">Your turn!</h1>
                <p className="mt-3 text-[clamp(16px,1.6vw,21px)] text-mute">Press the button to draw your question.</p>
                <BigButton onClick={draw} disabled={!canDraw}>
                  Draw a question <Icon name="refresh" size={26} />
                </BigButton>
              </>
            )}
          </div>
        )}

        {speaker && question && !spinning && (
          <div className="flex w-full flex-col items-center">
            <p className="font-hand text-[clamp(22px,2.4vw,32px)] text-co">
              speaker {speaker.n} · question {asked}
              {settings.perSpeaker > 0 ? ` of ${settings.perSpeaker}` : ""}
            </p>
            <h1 key={question.n} className="word-in mt-4 max-w-[24ch] font-serif text-[clamp(38px,6.2vw,104px)] font-bold leading-[1.08] text-ink">
              {question.q}
            </h1>
            <p className="mt-3 text-[clamp(13px,1.2vw,16px)] text-mute">
              {TOPIC_LABEL.get(question.t)} · number {question.n} on the list
            </p>
            {left !== null && <Timer left={left} total={settings.seconds} />}
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              {!atLimit && !noneLeft && (
                <button type="button" onClick={draw} disabled={!canDraw} className="btn btn-ghost press min-h-[56px] px-6 text-[18px] disabled:opacity-50">
                  <Icon name="refresh" size={20} /> Another question
                </button>
              )}
              <button type="button" onClick={nextSpeaker} disabled={locked} className="btn btn-primary press min-h-[56px] px-6 text-[18px] disabled:opacity-50">
                Next speaker <Icon name="arrow" size={20} />
              </button>
            </div>
            {(atLimit || noneLeft) && (
              <p className="mt-3 text-mute">{atLimit ? `That’s ${settings.perSpeaker} questions for this speaker.` : "No new questions are left for this speaker."}</p>
            )}
          </div>
        )}
      </main>

      <footer className="hidden items-center justify-center gap-4 text-[13px] text-mute sm:flex">
        <span>
          {exam.speakers.length} {exam.speakers.length === 1 ? "speaker" : "speakers"} · {total} {total === 1 ? "question" : "questions"}
        </span>
        {!exam.ended && (
          <span>
            <Kbd>Space</Kbd> or remote: draw · <Kbd>N</Kbd> next speaker
          </span>
        )}
      </footer>

      {panel === "settings" && (
        <SettingsPanel
          settings={settings}
          onChange={setSettings}
          onClose={() => setPanel(null)}
          onReset={() => setPanel("reset")}
          canReset={exam.speakers.length > 0}
        />
      )}
      {panel === "summary" && <Summary exam={exam} onClose={() => setPanel(null)} />}
      {panel === "reset" && (
        <ConfirmModal
          title="Start a new exam?"
          text="The list of speakers and their questions is cleared from this screen."
          icon={<Icon name="refresh" size={24} />}
          confirm="Start a new exam"
          cancel="Keep this exam"
          onCancel={() => setPanel(null)}
          onConfirm={newExam}
        />
      )}
      {panel === "end" && (
        <ConfirmModal
          tone="plain"
          title="End the exam?"
          text="You see the summary of all speakers. Nobody can draw more questions."
          icon={<Icon name="flag" size={24} />}
          confirm="End exam"
          cancel="Keep going"
          onCancel={() => setPanel(null)}
          onConfirm={endExam}
        />
      )}
      {panel === "leave" && (
        <ConfirmModal
          tone="plain"
          title="Leave the exam?"
          text="The exam stays saved on this screen, so you can come back and go on."
          icon={<Icon name="back" size={24} />}
          confirm="Leave"
          cancel="Stay"
          onCancel={() => setPanel(null)}
          onConfirm={() => router.push("/")}
        />
      )}
    </div>
  );
}

function BigButton({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="press tap mt-8 inline-flex min-h-[88px] items-center gap-3 rounded-[26px] border-2 border-ink bg-hl px-10 text-[clamp(24px,2.6vw,36px)] font-bold shadow-[4px_5px_0_rgb(var(--ink)/0.9)] hover:-translate-y-0.5 disabled:opacity-60"
    >
      {children}
    </button>
  );
}

function Timer({ left, total }: { left: number; total: number }) {
  const done = left <= 0;
  const pct = total > 0 ? left / total : 0;
  return (
    <div className="mt-5 flex items-center gap-3" role="timer" aria-live="off">
      <svg viewBox="0 0 44 44" className="h-12 w-12 -rotate-90" aria-hidden="true">
        <circle cx="22" cy="22" r="19" fill="none" stroke="rgb(var(--line))" strokeWidth="4" />
        <circle
          cx="22"
          cy="22"
          r="19"
          fill="none"
          stroke={left <= 5 ? "rgb(var(--bad))" : "rgb(var(--co))"}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={`${pct * 119.4} 200`}
          style={{ transition: "stroke-dasharray 1s linear" }}
        />
      </svg>
      <span className={`font-serif text-[clamp(26px,2.6vw,36px)] font-bold tabular-nums ${done ? "text-bad" : left <= 5 ? "text-bad" : "text-ink"}`}>
        {done ? "Time!" : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}
      </span>
    </div>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded-md border border-line bg-soft px-1.5 py-0.5 font-sans text-[12px] text-ink">{children}</kbd>;
}

function FullScreenButton() {
  const [full, setFull] = useState(false);
  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  return (
    <button
      type="button"
      onClick={() => (document.fullscreenElement ? void document.exitFullscreen().catch(() => {}) : void document.documentElement.requestFullscreen?.().catch(() => {}))}
      aria-label={full ? "Exit full screen" : "Full screen"}
      className="tap grid h-10 w-10 place-items-center rounded-xl text-mute hover:bg-soft hover:text-ink"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        {full ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}
      </svg>
    </button>
  );
}

function SettingsPanel({
  settings,
  onChange,
  onClose,
  onReset,
  canReset,
}: {
  settings: Settings;
  onChange: (s: Settings) => void;
  onClose: () => void;
  onReset: () => void;
  canReset: boolean;
}) {
  const all = settings.topics.length === 0;
  const toggle = (k: SpeakingTopic) => {
    const on = new Set(all ? [] : settings.topics);
    if (on.has(k)) on.delete(k);
    else on.add(k);
    onChange({ ...settings, topics: on.size === SPEAKING_TOPICS.length ? [] : [...on] });
  };
  const count = all ? SPEAKING_QUESTIONS.length : SPEAKING_QUESTIONS.filter((q) => settings.topics.includes(q.t)).length;
  return (
    <Modal onClose={onClose} labelledBy="sp-settings" width={560}>
      <ModalHead id="sp-settings" title="Exam settings" onClose={onClose} note="Nothing here needs changing. The exam works as it is." />
      <div className="flex flex-col gap-5">
        <label className="flex flex-col gap-1.5">
          <span className="label">Questions for each speaker</span>
          <select className="input" value={settings.perSpeaker} onChange={(e) => onChange({ ...settings, perSpeaker: Number(e.target.value) })}>
            <option value={0}>No limit</option>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label">Speaking time</span>
          <select className="input" value={settings.seconds} onChange={(e) => onChange({ ...settings, seconds: Number(e.target.value) })}>
            <option value={0}>Off</option>
            <option value={30}>30 seconds</option>
            <option value={45}>45 seconds</option>
            <option value={60}>1 minute</option>
            <option value={90}>1.5 minutes</option>
            <option value={120}>2 minutes</option>
          </select>
        </label>
        <fieldset className="flex flex-col gap-2">
          <legend className="label mb-1.5">Topics · {count} questions</legend>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={all}
              onClick={() => onChange({ ...settings, topics: [] })}
              className={`tap rounded-full border-2 px-3 py-1.5 text-[14px] font-semibold ${all ? "border-ink bg-hl" : "border-line hover:border-ink/40"}`}
            >
              All topics
            </button>
            {SPEAKING_TOPICS.map((t) => {
              const on = !all && settings.topics.includes(t.key);
              return (
                <button
                  key={t.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(t.key)}
                  className={`tap rounded-full border-2 px-3 py-1.5 text-[14px] font-semibold ${on ? "border-ink bg-hl" : "border-line hover:border-ink/40"}`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </fieldset>
        {canReset && (
          <button type="button" onClick={onReset} className="btn btn-ghost self-start">
            <Icon name="refresh" size={18} /> Start a new exam
          </button>
        )}
      </div>
    </Modal>
  );
}

function Summary({ exam, onClose }: { exam: Exam; onClose: () => void }) {
  const total = exam.speakers.reduce((a, s) => a + s.had.length, 0);
  return (
    <>
      <Modal onClose={onClose} labelledBy="sp-summary" width={720}>
        <ModalHead
          id="sp-summary"
          title="Exam summary"
          onClose={onClose}
          note={`${exam.speakers.length} speakers · ${total} questions. No names are kept.`}
        />
        <SummaryList exam={exam} />
        <button type="button" onClick={() => window.print()} className="btn btn-primary mt-4 self-start">
          <Icon name="download" size={18} /> Print
        </button>
      </Modal>
      <PrintSheet exam={exam} />
    </>
  );
}

/** What the printer gets: the list alone, outside the page. */
function PrintSheet({ exam }: { exam: Exam }) {
  const total = exam.speakers.reduce((a, s) => a + s.had.length, 0);
  return createPortal(
    <div id="sp-print" className="hidden p-6 text-black print:block">
      <style>{"@media print { body > *:not(#sp-print) { display: none !important; } }"}</style>
      <h1 className="mb-1 text-[22px] font-bold">Speaking exam summary</h1>
      <p className="mb-4 text-[13px]">
        {new Date().toLocaleDateString()} · {exam.speakers.length} speakers · {total} questions · drawn at random, no question twice for the same speaker
      </p>
      <SummaryList exam={exam} />
    </div>,
    document.body,
  );
}

function SummaryList({ exam }: { exam: Exam }) {
  if (exam.speakers.length === 0) return <p className="text-mute">No speakers yet.</p>;
  return (
    <ol className="flex max-h-[55vh] flex-col divide-y divide-line overflow-auto rounded-2xl border border-line print:max-h-none print:overflow-visible">
      {exam.speakers.map((s) => (
        <li key={s.n} className="flex gap-3 px-3 py-2.5 text-left">
          <span className="w-[86px] shrink-0 font-semibold">Speaker {s.n}</span>
          {s.had.length === 0 ? (
            <span className="text-mute">no question</span>
          ) : (
            <ul className="flex min-w-0 flex-col gap-0.5">
              {s.had.map((n) => (
                <li key={n} className="text-[14.5px]">
                  <span className="tabular-nums text-mute">{n}.</span> {BY_N.get(n)?.q}
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}
