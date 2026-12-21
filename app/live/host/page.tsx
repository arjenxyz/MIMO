"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import {
  CHOICE_STYLE,
  LIVE_COUNTDOWN,
  LIVE_CURRENT,
  LIVE_MAX_PLAYERS,
  compactTitle,
  hostAction,
  hostAway,
  secs,
  secondsLeft,
  startsIn,
  useLiveRoom,
  type HostAction,
  type LiveView,
} from "@/lib/live/client";
import { Icon } from "../../ui/Icon";
import { GetReady } from "../GetReady";
import { SoundToggle } from "../parts";
import { playSfx, preloadSfx, useMusic, type Music } from "@/lib/live/sound";
import { Marker } from "../../ui/Scribble";
import { Mark } from "../../ui/Mark";
import { ConfirmModal, MenuRow, Modal, ModalHead, anyModalOpen } from "../../ui/Modal";

/** How long the answer stays on the screen before the next question, in ms. */
const NEXT_AFTER = 4000;

export default function LiveHostPage() {
  return (
    <Suspense fallback={null}>
      <HostForRoom />
    </Suspense>
  );
}

/** A new room (Play again) starts with a clean board, not the last game's finished one. */
function HostForRoom() {
  const room = useSearchParams().get("room");
  return <LiveHost key={room ?? "none"} />;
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
      } else if (e.key === " " && (view?.state === "reveal" || view?.state === "board") && !leaving && !menu && !anyModalOpen()) {
        e.preventDefault();
        setHeld((h) => !h);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [leaving, menu, view?.state]);

  // The results show in the normal window again.
  const done = view?.state === "done";
  useEffect(() => {
    if (done && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }, [done]);

  useEffect(() => {
    const t = setInterval(() => setNow(clock()), 250);
    return () => clearInterval(t);
  }, [clock]);

  /** Sends a step of the game; says whether the server took it. */
  async function act(action: HostAction, player?: string) {
    if (!room || !key) return false;
    setBusy(true);
    try {
      const v = await hostAction(room, key, action, player);
      setView(v);
      ping();
      return true;
    } catch {
      // The next refresh shows where things stand.
      return false;
    } finally {
      setBusy(false);
    }
  }

  useGameSounds(view, now);

  // Time is up, or everyone answered: show the answer.
  useEffect(() => {
    if (!view || view.state !== "question" || revealed.current === view.index || startsIn(view, now) > 0) return;
    const everyone = view.players.length > 0 && view.answered >= view.players.length;
    if (secondsLeft(view, now) <= 0 || everyone) {
      const index = view.index;
      revealed.current = index;
      // A lost request must not leave the board stuck at 0 seconds: try again shortly.
      void act("reveal").then((ok) => {
        if (!ok) setTimeout(() => revealed.current === index && (revealed.current = -1), 1500);
      });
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
      const index = view.index;
      advanced.current = index;
      // A lost request must not leave the board stuck on the answer: try again shortly.
      void act("next").then((ok) => {
        if (!ok) setTimeout(() => advanced.current === index && (advanced.current = -1), 1500);
      });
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
    <div
      lang="en"
      className={`mx-auto flex min-h-[100dvh] max-w-[1280px] flex-col px-4 py-4 sm:px-8 sm:py-6 ${view.state === "done" ? "lg:h-[100dvh]" : ""}`}
    >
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
      {view.state === "lobby" && (
        <Lobby
          view={view}
          busy={busy}
          onStart={() => {
            // The browser allows full screen only from a click, so it happens with Start.
            if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => {});
            void act("start");
          }}
          onKick={(id) => void act("kick", id)}
        />
      )}
      {view.state === "question" && startsIn(view, now) > 0 && (
        <GetReady left={startsIn(view, now)} total={view.total} seconds={view.seconds} title={view.title} big />
      )}
      {(view.state === "question" || view.state === "reveal" || view.state === "board") && view.question && startsIn(view, now) <= 0 && (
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
        <ConfirmModal
          title="End the game?"
          text="The game needs this screen. If you leave it, the game ends for everyone and the phones show why."
          icon={<Icon name="flag" size={24} />}
          confirm="End the game and leave"
          cancel="Stay in the game"
          onCancel={() => setLeaving(false)}
          onConfirm={async () => {
            setLeaving(false);
            await act("end");
            try {
              if (sessionStorage.getItem(LIVE_CURRENT) === room) sessionStorage.removeItem(LIVE_CURRENT);
            } catch {
              // Nothing saved.
            }
            if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
            router.push("/live");
          }}
        />
      )}
      {(view.banned?.length ?? 0) > 0 && view.state === "lobby" && <Banned view={view} onUnban={(id) => void act("unban", id)} />}
    </div>
  );
}

/** Music for each part of the game (the question music runs on through the whole game), and short sounds when something happens on the board. */
function useGameSounds(view: LiveView | null | undefined, now: number) {
  const before = startsIn(view ?? ({} as LiveView), now);
  const counting = !!view && view.state === "question" && before > 0;
  const music: Music | null = !view
    ? null
    : view.state === "lobby"
      ? "lobby"
      : (view.state === "question" && !counting) || view.state === "reveal" || view.state === "board"
        ? "question"
        : view.state === "done" && view.ended !== "host_left"
          ? "podium"
          : null;
  useMusic(music);

  useEffect(() => preloadSfx(["tick", "time-up", "question", "join", "board"]), []);

  // A new player in the lobby.
  const joined = view?.state === "lobby" ? view.players.length : -1;
  const lastJoined = useRef(-1);
  useEffect(() => {
    if (joined > lastJoined.current && lastJoined.current >= 0) playSfx("join", 0.7);
    lastJoined.current = joined;
  }, [joined]);

  // Ticks: the "get ready" count, then the last five seconds of each question.
  const left = view ? secondsLeft(view, now) : 0;
  const tick = counting ? `r${Math.min(LIVE_COUNTDOWN, Math.ceil(before))}` : view?.state === "question" && left > 0 && left <= 5 ? `q${view.index}-${Math.ceil(left)}` : "";
  useEffect(() => {
    if (tick) playSfx("tick", 0.6);
  }, [tick]);

  // A question opens, the answer shows, the leaderboard shows.
  const step = view && !counting ? `${view.state}:${view.index}` : "";
  const lastStep = useRef("");
  useEffect(() => {
    if (!step || step === lastStep.current) return;
    const first = lastStep.current === "";
    lastStep.current = step;
    if (first) return;
    if (step.startsWith("question:")) playSfx("question", 0.7);
    else if (step.startsWith("reveal:")) playSfx("time-up", 0.8);
    else if (step.startsWith("board:")) playSfx("board", 0.7);
  }, [step]);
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
  const [ending, setEnding] = useState(false);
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
  const pick = (f: () => void) => () => {
    setOpen(false);
    f();
  };
  return (
    <header className="relative flex items-center gap-3">
      <span className="flex min-w-0 items-center gap-2">
        <Mark size={26} className="shrink-0 rounded-[7px]" />
        <span className="truncate -rotate-1 font-hand text-[20px] text-co" title={view.title}>
          {compactTitle(view.title)}
        </span>
      </span>
      <span className="flex-1" />
      <SoundToggle />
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
        <Modal onClose={() => setOpen(false)} place="corner" width={340} labelledBy="menu-title">
          <ModalHead id="menu-title" title="Game menu" />
          <div role="menu" aria-labelledby="menu-title" className="-mx-2 flex flex-col gap-0.5">
            <MenuRow icon={<FullIcon out={full} />} label={full ? "Exit full screen" : "Full screen"} onClick={pick(toggleFull)} />
            {running && (
              <MenuRow
                icon={<Icon name="users" size={19} />}
                label={`Players (${view.players.length})`}
                note={(view.banned?.length ?? 0) > 0 ? `${view.banned!.length} removed` : "Remove a player or let one back in"}
                onClick={pick(() => setPeople(true))}
              />
            )}
            {running && (
              <MenuRow
                icon={<Icon name="lock" size={19} />}
                label={view.locked ? "Let new players in" : "Close to new players"}
                note={view.locked ? "The code works again" : "Nobody new can join"}
                disabled={busy}
                onClick={pick(onLock)}
              />
            )}
            {running && view.state !== "lobby" && (
              <MenuRow
                icon={<Icon name="flag" size={19} />}
                label="End the game now"
                note="Go to the winners"
                danger
                disabled={busy}
                onClick={pick(() => setEnding(true))}
              />
            )}
            <MenuRow icon={<Icon name="back" size={19} />} label="Exit" onClick={pick(onExit)} />
          </div>
          <p className="mt-3 hidden border-t border-line pt-3 text-[13px] text-mute sm:block">
            <Kbd>Esc</Kbd> opens this menu
            {running && view.state !== "lobby" && (
              <>
                {" · "}
                <Kbd>Space</Kbd> holds the next question
              </>
            )}
          </p>
        </Modal>
      )}
      {ending && (
        <ConfirmModal
          title="End the game now?"
          text="The questions stop here and everyone sees the winners."
          icon={<Icon name="flag" size={24} />}
          confirm="End the game"
          cancel="Keep playing"
          onCancel={() => setEnding(false)}
          onConfirm={() => {
            setEnding(false);
            onEnd();
          }}
        />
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
  const [asking, setAsking] = useState<{ id: string; nick: string } | null>(null);
  const banned = view.banned ?? [];
  return (
    <Modal onClose={onClose} labelledBy="players-title" width={480}>
      <ModalHead
        id="players-title"
        title={
          <>
            Players <span className="text-mute">{view.players.length}</span>
          </>
        }
        onClose={onClose}
        note="A removed player can’t join this game again from that phone or with that name."
      />
      <ul className="-mx-1 flex flex-col">
        {view.players.length === 0 && <li className="px-1 py-3 text-mute">Nobody yet.</li>}
        {view.players.map((p, i) => (
          <li key={p.id} className="flex min-h-[54px] items-center gap-3 rounded-2xl px-1 hover:bg-soft/60">
            <Initial nick={p.nick} tilt={i} />
            <span className="min-w-0 flex-1 truncate text-[16px] font-semibold">{p.nick}</span>
            <span className="text-[14px] font-semibold tabular-nums text-mute">{p.score}</span>
            <button
              type="button"
              onClick={() => setAsking({ id: p.id, nick: p.nick })}
              aria-label={`Remove ${p.nick}`}
              className="tap grid h-10 w-10 shrink-0 place-items-center rounded-xl text-mute hover:bg-badbg hover:text-bad"
            >
              <Icon name="close" size={17} />
            </button>
          </li>
        ))}
      </ul>
      {banned.length > 0 && (
        <div className="mt-3 border-t-2 border-dashed border-line pt-3">
          <p className="font-hand text-[19px] text-bad">removed from this game</p>
          <ul className="-mx-1 mt-1 flex flex-col">
            {banned.map((p) => (
              <li key={p.id} className="flex min-h-[50px] items-center gap-3 px-1">
                <span
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border-2 border-dashed border-bad/50 text-bad"
                  aria-hidden="true"
                >
                  <Icon name="close" size={15} />
                </span>
                <span className="min-w-0 flex-1 truncate text-[15px] text-mute line-through decoration-bad/60">{p.nick}</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onUnban(p.id)}
                  className="tap min-h-[40px] shrink-0 rounded-xl border-2 border-co/40 px-3 text-[14px] font-semibold text-co hover:bg-co/10"
                >
                  Let back in
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {asking && (
        <KickQuestion
          nick={asking.nick}
          onCancel={() => setAsking(null)}
          onConfirm={() => {
            setAsking(null);
            onKick(asking.id);
          }}
        />
      )}
    </Modal>
  );
}

/** Removing a player keeps them out of this game, so the screen asks first. */
function KickQuestion({ nick, onConfirm, onCancel }: { nick: string; onConfirm: () => void; onCancel: () => void }) {
  return (
    <ConfirmModal
      title={`Remove ${nick}?`}
      text="They can’t join this game again from that phone or with that name. You can let them back in from Players."
      icon={<Icon name="users" size={24} />}
      confirm="Remove"
      cancel="Keep"
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}

/** The first letter of a nickname in a small drawn box. */
function Initial({ nick, tilt = 0, big = false }: { nick: string; tilt?: number; big?: boolean }) {
  return (
    <span
      className={`grid shrink-0 place-items-center border-2 border-ink bg-hl font-serif font-bold uppercase ${
        big
          ? "h-[clamp(40px,6vh,56px)] w-[clamp(40px,6vh,56px)] rounded-2xl bg-paper text-[clamp(18px,2.6vh,24px)]"
          : "h-9 w-9 rounded-xl text-[16px]"
      } ${tilt % 2 ? "rotate-2" : "-rotate-2"}`}
      aria-hidden="true"
    >
      {Array.from(nick)[0] ?? "?"}
    </span>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded-md border border-line bg-soft px-1.5 py-0.5 font-sans text-[12px] font-semibold text-ink">{children}</kbd>;
}

/** Four corners: out of full screen when `out`, into it otherwise. */
function FullIcon({ out }: { out: boolean }) {
  const d = out ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5";
  return (
    <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The address the phones join at when the board runs on a vercel.app address. */
const PHONE_ORIGIN = "https://mimo.arjenofficial.com";

function Lobby({ view, busy, onStart, onKick }: { view: LiveView; busy: boolean; onStart: () => void; onKick: (id: string) => void }) {
  const [qr, setQr] = useState<string | null>(null);
  const [joinUrl, setJoinUrl] = useState("");
  useEffect(() => {
    // Phones always go to MIMO's own address: some networks and phone lines can't open vercel.app.
    const origin = window.location.hostname.endsWith(".vercel.app") ? PHONE_ORIGIN : window.location.origin;
    const url = `${origin}/play?code=${view.code}`;
    setJoinUrl(`${new URL(origin).host}/play`);
    QRCode.toDataURL(url, { margin: 1, width: 480, color: { dark: "#15171e", light: "#ffffff" } })
      .then(setQr)
      .catch(() => setQr(null));
  }, [view.code]);
  const many = view.players.length > 24;
  const [asking, setAsking] = useState<{ id: string; nick: string } | null>(null);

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
                onClick={() => setAsking({ id: p.id, nick: p.nick })}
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
      {asking && (
        <KickQuestion
          nick={asking.nick}
          onCancel={() => setAsking(null)}
          onConfirm={() => {
            setAsking(null);
            onKick(asking.id);
          }}
        />
      )}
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

/** How long the results stay on the board before it goes back to the live game home, in seconds. */
const CLOSE_AFTER = 20;

/**
 * The end of the game on the board, made to be read from the back of a room: the top three,
 * the fastest hands and every other player (up to about 30) at once, with no scrolling.
 * After a short countdown the board closes by itself and goes back to the live game home.
 */
function Podium({ view }: { view: LiveView }) {
  const router = useRouter();
  const [left, setLeft] = useState(CLOSE_AFTER);
  useEffect(() => {
    const started = Date.now();
    const t = setInterval(() => {
      const l = Math.max(0, CLOSE_AFTER - Math.floor((Date.now() - started) / 1000));
      setLeft(l);
      if (l === 0) {
        clearInterval(t);
        router.push("/live");
      }
    }, 250);
    return () => clearInterval(t);
  }, [router]);

  const [a, b, c] = view.players;
  // Only the places someone took: one player gets one step, not two empty ones.
  const steps = [
    { p: b, place: 2, h: "h-[clamp(44px,9vh,96px)]", tint: "bg-co/15" },
    { p: a, place: 1, h: "h-[clamp(64px,13vh,136px)]", tint: "bg-hl" },
    { p: c, place: 3, h: "h-[clamp(32px,6vh,66px)]", tint: "bg-bad/15" },
  ].filter((s) => s.p);
  const rest = view.players.slice(3);
  const speedy = (view.speedy ?? []).slice(0, 3);
  // Spread everyone else over as many columns as it takes to show them all at once.
  const cols = rest.length <= 5 ? 1 : rest.length <= 12 ? 2 : rest.length <= 24 ? 3 : rest.length <= 40 ? 4 : 5;
  const rows = Math.max(1, Math.ceil(rest.length / cols));

  return (
    <main className="mt-2 flex min-h-0 flex-1 flex-col gap-[clamp(10px,2vh,22px)]">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="mm-write -rotate-1 font-hand text-[clamp(20px,2vw,26px)] leading-none text-co">game over</p>
          <h1 className="headword mt-1 text-[clamp(32px,4.2vw,56px)] leading-none">
            <Marker delay={300}>Well done!</Marker>
          </h1>
        </div>
        <Countdown left={left} />
      </div>

      <div className={`grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-end ${rest.length ? "" : "my-auto pb-[8vh]"}`}>
        <div className="flex flex-col items-center">
          <div
            className={`grid w-full items-end gap-3 ${
              steps.length === 1 ? "max-w-[240px] grid-cols-1" : steps.length === 2 ? "max-w-[440px] grid-cols-2" : "max-w-[600px] grid-cols-3"
            }`}
          >
            {steps.map((s) => (
              <div key={s.place} className="mm-pop flex min-w-0 flex-col items-center" style={{ animationDelay: `${300 + (3 - s.place) * 180}ms` }}>
                {s.place === 1 && <Crown />}
                <span className="max-w-full truncate text-[clamp(16px,1.7vw,24px)] font-bold leading-tight" title={s.p!.nick}>
                  {s.p!.nick}
                </span>
                <span className="text-[clamp(13px,1.1vw,16px)] font-semibold tabular-nums text-mute">{s.p!.score} points</span>
                <div className={`mt-1.5 grid w-full place-items-center rounded-t-[18px] border-2 border-b-0 border-ink ${s.h} ${s.tint}`}>
                  <span className="font-serif text-[clamp(24px,3.4vw,46px)] font-bold leading-none">{s.place}</span>
                </div>
              </div>
            ))}
          </div>
          <div
            className={`h-[3px] w-full rounded-full bg-ink ${steps.length === 1 ? "max-w-[300px]" : steps.length === 2 ? "max-w-[500px]" : "max-w-[660px]"}`}
            aria-hidden="true"
          />
        </div>

        {speedy.length > 0 && (
          <section className="rounded-[20px] border-2 border-ink bg-hl/35 px-4 py-2.5" aria-labelledby="speedy-title">
            <h2 id="speedy-title" className="flex items-baseline justify-between gap-3">
              <span className="-rotate-1 font-hand text-[22px] font-semibold leading-none text-co">⚡ fastest hands</span>
              <span className="text-[13px] text-mute">average time of right answers</span>
            </h2>
            <ol className="mt-1.5 flex flex-col">
              {speedy.map((p, i) => (
                <li key={p.nick} className="flex items-center gap-3 py-0.5 text-[clamp(15px,1.3vw,18px)]">
                  <span className="w-5 font-bold tabular-nums">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate font-semibold">{p.nick}</span>
                  <span className="text-[14px] text-mute">{p.right} right</span>
                  <span className="w-14 text-right font-bold tabular-nums">{secs(p.ms)}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>

      {rest.length > 0 && (
        <section className="flex min-h-0 flex-1 flex-col" aria-label="Everyone else">
          <p className="flex items-baseline gap-3">
            <span className="font-hand text-[21px] leading-none text-mute">everyone else</span>
            <span className="text-[13px] text-mute">
              {view.players.length} players · {view.total} {view.total === 1 ? "question" : "questions"}
            </span>
          </p>
          <ol
            start={4}
            className="mt-1.5 grid min-h-0 flex-1 grid-flow-col gap-x-3 gap-y-1"
            style={{
              gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
              // Rows are at most 52px; with many players they shrink to fit the screen.
              maxHeight: rows * 56,
            }}
          >
            {rest.map((p, i) => (
              <li
                key={p.id}
                className="flex h-full min-h-0 items-center gap-3 rounded-xl border border-line bg-paper px-3 text-[clamp(14px,min(1.25vw,2.2vh),19px)]"
              >
                <span className="w-7 shrink-0 font-semibold tabular-nums text-mute">{i + 4}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{p.nick}</span>
                <span className="shrink-0 tabular-nums text-mute">{p.score}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </main>
  );
}

/** The seconds left before the board closes, as a ring that empties. */
function Countdown({ left }: { left: number }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <div className="flex shrink-0 items-center gap-3" role="timer" aria-live="off" aria-label={`Closing in ${left} seconds`}>
      <span className="hidden text-right text-[14px] leading-tight text-mute sm:block">
        back to Live game
        <br />
        <span className="font-hand text-[19px] text-co">in {left} s</span>
      </span>
      <svg viewBox="0 0 56 56" className="h-14 w-14 -rotate-90" aria-hidden="true">
        <circle cx="28" cy="28" r={r} fill="none" className="stroke-line" strokeWidth="5" />
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          className="stroke-co transition-[stroke-dashoffset] duration-300 ease-linear"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - left / CLOSE_AFTER)}
        />
        <text
          x="28"
          y="34"
          textAnchor="middle"
          className="rotate-90 fill-ink font-serif"
          style={{ transformOrigin: "28px 28px" }}
          fontSize="18"
          fontWeight="700"
        >
          {left}
        </text>
      </svg>
    </div>
  );
}

/** A small drawn crown over the winner. */
function Crown() {
  return (
    <svg viewBox="0 0 48 28" className="mm-float -mb-1 h-7 w-12 text-ink" aria-hidden="true">
      <path d="M4 24 7 6l10 9 7-12 7 12 10-9 3 18Z" className="fill-hl" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      <circle cx="24" cy="17" r="2.2" fill="currentColor" />
    </svg>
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
