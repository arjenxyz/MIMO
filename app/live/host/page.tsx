"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import {
  CHOICE_STYLE,
  LIVE_CURRENT,
  LIVE_LAST,
  LIVE_MAX_PLAYERS,
  createRoom,
  hostAction,
  hostAway,
  secs,
  secondsLeft,
  useLiveRoom,
  type HostAction,
  type LiveView,
} from "@/lib/live/client";
import { Icon } from "../../ui/Icon";
import { Marker, Squiggle } from "../../ui/Scribble";
import { Mark } from "../../ui/Mark";
import { openTestRoom } from "../../dev/modules/TestRoom";

export default function LiveHostPage() {
  return (
    <Suspense fallback={null}>
      <LiveHost />
    </Suspense>
  );
}

/** The board: the room code and QR, the questions, the answers and the scores, big enough for a classroom. */
function LiveHost() {
  const room = useSearchParams().get("room");
  const [key, setKey] = useState<string | null>(null);
  useEffect(() => {
    if (!room) return;
    let k: string | null = null;
    try {
      k = sessionStorage.getItem(`mimo.live.host.${room}`);
    } catch {
      // No storage: use the key from the address.
    }
    k ??= window.location.hash.slice(1) || null;
    if (k) {
      try {
        sessionStorage.setItem(`mimo.live.host.${room}`, k);
      } catch {
        // Fine without it.
      }
      // Keep the key out of the address bar, which the class can see.
      history.replaceState(null, "", `/live/host?room=${room}`);
    }
    setKey(k);
  }, [room]);

  const { view, setView, ping, clock } = useLiveRoom(key ? room : null, undefined, 1500, key ?? undefined);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const revealed = useRef(-1);
  const router = useRouter();

  // A running game can be found again from the live game home; a finished one can't.
  useEffect(() => {
    if (!room || view === undefined) return;
    try {
      if (view && view.state !== "done") sessionStorage.setItem(LIVE_CURRENT, room);
      else if (sessionStorage.getItem(LIVE_CURRENT) === room) sessionStorage.removeItem(LIVE_CURRENT);
    } catch {
      // Nothing saved.
    }
  }, [view, room]);

  // When this screen goes (tab closed, reload, another page), the game ends for everyone
  // unless it comes back within a few seconds.
  const running = !!view && view.state !== "done";
  useEffect(() => {
    if (!room || !key || !running) return;
    const away = () => hostAway(room, key);
    window.addEventListener("pagehide", away);
    return () => {
      window.removeEventListener("pagehide", away);
      away();
    };
  }, [room, key, running]);

  const exit = useCallback(() => {
    if (!view || view.state === "done") router.push("/live");
    else setLeaving(true);
  }, [view, router]);

  // Esc opens the way out (and closes it again).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.fullscreenElement) return;
      if (leaving) setLeaving(false);
      else exit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [leaving, exit]);

  useEffect(() => {
    const t = setInterval(() => setNow(clock()), 250);
    return () => clearInterval(t);
  }, [clock]);

  async function act(action: HostAction, player?: string) {
    if (!room || !key) return;
    setBusy(true);
    try {
      const v = await hostAction(room, key, action, player);
      setView(v);
      ping();
    } catch {
      // The next refresh shows where things stand.
    } finally {
      setBusy(false);
    }
  }

  // Time is up, or everyone answered: show the answer.
  useEffect(() => {
    if (!view || view.state !== "question" || revealed.current === view.index) return;
    const everyone = view.players.length > 0 && view.answered >= view.players.length;
    if (secondsLeft(view, now) <= 0 || everyone) {
      revealed.current = view.index;
      void act("reveal");
    }
    // act only reads refs and the room.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, now]);

  if (!room || (key === null && view === undefined))
    return (
      <Centered>
        <p className="font-hand text-[26px] text-mute">This game can only be run from the screen that opened it.</p>
        <Link href="/live" className="btn btn-primary mt-6">
          Open a new game
        </Link>
      </Centered>
    );
  if (view === undefined)
    return (
      <Centered>
        <p className="font-hand text-[26px] text-mute">opening the game…</p>
      </Centered>
    );
  if (view === null)
    return (
      <Centered>
        <p className="font-hand text-[26px] text-mute">This game is closed.</p>
        <Link href="/live" className="btn btn-primary mt-6">
          Open a new game
        </Link>
      </Centered>
    );

  return (
    <div lang="en" className="mx-auto flex min-h-[100dvh] max-w-[1280px] flex-col px-4 py-4 sm:px-8 sm:py-6">
      <TopBar view={view} busy={busy} onExit={exit} onEnd={() => void act("end")} onLock={() => void act(view.locked ? "unlock" : "lock")} />
      {view.state === "lobby" && <Lobby view={view} busy={busy} onStart={() => void act("start")} onKick={(id) => void act("kick", id)} />}
      {(view.state === "question" || view.state === "reveal") && view.question && (
        <QuestionBoard view={view} left={secondsLeft(view, now)} busy={busy} onReveal={() => void act("reveal")} onScores={() => void act("board")} />
      )}
      {view.state === "board" && <Scores view={view} busy={busy} onNext={() => void act("next")} onKick={(id) => void act("kick", id)} />}
      {view.state === "done" && <Podium view={view} />}
      {leaving && (
        <LeaveDialog
          onStay={() => setLeaving(false)}
          onEnd={async () => {
            setLeaving(false);
            await act("end");
          }}
        />
      )}
      {(view.banned?.length ?? 0) > 0 && view.state !== "done" && <Banned view={view} onUnban={(id) => void act("unban", id)} />}
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">{children}</div>;
}

function TopBar({ view, busy, onExit, onLock, onEnd }: { view: LiveView; busy: boolean; onExit: () => void; onLock: () => void; onEnd: () => void }) {
  const [full, setFull] = useState(false);
  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement);
    on();
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void document.documentElement.requestFullscreen?.().catch(() => {});
  };
  const btn = "tap min-h-[44px] rounded-xl border-2 border-line px-3 text-[15px] font-semibold hover:border-ink/50";
  return (
    <header className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={onExit} className={`${btn} inline-flex items-center gap-1.5`} title="Leave the board (Esc)">
        <Icon name="back" size={18} /> Exit
      </button>
      <button type="button" onClick={onExit} className="tap flex items-center gap-2 font-serif text-[24px] font-bold" aria-label="Leave the board">
        <Mark size={28} className="rounded-[8px]" /> mimo
      </button>
      <span className="-rotate-1 font-hand text-[22px] text-co">live game · {view.title}</span>
      <span className="flex-1" />
      {view.state !== "done" && (
        <>
          <span className="rounded-xl border-2 border-ink bg-hl px-3 py-1 text-[16px] font-bold tabular-nums">code {view.code}</span>
          <button
            type="button"
            onClick={onLock}
            disabled={busy}
            className={btn}
            title={view.locked ? "Let new players join again" : "Stop new players from joining"}
          >
            {view.locked ? "🔒 Room closed" : "Close the room"}
          </button>
          <button type="button" onClick={onEnd} disabled={busy} className={`${btn} hover:border-bad hover:text-bad`}>
            End game
          </button>
        </>
      )}
      <button type="button" onClick={toggleFull} className={btn} title={full ? "Leave full screen (Esc)" : "Fill the whole screen"}>
        {full ? "Exit full screen" : "Full screen"}
      </button>
    </header>
  );
}

/** Leaving the game screen in the middle of a game ends it for everyone, so it asks first. */
function LeaveDialog({ onStay, onEnd }: { onStay: () => void; onEnd: () => void }) {
  const stay = useRef<HTMLButtonElement>(null);
  useEffect(() => stay.current?.focus(), []);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" onClick={onStay}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="leave-title"
        className="pop w-full max-w-[460px] rounded-[26px] border-2 border-ink bg-paper p-6 shadow-[5px_6px_0_0_rgb(var(--ink)/0.9)]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="leave-title" className="headword text-[28px] leading-tight">
          End the game?
        </h2>
        <p className="mt-2 text-[16px] leading-relaxed text-mute">
          The game needs this screen. If you leave it, the game ends for everyone and the phones show why.
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <button type="button" onClick={onEnd} className="btn min-h-[50px] border-2 border-bad text-[16px] font-semibold text-bad hover:bg-badbg">
            End the game and show the winners
          </button>
          <button ref={stay} type="button" onClick={onStay} className="btn btn-primary min-h-[50px] text-[16px]">
            Stay in the game
          </button>
        </div>
      </div>
    </div>
  );
}

function Lobby({ view, busy, onStart, onKick }: { view: LiveView; busy: boolean; onStart: () => void; onKick: (id: string) => void }) {
  const [qr, setQr] = useState<string | null>(null);
  const [joinUrl, setJoinUrl] = useState("");
  useEffect(() => {
    const url = `${window.location.origin}/play?code=${view.code}`;
    setJoinUrl(`${window.location.host}/play`);
    QRCode.toDataURL(url, { margin: 1, width: 480, color: { dark: "#15171e", light: "#ffffff" } })
      .then(setQr)
      .catch(() => setQr(null));
  }, [view.code]);
  const many = view.players.length > 24;

  return (
    <main className="mt-6 grid flex-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section className="flex flex-col items-center rounded-[28px] border-2 border-ink bg-paper p-6 text-center shadow-[5px_6px_0_0_rgb(var(--ink)/0.9)]">
        <p className="-rotate-1 font-hand text-[30px] leading-none text-co">join on your phone</p>
        <p className="mt-2 text-[clamp(18px,2.2vw,26px)] font-semibold">{joinUrl}</p>
        <p className="mt-4 whitespace-nowrap font-mono text-[clamp(44px,6vw,88px)] font-bold leading-none tracking-[0.1em] tabular-nums">
          {view.code.slice(0, 3)} {view.code.slice(3)}
        </p>
        {qr && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={qr}
            alt={`QR code to join with code ${view.code}`}
            className="mt-5 aspect-square w-[min(300px,60vw)] -rotate-1 rounded-2xl border-2 border-ink"
          />
        )}
      </section>

      <section className="flex min-h-[320px] flex-col">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="headword text-[clamp(28px,3vw,40px)]">
            <Marker>{view.players.length}</Marker> {view.players.length === 1 ? "player" : "players"}
            <span className="ml-2 text-[0.55em] font-semibold text-mute">of {LIVE_MAX_PLAYERS}</span>
          </h2>
          <span className="font-hand text-[20px] text-mute">
            {view.players.length >= LIVE_MAX_PLAYERS ? "the room is full" : "tap × to remove a name"}
          </span>
        </div>
        <ul className={`mt-4 flex max-h-[56vh] flex-wrap content-start overflow-y-auto pb-2 ${many ? "gap-1.5" : "gap-2.5"}`}>
          {view.players.length === 0 && <li className="font-hand text-[24px] text-mute">waiting for players…</li>}
          {view.players.map((p, i) => (
            <li
              key={p.id}
              className={`pop flex items-center gap-1 rounded-2xl border-2 border-ink bg-paper font-bold ${
                many ? "py-0.5 pl-2.5 pr-0.5 text-[clamp(14px,1.3vw,17px)]" : "py-1.5 pl-3.5 pr-1 text-[clamp(17px,1.8vw,22px)]"
              } ${i % 2 ? "rotate-1" : "-rotate-1"}`}
            >
              {p.nick}
              <button
                type="button"
                onClick={() => onKick(p.id)}
                aria-label={`Remove ${p.nick}`}
                className={`tap grid place-items-center rounded-xl text-mute hover:bg-badbg hover:text-bad ${many ? "h-7 w-7" : "h-9 w-9"}`}
              >
                <Icon name="close" size={16} />
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          disabled={busy || view.players.length === 0}
          onClick={onStart}
          className="btn btn-primary cta-sheen press mt-auto min-h-[64px] w-full gap-2 text-[22px]"
        >
          Start the game <Icon name="arrow" size={24} />
        </button>
      </section>
    </main>
  );
}

function QuestionBoard({
  view,
  left,
  busy,
  onReveal,
  onScores,
}: {
  view: LiveView;
  left: number;
  busy: boolean;
  onReveal: () => void;
  onScores: () => void;
}) {
  const q = view.question!;
  const open = view.state === "reveal";
  const most = Math.max(1, ...(view.counts ?? [0]));
  const frac = view.seconds ? left / view.seconds : 0;
  return (
    <main className="mt-4 flex flex-1 flex-col">
      <div className="flex items-center justify-between gap-4">
        <p className="-rotate-1 font-hand text-[26px] text-co">
          question {view.index + 1} of {view.total}
        </p>
        <p className="text-[18px] font-semibold text-mute">
          {view.answered} / {view.players.length} answered
        </p>
      </div>

      <div className="mt-3 flex items-center gap-5 rounded-[28px] border-2 border-ink bg-paper px-6 py-5 shadow-[5px_6px_0_0_rgb(var(--ink)/0.9)] sm:py-8">
        <div className="min-w-0 flex-1">
          <p className="text-[clamp(16px,1.6vw,20px)] text-mute">What does this word mean?</p>
          <h1 className="headword break-words text-[clamp(44px,7vw,96px)] leading-[1.05]">{q.p}</h1>
        </div>
        {!open ? (
          <div
            className="relative grid h-[clamp(84px,10vw,128px)] w-[clamp(84px,10vw,128px)] shrink-0 place-items-center"
            aria-label={`${Math.ceil(left)} seconds left`}
          >
            <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
              <circle cx="50" cy="50" r="44" fill="none" strokeWidth="9" className="stroke-line" />
              <circle
                cx="50"
                cy="50"
                r="44"
                fill="none"
                strokeWidth="9"
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray="1"
                strokeDashoffset={1 - frac}
                className={`transition-[stroke-dashoffset] duration-300 ${left <= 5 ? "stroke-bad" : "stroke-co"}`}
              />
            </svg>
            <span className={`font-serif text-[clamp(32px,4vw,52px)] font-bold tabular-nums ${left <= 5 ? "text-bad" : ""}`}>{Math.ceil(left)}</span>
          </div>
        ) : (
          <span className="mm-pop shrink-0 -rotate-3 rounded-2xl border-2 border-ink bg-hl px-4 py-2 font-hand text-[28px]">answer!</span>
        )}
      </div>

      <div className="mt-5 grid flex-1 gap-3 sm:grid-cols-2">
        {q.o.map((opt, i) => {
          const st = CHOICE_STYLE[i];
          const right = open && q.a === i;
          const n = view.counts?.[i] ?? 0;
          return (
            <div
              key={i}
              className={`relative flex min-h-[clamp(76px,10vh,120px)] items-center gap-4 overflow-hidden rounded-[24px] border-2 border-ink px-5 transition-opacity duration-300 ${st.bg} ${
                open && !right ? "opacity-40" : ""
              } ${right ? "shadow-[5px_6px_0_0_rgb(var(--ink)/0.9)]" : ""}`}
            >
              {open && (
                <span
                  className="absolute inset-y-0 left-0 bg-ink/15 transition-[width] duration-700"
                  style={{ width: `${(n / most) * 100}%` }}
                  aria-hidden="true"
                />
              )}
              <span className="relative text-[clamp(26px,3vw,40px)]" aria-hidden="true">
                {st.shape}
              </span>
              <span lang="tr" className="relative min-w-0 flex-1 text-[clamp(22px,2.8vw,38px)] font-bold leading-tight">
                {opt}
              </span>
              {open && (
                <span className="relative flex items-center gap-2 text-[clamp(20px,2.4vw,30px)] font-bold tabular-nums">
                  {right && (
                    <span className="mm-pop grid h-11 w-11 place-items-center rounded-full border-2 border-current bg-paper text-ink">✓</span>
                  )}
                  {n}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-end gap-4">
        {open && <Fastest view={view} />}
        <span className="flex-1" />
        {open ? (
          <button type="button" disabled={busy} onClick={onScores} className="btn btn-primary press min-h-[60px] gap-2 px-8 text-[20px]">
            Scores <Icon name="arrow" size={22} />
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={onReveal}
            className="tap min-h-[48px] rounded-xl border-2 border-line px-5 text-[16px] font-semibold text-mute hover:border-ink/50 hover:text-ink"
          >
            Show the answer now
          </button>
        )}
      </div>
    </main>
  );
}

function Scores({ view, busy, onNext, onKick }: { view: LiveView; busy: boolean; onNext: () => void; onKick: (id: string) => void }) {
  const top = view.players.slice(0, 5);
  const max = Math.max(1, ...top.map((p) => p.score));
  const last = view.index + 1 >= view.total;
  return (
    <main className="mx-auto mt-6 flex w-full max-w-[900px] flex-1 flex-col">
      <h1 className="headword text-center text-[clamp(36px,5vw,64px)]">
        <Squiggle delay={300}>Top 5</Squiggle>
      </h1>
      <ol className="stagger mt-8 flex flex-col gap-3">
        {top.map((p, i) => (
          <li
            key={p.id}
            className="flex items-center gap-4 rounded-[22px] border-2 border-ink bg-paper px-4 py-3 shadow-[4px_5px_0_0_rgb(var(--ink)/0.9)]"
          >
            <span
              className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl border-2 border-ink text-[22px] font-bold ${["bg-hl", "bg-co/20", "bg-bad/20", "bg-soft", "bg-soft"][i]}`}
            >
              {i + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[clamp(20px,2.4vw,30px)] font-bold">{p.nick}</span>
              <span className="mt-1 block h-3 overflow-hidden rounded-full bg-soft">
                <span className="block h-full rounded-full bg-co transition-[width] duration-700" style={{ width: `${(p.score / max) * 100}%` }} />
              </span>
            </span>
            <span className="font-serif text-[clamp(24px,3vw,38px)] font-bold tabular-nums">{p.score}</span>
            <button
              type="button"
              onClick={() => onKick(p.id)}
              aria-label={`Remove ${p.nick}`}
              className="tap grid h-10 w-10 place-items-center rounded-xl text-mute hover:bg-badbg hover:text-bad"
            >
              <Icon name="close" size={16} />
            </button>
          </li>
        ))}
      </ol>
      <div className="mt-6 flex justify-center empty:hidden">
        <Fastest view={view} />
      </div>
      <button type="button" disabled={busy} onClick={onNext} className="btn btn-primary cta-sheen press mt-6 min-h-[64px] w-full gap-2 text-[22px]">
        {last ? "See the winners" : "Next question"} <Icon name="arrow" size={24} />
      </button>
    </main>
  );
}

function Podium({ view }: { view: LiveView }) {
  const [a, b, c] = view.players;
  const steps = [
    { p: b, place: 2, h: "h-[120px]", tint: "bg-co/20" },
    { p: a, place: 1, h: "h-[170px]", tint: "bg-hl" },
    { p: c, place: 3, h: "h-[90px]", tint: "bg-bad/20" },
  ];
  return (
    <main className="mx-auto mt-6 flex w-full max-w-[900px] flex-1 flex-col items-center">
      <p className="mm-write -rotate-1 font-hand text-[30px] text-co">game over</p>
      <h1 className="headword mt-1 text-center text-[clamp(40px,6vw,72px)]">
        <Marker delay={300}>Well done!</Marker>
      </h1>
      <div className="mt-10 grid w-full max-w-[640px] grid-cols-3 items-end gap-3">
        {steps.map((s) => (
          <div key={s.place} className="flex flex-col items-center">
            {s.p && (
              <>
                <span className="max-w-full truncate text-center text-[clamp(18px,2.4vw,28px)] font-bold">{s.p.nick}</span>
                <span className="text-[16px] tabular-nums text-mute">{s.p.score}</span>
              </>
            )}
            <div className={`mt-2 grid w-full place-items-center rounded-t-[22px] border-2 border-b-0 border-ink ${s.h} ${s.tint}`}>
              <span className="font-serif text-[clamp(36px,5vw,60px)] font-bold">{s.place}</span>
            </div>
          </div>
        ))}
      </div>
      {view.players.length > 3 && (
        <ol start={4} className="mt-8 w-full max-w-[640px] divide-y divide-line overflow-hidden rounded-[22px] border-2 border-line">
          {view.players.slice(3, 20).map((p, i) => (
            <li key={p.id} className="flex items-center gap-3 px-4 py-2.5 text-[18px]">
              <span className="w-8 tabular-nums text-mute">{i + 4}</span>
              <span className="min-w-0 flex-1 truncate font-semibold">{p.nick}</span>
              <span className="tabular-nums">{p.score}</span>
            </li>
          ))}
        </ol>
      )}
      {(view.speedy?.length ?? 0) > 0 && (
        <section className="mt-8 w-full max-w-[640px] rounded-[22px] border-2 border-ink bg-hl/40 p-4" aria-labelledby="speedy-title">
          <h2 id="speedy-title" className="-rotate-1 font-hand text-[26px] font-semibold text-co">
            ⚡ fastest hands
          </h2>
          <ol className="mt-2 flex flex-col gap-1.5">
            {view.speedy!.map((p, i) => (
              <li key={p.nick} className="flex items-center gap-3 text-[18px]">
                <span className="w-6 font-bold tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{p.nick}</span>
                <span className="text-[15px] text-mute">{p.right} right · average time</span>
                <span className="font-bold tabular-nums">{secs(p.ms)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      <PlayAgain />
    </main>
  );
}

function Banned({ view, onUnban }: { view: LiveView; onUnban: (id: string) => void }) {
  return (
    <aside className="mt-6 rounded-[22px] border-2 border-dashed border-bad/50 bg-badbg/40 p-4">
      <p className="font-hand text-[21px] text-bad">removed from this game</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {view.banned!.map((p) => (
          <li key={p.id} className="flex items-center gap-2 rounded-xl border-2 border-line bg-paper py-1 pl-3 pr-1 text-[16px] font-semibold">
            <span className="line-through decoration-bad/60">{p.nick}</span>
            <button
              type="button"
              onClick={() => onUnban(p.id)}
              className="tap min-h-[36px] rounded-lg px-2 text-[14px] font-semibold text-co hover:bg-co/10"
            >
              Let back in
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}

/** The three quickest right answers to the question on the board. */
function Fastest({ view }: { view: LiveView }) {
  const list = view.fastest ?? [];
  if (!list.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Fastest right answers">
      <span className="-rotate-2 font-hand text-[24px] font-semibold text-co">⚡ fastest</span>
      {list.map((f, i) => (
        <span
          key={f.nick}
          className={`mm-pop flex items-center gap-2 rounded-xl border-2 border-ink px-3 py-1 text-[clamp(15px,1.5vw,19px)] font-bold ${i === 0 ? "bg-hl" : "bg-paper"}`}
          style={{ animationDelay: `${i * 120}ms` }}
        >
          {f.nick}
          <span className="font-semibold tabular-nums text-mute">{secs(f.ms)}</span>
        </span>
      ))}
    </div>
  );
}

/** The end of a game: the same words once more (new order), a new game, or back to the live game home. */
function PlayAgain() {
  const router = useRouter();
  const [last, setLast] = useState<{ title: string; qs: { p: string; o: string[]; a: number }[]; seconds: number; test?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  useEffect(() => {
    try {
      const v = JSON.parse(sessionStorage.getItem(LIVE_LAST) ?? "null");
      if (v && Array.isArray(v.qs) && v.qs.length) setLast(v);
    } catch {
      // No "Play again".
    }
  }, []);

  async function again() {
    if (!last) return;
    setBusy(true);
    setErr(false);
    try {
      if (last.test) {
        // The test room starts fresh with new words and its bots.
        router.push(await openTestRoom());
        return;
      }
      const qs = [...last.qs].sort(() => Math.random() - 0.5);
      const r = await createRoom(last.title, qs, last.seconds);
      sessionStorage.setItem(`mimo.live.host.${r.room}`, r.key);
      router.push(`/live/host?room=${r.room}#${r.key}`);
    } catch {
      setErr(true);
      setBusy(false);
    }
  }

  return (
    <div className="mt-10 flex w-full max-w-[640px] flex-col gap-3 sm:flex-row">
      {last && (
        <button type="button" disabled={busy} onClick={() => void again()} className="btn btn-primary press min-h-[56px] flex-1 gap-2 text-[18px]">
          {busy ? "Opening…" : "Play again"} <Icon name="refresh" size={20} />
        </button>
      )}
      <Link
        href="/live/setup"
        className={`btn press min-h-[56px] flex-1 gap-2 text-[18px] ${last ? "btn-ghost border-2 border-ink" : "btn-primary"}`}
      >
        New game <Icon name="arrow" size={20} />
      </Link>
      {err && (
        <p className="text-bad sm:basis-full" role="alert">
          The game couldn’t start. Try again.
        </p>
      )}
    </div>
  );
}
