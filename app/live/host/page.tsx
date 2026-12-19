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
import { Marker } from "../../ui/Scribble";
import { Mark } from "../../ui/Mark";
import { openTestRoom } from "../../dev/modules/TestRoom";

/** How long the answer stays on the screen before the next question, in ms. */
const NEXT_AFTER = 6000;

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
  const [menu, setMenu] = useState(false);
  const [held, setHeld] = useState(false);
  const shownAt = useRef<{ index: number; at: number } | null>(null);
  const advanced = useRef(-1);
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

  // Esc opens the small menu (and closes whatever is open); Space holds the next question.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (document.fullscreenElement) return;
        if (leaving) setLeaving(false);
        else setMenu((m) => !m);
      } else if (e.key === " " && (view?.state === "reveal" || view?.state === "board") && !leaving && !menu) {
        e.preventDefault();
        setHeld((h) => !h);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [leaving, menu, view?.state]);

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

  // After the answer is shown, the next question comes by itself a few seconds later.
  const showing = !!view && (view.state === "reveal" || view.state === "board");
  if (showing && shownAt.current?.index !== view.index) shownAt.current = { index: view.index, at: Date.now() };
  const holdLeft = showing && shownAt.current ? Math.max(0, NEXT_AFTER - (Date.now() - shownAt.current.at)) : NEXT_AFTER;
  useEffect(() => {
    if (!view || !showing || held || busy || advanced.current === view.index) return;
    if (holdLeft <= 0) {
      advanced.current = view.index;
      void act("next");
    }
    // act only reads refs and the room.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, showing, held, busy, holdLeft]);
  useEffect(() => {
    if (!showing) setHeld(false);
  }, [showing]);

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
      <TopBar
        view={view}
        busy={busy}
        open={menu}
        setOpen={setMenu}
        onExit={exit}
        onEnd={() => void act("end")}
        onLock={() => void act(view.locked ? "unlock" : "lock")}
        onKick={(id) => void act("kick", id)}
        onUnban={(id) => void act("unban", id)}
      />
      {view.state === "lobby" && <Lobby view={view} busy={busy} onStart={() => void act("start")} onKick={(id) => void act("kick", id)} />}
      {(view.state === "question" || view.state === "reveal" || view.state === "board") && view.question && (
        <QuestionBoard
          view={view}
          left={secondsLeft(view, now)}
          busy={busy}
          next={holdLeft}
          held={held}
          onHold={() => setHeld((h) => !h)}
          onReveal={() => void act("reveal")}
        />
      )}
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
      {(view.banned?.length ?? 0) > 0 && view.state === "lobby" && <Banned view={view} onUnban={(id) => void act("unban", id)} />}
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">{children}</div>;
}

function TopBar({
  view,
  busy,
  open,
  setOpen,
  onExit,
  onLock,
  onEnd,
  onKick,
  onUnban,
}: {
  view: LiveView;
  busy: boolean;
  open: boolean;
  setOpen: (v: boolean | ((v: boolean) => boolean)) => void;
  onExit: () => void;
  onLock: () => void;
  onEnd: () => void;
  onKick: (id: string) => void;
  onUnban: (id: string) => void;
}) {
  const [full, setFull] = useState(false);
  const [people, setPeople] = useState(false);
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
  const running = view.state !== "done";
  const item =
    "tap flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] font-semibold hover:bg-soft disabled:opacity-50";
  const pick = (f: () => void) => () => {
    setOpen(false);
    f();
  };
  return (
    <header className="relative flex items-center gap-3">
      <span className="flex min-w-0 items-center gap-2">
        <Mark size={26} className="shrink-0 rounded-[7px]" />
        <span className="truncate -rotate-1 font-hand text-[20px] text-co">{view.title}</span>
      </span>
      <span className="flex-1" />
      {running && <span className="shrink-0 rounded-xl border-2 border-ink bg-hl px-2.5 py-0.5 text-[15px] font-bold tabular-nums">{view.code}</span>}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Game menu (Esc)"
        className="tap grid h-10 w-10 shrink-0 place-items-center rounded-xl text-mute hover:bg-soft hover:text-ink"
      >
        <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
          <circle cx="5" cy="12" r="2" fill="currentColor" />
          <circle cx="12" cy="12" r="2" fill="currentColor" />
          <circle cx="19" cy="12" r="2" fill="currentColor" />
        </svg>
      </button>
      {open && (
        <>
          <button type="button" aria-label="Close the menu" className="fixed inset-0 z-40 cursor-default" onClick={() => setOpen(false)} />
          <div
            role="menu"
            className="pop absolute right-0 top-12 z-50 w-[250px] rounded-2xl border-2 border-ink bg-paper p-1.5 shadow-[4px_5px_0_0_rgb(var(--ink)/0.9)]"
          >
            <button type="button" role="menuitem" className={item} onClick={pick(toggleFull)}>
              {full ? "Exit full screen" : "Full screen"}
            </button>
            {running && (
              <button type="button" role="menuitem" className={item} onClick={pick(() => setPeople(true))}>
                Players ({view.players.length})
              </button>
            )}
            {running && (
              <button type="button" role="menuitem" className={item} disabled={busy} onClick={pick(onLock)}>
                {view.locked ? "Let new players in" : "Close to new players"}
              </button>
            )}
            {running && view.state !== "lobby" && (
              <button type="button" role="menuitem" className={`${item} text-bad`} disabled={busy} onClick={pick(onEnd)}>
                End the game now
              </button>
            )}
            <button type="button" role="menuitem" className={item} onClick={pick(onExit)}>
              Exit
            </button>
            <p className="px-3 pb-1 pt-2 text-[12px] text-mute">
              Esc opens this menu{running && view.state !== "lobby" ? " · Space holds the next question" : ""}
            </p>
          </div>
        </>
      )}
      {people && <PlayersPanel view={view} busy={busy} onClose={() => setPeople(false)} onKick={onKick} onUnban={onUnban} />}
    </header>
  );
}

/** Everyone in the game, from the menu: remove a player (after a yes) or let a removed one back in. */
function PlayersPanel({
  view,
  busy,
  onClose,
  onKick,
  onUnban,
}: {
  view: LiveView;
  busy: boolean;
  onClose: () => void;
  onKick: (id: string) => void;
  onUnban: (id: string) => void;
}) {
  const [asking, setAsking] = useState<string | null>(null);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => close.current?.focus(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  const banned = view.banned ?? [];
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="players-title"
        className="pop flex max-h-[85dvh] w-full max-w-[480px] flex-col rounded-[26px] border-2 border-ink bg-paper p-5 shadow-[5px_6px_0_0_rgb(var(--ink)/0.9)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3">
          <h2 id="players-title" className="headword flex-1 text-[26px] leading-tight">
            Players <span className="text-mute">{view.players.length}</span>
          </h2>
          <button
            ref={close}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="tap grid h-10 w-10 place-items-center rounded-xl text-mute hover:bg-soft hover:text-ink"
          >
            <Icon name="close" size={18} />
          </button>
        </div>
        <p className="mt-1 text-[14px] text-mute">A removed player can’t join this game again from that phone or with that name.</p>
        <ul className="mt-3 flex-1 divide-y divide-line overflow-y-auto">
          {view.players.length === 0 && <li className="py-3 text-mute">Nobody yet.</li>}
          {view.players.map((p) => (
            <li key={p.id} className="flex min-h-[52px] items-center gap-3 py-1.5">
              <span className="min-w-0 flex-1 truncate text-[16px] font-semibold">{p.nick}</span>
              {asking === p.id ? (
                <span className="flex shrink-0 items-center gap-1.5">
                  <span className="text-[13px] text-mute">Remove?</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setAsking(null);
                      onKick(p.id);
                    }}
                    className="tap min-h-[36px] rounded-lg border-2 border-bad px-2.5 text-[14px] font-semibold text-bad hover:bg-badbg"
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setAsking(null)}
                    className="tap min-h-[36px] rounded-lg px-2.5 text-[14px] font-semibold text-mute hover:bg-soft"
                  >
                    No
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setAsking(p.id)}
                  aria-label={`Remove ${p.nick}`}
                  className="tap min-h-[36px] shrink-0 rounded-lg px-2.5 text-[14px] font-semibold text-mute hover:bg-badbg hover:text-bad"
                >
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
        {banned.length > 0 && (
          <div className="mt-3 border-t-2 border-dashed border-line pt-3">
            <p className="font-hand text-[19px] text-bad">removed from this game</p>
            <ul className="mt-1 flex flex-col">
              {banned.map((p) => (
                <li key={p.id} className="flex min-h-[44px] items-center gap-3">
                  <span className="min-w-0 flex-1 truncate text-[15px] line-through decoration-bad/60">{p.nick}</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onUnban(p.id)}
                    className="tap min-h-[36px] shrink-0 rounded-lg px-2.5 text-[14px] font-semibold text-co hover:bg-co/10"
                  >
                    Let back in
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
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

/** Font size for the word: big, smaller for long words, and never split inside a word. */
function wordSize(w: string) {
  const n = Math.max(...w.split(/\s+/).map((x) => x.length), 4);
  return `clamp(34px, min(${(150 / n).toFixed(1)}vw, 12vw), 112px)`;
}

/** Font size for an option: long options get smaller type so they stay in their box. */
function optionSize(t: string) {
  if (t.length > 40) return "clamp(15px, 1.7vw, 24px)";
  if (t.length > 26) return "clamp(17px, 2.1vw, 30px)";
  return "clamp(20px, 2.6vw, 36px)";
}

function QuestionBoard({
  view,
  left,
  busy,
  next,
  held,
  onHold,
  onReveal,
}: {
  view: LiveView;
  left: number;
  busy: boolean;
  next: number;
  held: boolean;
  onHold: () => void;
  onReveal: () => void;
}) {
  const q = view.question!;
  const open = view.state !== "question";
  const most = Math.max(1, ...(view.counts ?? [0]));
  const frac = view.seconds ? left / view.seconds : 0;
  return (
    <main className="mt-4 flex flex-1 flex-col gap-4">
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="shrink-0 text-[15px] font-semibold tabular-nums text-mute">
            {view.index + 1} / {view.total}
          </span>
          <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-soft" aria-hidden="true">
            <span
              className="block h-full rounded-full bg-ink/70 transition-[width] duration-500"
              style={{ width: `${((view.index + (open ? 1 : 0)) / view.total) * 100}%` }}
            />
          </span>
          <span className="shrink-0 text-[15px] font-semibold tabular-nums text-mute">
            {view.answered}/{view.players.length} answered
          </span>
        </div>
        {!open ? (
          <div className="relative grid h-14 w-14 shrink-0 place-items-center sm:h-16 sm:w-16" aria-label={`${Math.ceil(left)} seconds left`}>
            <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
              <circle cx="50" cy="50" r="42" fill="none" strokeWidth="10" className="stroke-line" />
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                strokeWidth="10"
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray="1"
                strokeDashoffset={1 - frac}
                className={`transition-[stroke-dashoffset] duration-300 ${left <= 5 ? "stroke-bad" : "stroke-co"}`}
              />
            </svg>
            <span className={`font-serif text-[22px] font-bold tabular-nums sm:text-[26px] ${left <= 5 ? "text-bad" : ""}`}>{Math.ceil(left)}</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={onHold}
            className="tap relative grid h-14 w-14 shrink-0 place-items-center rounded-full sm:h-16 sm:w-16"
            aria-label={held ? "Go on to the next question" : "Hold the next question (Space)"}
            title={held ? "Go on" : "Hold (Space)"}
          >
            <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
              <circle cx="50" cy="50" r="42" fill="none" strokeWidth="10" className="stroke-line" />
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                strokeWidth="10"
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray="1"
                strokeDashoffset={held ? 0 : 1 - next / NEXT_AFTER}
                className={held ? "stroke-mute" : "stroke-ok transition-[stroke-dashoffset] duration-300"}
              />
            </svg>
            <span className="text-[13px] font-bold text-mute">{held ? "❚❚" : busy ? "…" : `${Math.ceil(next / 1000)}`}</span>
          </button>
        )}
      </div>

      <section className="rounded-[26px] border-2 border-ink bg-paper px-5 py-5 text-center shadow-[4px_5px_0_0_rgb(var(--ink)/0.9)] sm:px-8 sm:py-8">
        <p className="text-[clamp(14px,1.4vw,18px)] text-mute">What does this word mean?</p>
        <h1 className="headword mt-1 leading-[1.05] [hyphens:none] [overflow-wrap:normal] [word-break:keep-all]" style={{ fontSize: wordSize(q.p) }}>
          {q.p}
        </h1>
      </section>

      <div className="grid flex-1 auto-rows-fr gap-3 sm:grid-cols-2">
        {q.o.map((opt, i) => {
          const st = CHOICE_STYLE[i];
          const right = open && q.a === i;
          const n = view.counts?.[i] ?? 0;
          return (
            <div
              key={i}
              className={`relative flex min-h-[64px] items-center gap-3 overflow-hidden rounded-[20px] border-2 border-ink px-4 py-3 transition-opacity duration-300 sm:min-h-[96px] sm:gap-4 sm:px-5 ${st.bg} ${
                open && !right ? "opacity-35" : ""
              } ${right ? "shadow-[4px_5px_0_0_rgb(var(--ink)/0.9)]" : ""}`}
            >
              {open && (
                <span
                  className="absolute inset-y-0 left-0 bg-ink/15 transition-[width] duration-700"
                  style={{ width: `${(n / most) * 100}%` }}
                  aria-hidden="true"
                />
              )}
              <span className="relative shrink-0 text-[clamp(20px,2.4vw,32px)]" aria-hidden="true">
                {st.shape}
              </span>
              <span lang="tr" className="relative min-w-0 flex-1 font-bold leading-tight [hyphens:none]" style={{ fontSize: optionSize(opt) }}>
                {opt}
              </span>
              {open && (
                <span className="relative flex shrink-0 items-center gap-2 font-bold tabular-nums" style={{ fontSize: "clamp(18px,2vw,28px)" }}>
                  {right && (
                    <span className="mm-pop grid h-9 w-9 place-items-center rounded-full border-2 border-current bg-paper text-[18px] text-ink">
                      ✓
                    </span>
                  )}
                  {n}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex min-h-[44px] flex-wrap items-center gap-3">
        {open ? (
          <>
            <Fastest view={view} />
            <span className="flex-1" />
            <span className="text-[14px] font-semibold text-mute">
              {held ? "On hold · Space to go on" : view.index + 1 >= view.total ? "The winners come next" : "Next question soon"}
            </span>
          </>
        ) : (
          <>
            <span className="flex-1" />
            <button
              type="button"
              disabled={busy}
              onClick={onReveal}
              className="tap min-h-[40px] rounded-xl px-3 text-[14px] font-semibold text-mute hover:bg-soft hover:text-ink"
            >
              Show the answer now
            </button>
          </>
        )}
      </div>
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
