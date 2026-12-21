"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode";
import { Icon } from "../ui/Icon";
import { Mark } from "../ui/Mark";
import { ConfirmModal, Modal, ModalHead } from "../ui/Modal";
import { SoundToggle } from "../live/parts";
import { NameKeyboard, ScoreRow, average, type Score } from "./parts";
import { playSfx, preloadSfx } from "@/lib/live/sound";
import { drawFor, fairIndex } from "@/lib/speaking/draw";
import { BoardLink, pairCode, type RemoteCmd, type RemoteState, type ScoreScale } from "@/lib/speaking/link";
import { SPEAKING_QUESTIONS, SPEAKING_TOPICS, type SpeakingTopic } from "@/lib/speaking/questions";

/**
 * The speaking exam board. It runs on the big screen; a teacher's phone can be paired to run it.
 * Each speaker presses "Draw a question" themselves. The draw is fair (see lib/speaking/draw),
 * and a speaker never gets the same question twice; other speakers can.
 * Names and scores stay on this device and never go to the server. The exam goes on without
 * internet once the page is open; only the phone needs it.
 */

type Speaker = { n: number; had: number[]; name?: string; scores?: Record<string, Score> };
type Exam = { speakers: Speaker[]; current: number | null; shown: number | null; naming?: boolean };
type Settings = { perSpeaker: number; seconds: number; topics: SpeakingTopic[]; scale: ScoreScale };
type LinkStatus = "off" | "pairing" | "paired" | "expired";

const EXAM_KEY = "mimo.speaking.exam";
const SETTINGS_KEY = "mimo.speaking.settings";
const EMPTY: Exam = { speakers: [], current: null, shown: null };
const DEFAULTS: Settings = { perSpeaker: 0, seconds: 0, topics: [], scale: 5 };
/** How long buttons stay locked after a step, so a double click counts once. */
const AFTER_MS = 900;
const BY_N = new Map(SPEAKING_QUESTIONS.map((q) => [q.n, q]));
const TOPIC_LABEL = new Map<string, string>(SPEAKING_TOPICS.map((t) => [t.key, t.label]));
const PHONE_ORIGIN = "https://mimo.arjenofficial.com";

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
const label = (s: Speaker) => s.name?.trim() || `Speaker ${s.n}`;

export default function SpeakingPage() {
  const [exam, setExam] = useState<Exam>(EMPTY);
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [ready, setReady] = useState(false);
  const [spinning, setSpinning] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [left, setLeft] = useState<number | null>(null);
  const [panel, setPanel] = useState<"settings" | "summary" | "reset" | "phone" | null>(null);
  const [link, setLink] = useState<LinkStatus>("off");
  const [code, setCode] = useState<string | null>(null);
  const lock = useRef(false);
  const linkRef = useRef<BoardLink | null>(null);
  const cmdRef = useRef<(c: RemoteCmd) => void>(() => {});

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
        .then((reg) => reg.active?.postMessage({ keep: performance.getEntriesByType("resource").map((e) => e.name) }))
        .catch(() => {});
    const l = new BoardLink((c) => cmdRef.current(c), setLink);
    linkRef.current = l;
    void l.resume();
    return () => l.close();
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
  const canDraw = !!speaker && !exam.naming && !atLimit && !noneLeft && !spinning && !locked;
  const question = exam.shown !== null && !exam.naming ? BY_N.get(exam.shown) : undefined;
  const score = speaker && question ? (speaker.scores?.[question.n]?.v ?? null) : null;

  /** Locks every button for a moment, so a double click or a double press counts once. */
  const hold = (ms: number) => {
    lock.current = true;
    setLocked(true);
    setTimeout(() => {
      lock.current = false;
      setLocked(false);
    }, ms);
  };

  const startSpeaker = useCallback(() => {
    playSfx("join", 0.7);
    setLeft(null);
    setExam((e) => ({ speakers: [...e.speakers, { n: e.speakers.length + 1, had: [] }], current: e.speakers.length, shown: null }));
  }, []);

  /** "Next speaker": the one who spoke writes their name first, then the next one comes. */
  const nextSpeaker = useCallback(() => {
    if (lock.current || spinning) return;
    hold(AFTER_MS);
    if (speaker && speaker.had.length > 0 && !exam.naming) {
      setLeft(null);
      setExam((e) => ({ ...e, naming: true }));
    } else startSpeaker();
  }, [speaker, exam.naming, spinning, startSpeaker]);

  const finishName = useCallback(
    (name: string) => {
      if (lock.current) return;
      hold(AFTER_MS);
      setExam((e) => ({
        ...e,
        naming: false,
        speakers: e.speakers.map((s, i) => (i === e.current ? { ...s, name: name.trim().slice(0, 40) || undefined } : s)),
      }));
      startSpeaker();
    },
    [startSpeaker],
  );

  const draw = useCallback(() => {
    if (lock.current || !speaker || atLimit || exam.naming) return;
    const pick = drawFor(pool, speaker.had);
    if (pick === null) return;
    lock.current = true;
    setLocked(true);
    setLeft(null);
    // The question is already chosen; the spin only shows other questions flying past.
    let step = 0;
    const steps = 14;
    const spin = () => {
      setSpinning(SPEAKING_QUESTIONS[fairIndex(SPEAKING_QUESTIONS.length)].q);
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
  }, [speaker, atLimit, pool, settings.seconds, exam.naming]);

  const setScore = useCallback(
    (q: number, v: number | null) =>
      setExam((e) => ({
        ...e,
        speakers: e.speakers.map((s, i) => {
          if (i !== e.current || !s.had.includes(q)) return s;
          const scores = { ...(s.scores ?? {}) };
          if (v === null) delete scores[q];
          else scores[q] = { v, of: settings.scale };
          return { ...s, scores };
        }),
      })),
    [settings.scale],
  );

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

  // Tell the phone where the exam stands (no names).
  const remote: RemoteState = {
    step: !speaker ? "idle" : exam.naming ? "name" : spinning ? "spinning" : question ? "question" : "turn",
    speaker: speaker?.n ?? null,
    nextSpeaker: exam.speakers.length + 1,
    question: question ? { n: question.n, q: question.q } : null,
    asked,
    perSpeaker: settings.perSpeaker,
    canDraw: !!speaker && !exam.naming && !atLimit && !noneLeft,
    scale: settings.scale,
    score,
    seconds: settings.seconds,
    left,
  };
  const remoteJson = JSON.stringify(remote);
  useEffect(() => {
    if (link === "paired") void linkRef.current?.sendState(JSON.parse(remoteJson) as RemoteState);
  }, [remoteJson, link]);

  // What the phone can ask for. It goes through the same locks as the board's own buttons.
  cmdRef.current = (c: RemoteCmd) => {
    if (c.k === "speaker") {
      if (exam.naming) finishName("");
      else nextSpeaker();
    } else if (c.k === "draw") draw();
    else if (c.k === "skipName" && exam.naming) finishName("");
    else if (c.k === "score" && question && c.q === question.n) setScore(c.q, c.v);
    else if (c.k === "timer" && question && settings.seconds > 0) setLeft(c.on ? settings.seconds : null);
    else if (c.k === "leave") void linkRef.current?.disconnect();
    else if (c.k === "sync" && link === "paired") void linkRef.current?.sendState(JSON.parse(remoteJson) as RemoteState);
  };

  // Space, Enter, Page Down and the right arrow (a presenter remote sends these) do the main step.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (panel || exam.naming || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const main = [" ", "Enter", "PageDown", "ArrowRight"].includes(e.key);
      if (!main && e.key.toLowerCase() !== "n") return;
      e.preventDefault();
      if (e.repeat || lock.current) return;
      if (e.key.toLowerCase() === "n" || !speaker || ((atLimit || noneLeft) && exam.shown !== null)) nextSpeaker();
      else draw();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panel, exam.naming, speaker, atLimit, noneLeft, exam.shown, nextSpeaker, draw]);

  const openPhone = async () => {
    setPanel("phone");
    if (link === "paired") return;
    const c = pairCode();
    setCode(c);
    const ok = await linkRef.current?.startPairing(c);
    if (!ok) setLink("expired");
  };

  const spoken = exam.speakers.filter((s) => s.had.length > 0);
  const total = spoken.reduce((a, s) => a + s.had.length, 0);

  if (!ready) return null;

  return (
    <>
      <div lang="en" className="mx-auto flex min-h-[100dvh] max-w-[1400px] flex-col px-4 py-4 sm:px-8 sm:py-6 print:hidden">
        <header className="flex items-center gap-2">
          <Link href="/" aria-label="MIMO home" className="tap flex min-w-0 items-center gap-2 rounded-xl pr-2">
            <Mark size={26} className="shrink-0 rounded-[7px]" />
            <span className="truncate -rotate-1 font-hand text-[21px] text-co">speaking exam</span>
          </Link>
          <span className="flex-1" />
          <button
            type="button"
            onClick={() => void openPhone()}
            className={`tap inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-[14.5px] font-semibold hover:bg-soft ${link === "paired" ? "text-ok" : "text-mute hover:text-ink"}`}
          >
            <PhoneIcon /> <span className="hidden sm:inline">{link === "paired" ? "Phone connected" : "Use a phone"}</span>
          </button>
          {spoken.length > 0 && (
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
          {!speaker && (
            <div className="rise flex flex-col items-center">
              <p className="-rotate-1 font-hand text-[clamp(24px,3vw,36px)] text-co">ready when you are</p>
              <h1 className="headword mt-2 text-[clamp(44px,7vw,96px)] leading-none">Speaking exam</h1>
              <p className="mt-4 max-w-[34ch] text-[clamp(16px,1.6vw,21px)] text-mute">
                The next speaker comes to the board and draws a question. Every draw is fair, and nobody gets the same question twice.
              </p>
              <BigButton onClick={nextSpeaker} disabled={locked}>
                First speaker <Icon name="arrow" size={26} />
              </BigButton>
            </div>
          )}

          {speaker && exam.naming && <NameStep key={speaker.n} n={speaker.n} onDone={finishName} disabled={locked} />}

          {speaker && !exam.naming && (spinning || !question) && (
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
              {link !== "paired" && (
                <div className="mt-6">
                  <ScoreRow scale={settings.scale} value={score} onPick={(v) => setScore(question.n, v)} />
                </div>
              )}
            </div>
          )}
        </main>

        <footer className="hidden items-center justify-center gap-4 text-[13px] text-mute sm:flex">
          <span>
            {spoken.length} {spoken.length === 1 ? "speaker" : "speakers"} · {total} {total === 1 ? "question" : "questions"}
          </span>
          <span>
            <Kbd>Space</Kbd> or remote: draw · <Kbd>N</Kbd> next speaker
          </span>
        </footer>

        {panel === "settings" && (
          <SettingsPanel settings={settings} onChange={setSettings} onClose={() => setPanel(null)} onReset={() => setPanel("reset")} canReset={exam.speakers.length > 0} />
        )}
        {panel === "summary" && (
          <Summary
            speakers={spoken}
            scale={settings.scale}
            onRename={(n, name) =>
              setExam((e) => ({ ...e, speakers: e.speakers.map((s) => (s.n === n ? { ...s, name: name.slice(0, 40) || undefined } : s)) }))
            }
            onClose={() => setPanel(null)}
            onReset={() => setPanel("reset")}
          />
        )}
        {panel === "phone" && (
          <PhonePanel
            status={link}
            code={code}
            onNewCode={() => void openPhone()}
            onDisconnect={() => void linkRef.current?.disconnect()}
            onClose={() => {
              if (link !== "paired") {
                linkRef.current?.stopPairing();
                setLink("off");
              }
              setCode(null);
              setPanel(null);
            }}
          />
        )}
        {panel === "reset" && (
          <ConfirmModal
            title="Clear this exam?"
            text="All speakers, names and scores are deleted from this screen. Print or download the summary first if you need it."
            icon={<Icon name="trash" size={24} />}
            tone="danger"
            confirm="Clear the exam"
            cancel="Keep it"
            onCancel={() => setPanel(null)}
            onConfirm={() => {
              setExam(EMPTY);
              setLeft(null);
              setPanel(null);
            }}
          />
        )}
      </div>
      {panel === "summary" && <PrintSummary speakers={spoken} scale={settings.scale} />}
    </>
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

/** The speaker who just finished writes their name, or skips. */
function NameStep({ n, onDone, disabled }: { n: number; onDone: (name: string) => void; disabled: boolean }) {
  const [name, setName] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const type = (k: string) => {
    setName((v) => (k === "back" ? Array.from(v).slice(0, -1).join("") : (v + k).slice(0, 40)));
    input.current?.focus({ preventScroll: true });
  };
  return (
    <form
      className="rise flex w-full flex-col items-center"
      onSubmit={(e) => {
        e.preventDefault();
        onDone(name);
      }}
    >
      <p className="-rotate-1 font-hand text-[clamp(24px,2.8vw,38px)] text-co">well done, speaker {n}!</p>
      <h1 className="headword mt-1 text-[clamp(34px,4.6vw,64px)] leading-none">Write your name</h1>
      <input
        ref={input}
        value={name}
        onChange={(e) => setName(e.target.value.slice(0, 40))}
        aria-label="Your name"
        autoComplete="off"
        spellCheck={false}
        placeholder="Name Surname"
        className="mt-6 w-full max-w-[900px] rounded-[22px] border-2 border-ink bg-paper px-6 py-4 text-center font-serif text-[clamp(30px,4vw,56px)] font-bold outline-none placeholder:text-mute/40 focus:ring-4 focus:ring-co/20"
      />
      <div className="mt-5">
        <NameKeyboard onKey={type} />
      </div>
      <div className="mt-5 flex gap-3">
        <button type="button" onClick={() => onDone("")} disabled={disabled} className="btn btn-ghost press min-h-[56px] px-6 text-[18px]">
          Skip
        </button>
        <button type="submit" disabled={disabled || !name.trim()} className="btn btn-primary press min-h-[56px] px-8 text-[18px] disabled:opacity-50">
          Save <Icon name="check" size={20} />
        </button>
      </div>
    </form>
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
      <span className={`font-serif text-[clamp(26px,2.6vw,36px)] font-bold tabular-nums ${left <= 5 ? "text-bad" : "text-ink"}`}>
        {done ? "Time!" : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}
      </span>
    </div>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded-md border border-line bg-soft px-1.5 py-0.5 font-sans text-[12px] text-ink">{children}</kbd>;
}

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
      <path d="M10.5 18.5h3" />
    </svg>
  );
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

function PhonePanel({
  status,
  code,
  onNewCode,
  onDisconnect,
  onClose,
}: {
  status: LinkStatus;
  code: string | null;
  onNewCode: () => void;
  onDisconnect: () => void;
  onClose: () => void;
}) {
  const [qr, setQr] = useState<string | null>(null);
  const origin = typeof window !== "undefined" && !window.location.hostname.endsWith(".vercel.app") ? window.location.origin : PHONE_ORIGIN;
  useEffect(() => {
    setQr(null);
    if (!code || status !== "pairing") return;
    void QRCode.toDataURL(`${origin}/speaking/remote#${code}`, { margin: 1, width: 420, color: { dark: "#15171e", light: "#ffffff" } }).then(setQr);
  }, [code, status, origin]);
  return (
    <Modal onClose={onClose} labelledBy="sp-phone" width={520}>
      <ModalHead
        id="sp-phone"
        title={status === "paired" ? "A phone runs this exam" : "Run the exam from your phone"}
        onClose={onClose}
        note={
          status === "paired"
            ? "Only that phone can control this board. To use another phone, disconnect first."
            : "Scan the code with your phone. It works once: after your phone joins, nobody else can use it."
        }
      />
      {status === "paired" ? (
        <div className="flex flex-col gap-3">
          <p className="flex items-center gap-2 rounded-2xl bg-ok/10 px-4 py-3 font-semibold text-ok">
            <Icon name="check" size={20} /> Connected. Scores are given on the phone and are hidden here.
          </p>
          <button type="button" onClick={onDisconnect} className="btn btn-ghost self-start">
            <Icon name="close" size={18} /> Disconnect the phone
          </button>
        </div>
      ) : status === "pairing" && code ? (
        <div className="flex flex-col items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {qr ? <img src={qr} alt="QR code for the phone" className="h-[260px] w-[260px] rounded-xl border border-line" /> : <div className="h-[260px] w-[260px]" />}
          <p className="text-mute">
            or open <b className="text-ink">{new URL(origin).host}/speaking/remote</b> and type
          </p>
          <p className="font-mono text-[40px] font-bold tracking-[0.2em] tabular-nums">
            {code.slice(0, 3)} {code.slice(3)}
          </p>
          <p className="text-[13px] text-mute">The code stops working in 3 minutes.</p>
        </div>
      ) : (
        <div className="flex flex-col items-start gap-3">
          <p className="text-mute">{status === "expired" ? "That code has stopped working, or there is no internet right now." : "Make a code to connect your phone."}</p>
          <button type="button" onClick={onNewCode} className="btn btn-primary">
            Make a new code
          </button>
        </div>
      )}
    </Modal>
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
        <label className="flex flex-col gap-1.5">
          <span className="label">Score</span>
          <select className="input" value={settings.scale} onChange={(e) => onChange({ ...settings, scale: Number(e.target.value) as ScoreScale })}>
            <option value={5}>1 to 5</option>
            <option value={10}>1 to 10</option>
            <option value={100}>0 to 100</option>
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
          <button type="button" onClick={onReset} className="btn btn-ghost self-start text-bad">
            <Icon name="trash" size={18} /> Clear the exam
          </button>
        )}
      </div>
    </Modal>
  );
}

function scoresOf(s: Speaker) {
  return s.had.map((n) => s.scores?.[n]).filter((x): x is Score => !!x);
}
const fmt = (sc: Score | undefined) => (sc ? (sc.of === 100 ? `${sc.v}` : `${sc.v}/${sc.of}`) : "");

/** A file Excel opens with the right letters and columns. */
function downloadCsv(speakers: Speaker[], scale: ScoreScale) {
  const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const rows = [["Speaker", "Name", "No.", "Question", `Score (of ${scale})`, `Average (of ${scale})`]];
  for (const s of speakers) {
    const avg = average(scoresOf(s), scale);
    s.had.forEach((n, i) =>
      rows.push([String(s.n), s.name ?? "", String(n), BY_N.get(n)?.q ?? "", s.scores?.[n] ? String(s.scores[n].v) : "", i === 0 && avg !== null ? String(avg).replace(".", ",") : ""]),
    );
  }
  const text = "\ufeffsep=;\r\n" + rows.map((r) => r.map(cell).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `speaking-exam-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function Summary({
  speakers,
  scale,
  onRename,
  onClose,
  onReset,
}: {
  speakers: Speaker[];
  scale: ScoreScale;
  onRename: (n: number, name: string) => void;
  onClose: () => void;
  onReset: () => void;
}) {
  const total = speakers.reduce((a, s) => a + s.had.length, 0);
  return (
    <Modal onClose={onClose} labelledBy="sp-summary" width={820}>
      <ModalHead id="sp-summary" title="Exam summary" onClose={onClose} note={`${speakers.length} speakers · ${total} questions. Kept only on this screen.`} />
      <ol className="flex max-h-[55vh] flex-col divide-y divide-line overflow-auto rounded-2xl border border-line">
        {speakers.map((s) => {
          const avg = average(scoresOf(s), scale);
          return (
            <li key={s.n} className="flex flex-col gap-2 px-3 py-3 text-left sm:flex-row sm:gap-3">
              <div className="flex w-full shrink-0 flex-col gap-1 sm:w-[200px]">
                <span className="text-[12px] font-semibold text-mute">Speaker {s.n}</span>
                <input
                  className="input h-10 py-1 text-[15px] font-semibold"
                  value={s.name ?? ""}
                  placeholder="No name"
                  aria-label={`Name of speaker ${s.n}`}
                  onChange={(e) => onRename(s.n, e.target.value)}
                />
                {avg !== null && (
                  <span className="text-[13px] text-mute">
                    average <b className="text-ink">{avg}</b> of {scale}
                  </span>
                )}
              </div>
              <ul className="flex min-w-0 flex-1 flex-col gap-1">
                {s.had.map((n) => (
                  <li key={n} className="flex gap-2 text-[14.5px]">
                    <span className="w-8 shrink-0 tabular-nums text-mute">{n}.</span>
                    <span className="min-w-0 flex-1">{BY_N.get(n)?.q}</span>
                    <span className="w-12 shrink-0 text-right font-semibold tabular-nums">{fmt(s.scores?.[n]) || <span className="text-mute">–</span>}</span>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => window.print()} className="btn btn-primary">
          Print
        </button>
        <button type="button" onClick={() => downloadCsv(speakers, scale)} className="btn btn-ghost">
          <Icon name="download" size={18} /> Download for Excel
        </button>
        <span className="flex-1" />
        <button type="button" onClick={onReset} className="btn btn-ghost text-bad">
          <Icon name="trash" size={18} /> Clear the exam
        </button>
      </div>
    </Modal>
  );
}

/** What the printer gets: the list alone, outside the page. */
function PrintSummary({ speakers, scale }: { speakers: Speaker[]; scale: ScoreScale }) {
  const total = speakers.reduce((a, s) => a + s.had.length, 0);
  return createPortal(
    <div id="sp-print" className="hidden p-6 text-black print:block">
      <style>{"@media print { body > *:not(#sp-print) { display: none !important; } }"}</style>
      <h1 className="mb-1 text-[22px] font-bold">Speaking exam</h1>
      <p className="mb-4 text-[13px]">
        {new Date().toLocaleDateString()} · {speakers.length} speakers · {total} questions · questions drawn at random, never twice for the same speaker
      </p>
      <table className="w-full border-collapse text-[13px]">
        <tbody>
          {speakers.map((s) => {
            const avg = average(scoresOf(s), scale);
            return s.had.map((n, i) => (
              <tr key={`${s.n}-${n}`} className={i === 0 ? "border-t border-black/40" : ""}>
                <td className="py-1 pr-3 align-top font-semibold">{i === 0 ? label(s) : ""}</td>
                <td className="py-1 pr-2 align-top tabular-nums">{n}.</td>
                <td className="py-1 pr-3 align-top">{BY_N.get(n)?.q}</td>
                <td className="py-1 pr-3 text-right align-top tabular-nums">{fmt(s.scores?.[n])}</td>
                <td className="py-1 text-right align-top tabular-nums">{i === 0 && avg !== null ? `avg ${avg}` : ""}</td>
              </tr>
            ));
          })}
        </tbody>
      </table>
    </div>,
    document.body,
  );
}
