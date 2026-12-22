"use client";

import { ordinal } from "@/lib/live/ordinal";
import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CHOICE_STYLE, joinRoom, LiveError, secondsLeft, secs, sendAnswer, startsIn, useLiveRoom } from "@/lib/live/client";
import { GetReady } from "../live/GetReady";
import { SoundToggle } from "../live/parts";
import { playSfx, preloadSfx } from "@/lib/live/sound";
import { NICK_MESSAGE, nickProblem } from "@/lib/live/nick";
import { useLearner } from "@/lib/store/LearnerProvider";
import { Icon } from "../ui/Icon";
import { Marker } from "../ui/Scribble";
import { Mark } from "../ui/Mark";
import { ConfirmModal, Modal } from "../ui/Modal";
import { NO_FILL } from "@/lib/noFill";
import { caseFromTitle, caseWords } from "@/lib/live/cases";
import { CaseAnswer, CaseLobby, CaseQuestion } from "../live/case/Phone";
import { mysteryFromTitle, mysteryWords } from "@/lib/live/mystery";
import { MysteryPlay } from "../live/mystery/Phone";

type Seat = { room: string; player: string; token: string; nick: string; code?: string };
const SEAT = "mimo.live.seat";

const ERRORS: Record<string, string> = {
  no_room: "There is no game with this code. Check the screen.",
  ended: "This game has ended. Look for the new code on the screen.",
  locked: "This game is closed to new players.",
  full: "This game is full (60 players). A second game is needed.",
  banned: "You were removed from this game.",
  nick_taken: "Someone has this name. Choose another one.",
  nick_length: NICK_MESSAGE.length,
  nick_chars: NICK_MESSAGE.chars,
  nick_bad: NICK_MESSAGE.bad,
  offline: "No internet. Try again.",
};

export default function PlayPage() {
  return (
    <Suspense fallback={null}>
      <Play />
    </Suspense>
  );
}

/** A student's phone: join with the code and a nickname, then tap the answers. */
function Play() {
  const params = useSearchParams();
  const [seat, setSeat] = useState<Seat | null>(null);
  const [ready, setReady] = useState(false);
  const [asking, setAsking] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    try {
      // Kept on the device (not just the tab), so a closed tab or a restarted phone comes back with its points.
      const s = JSON.parse(localStorage.getItem(SEAT) ?? "null");
      // A QR code for another game wins over the saved seat.
      const wanted = new URLSearchParams(window.location.search).get("code");
      if (s?.room && s?.player && s?.token && Date.now() - (s.at ?? 0) < 8 * 3600000 && (!wanted || !s.code || s.code === wanted)) setSeat(s);
    } catch {
      // Start fresh.
    }
    setReady(true);
  }, []);

  const leave = () => {
    try {
      localStorage.removeItem(SEAT);
    } catch {
      // Nothing saved.
    }
    setSeat(null);
    setAsking(false);
    setPlaying(false);
  };

  return (
    <div lang="en" className="mx-auto flex min-h-[100dvh] max-w-[520px] flex-col px-4 py-4">
      <header className="flex items-center gap-2">
        {seat && playing ? (
          <button
            type="button"
            onClick={() => setAsking(true)}
            aria-label="Leave the game"
            className="tap -ml-2 grid h-11 w-11 place-items-center rounded-xl text-mute hover:bg-soft hover:text-ink"
          >
            <Icon name="back" size={22} />
          </button>
        ) : (
          <Link
            href="/live"
            aria-label="Back to Live game"
            className="tap -ml-2 grid h-11 w-11 place-items-center rounded-xl text-mute hover:bg-soft hover:text-ink"
          >
            <Icon name="back" size={22} />
          </Link>
        )}
        <Link href="/" className="flex items-center gap-2 font-serif text-[22px] font-bold" aria-label="MIMO home">
          <Mark size={26} className="rounded-[7px]" /> mimo
        </Link>
        <span className="flex-1" />
        <span className="-rotate-1 font-hand text-[20px] text-co">live game</span>
      </header>
      {!ready ? null : seat ? (
        <InGame seat={seat} onLeave={leave} asking={asking} setAsking={setAsking} onPlaying={setPlaying} />
      ) : (
        <Join
          code={params.get("code") ?? ""}
          onJoined={(s) => {
            try {
              localStorage.setItem(SEAT, JSON.stringify({ ...s, at: Date.now() }));
            } catch {
              // Works for this page only.
            }
            setSeat(s);
          }}
        />
      )}
    </div>
  );
}

function Join({ code: start, onJoined }: { code: string; onJoined: (s: Seat) => void }) {
  const [code, setCode] = useState(start.replace(/\D/g, "").slice(0, 6));
  const [nick, setNick] = useState("");
  // The name from setup fills the box; it can still be changed for this game.
  const { settings } = useLearner();
  const mine = settings.name;
  useEffect(() => {
    if (mine) setNick((n) => n || mine);
  }, [mine]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function go(e: React.FormEvent) {
    e.preventDefault();
    const problem = nickProblem(nick);
    if (code.length !== 6) return setErr("The code has 6 numbers.");
    if (problem) return setErr(NICK_MESSAGE[problem]);
    setBusy(true);
    setErr(null);
    try {
      onJoined({ ...(await joinRoom(code, nick.trim())), code: code.trim() });
    } catch (x) {
      setErr(ERRORS[x instanceof LiveError ? x.message : "error"] ?? "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form autoComplete="off" onSubmit={(e) => void go(e)} className="my-auto flex flex-col gap-4 py-8">
      <h1 className="headword text-center text-[38px] leading-tight">
        Join the <Marker>game</Marker>
      </h1>
      <label className="flex flex-col gap-1.5">
        <span className="font-hand text-[21px] text-co">the code on the screen</span>
        <input
          {...NO_FILL}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          inputMode="numeric"
          placeholder="123 456"
          className="min-h-[64px] rounded-[20px] border-2 border-ink bg-paper px-4 text-center font-mono text-[32px] font-bold tracking-[0.25em] shadow-[3px_4px_0_0_rgb(var(--ink)/0.9)] outline-none placeholder:text-line focus:ring-4 focus:ring-co/20"
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="font-hand text-[21px] text-co">your nickname</span>
        <input
          {...NO_FILL}
          value={nick}
          onChange={(e) => setNick(e.target.value.slice(0, 16))}
          autoCapitalize="words"
          maxLength={16}
          placeholder="e.g. Ayşe"
          className="min-h-[60px] rounded-[20px] border-2 border-ink bg-paper px-4 text-[22px] font-semibold shadow-[3px_4px_0_0_rgb(var(--ink)/0.9)] outline-none placeholder:font-normal placeholder:text-mute focus:ring-4 focus:ring-co/20"
        />
        <span className="text-[13px] text-mute">Everyone sees this name on the big screen. Please be kind.</span>
      </label>
      {err && (
        <p className="rounded-2xl border-2 border-bad/50 bg-badbg px-4 py-3 font-semibold text-bad" role="alert">
          {err}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn btn-primary cta-sheen press min-h-[60px] w-full gap-2 text-[20px]">
        {busy ? "Joining…" : "Join"} {!busy && <Icon name="arrow" size={20} />}
      </button>
    </form>
  );
}

function InGame({
  seat,
  onLeave,
  asking,
  setAsking,
  onPlaying,
}: {
  seat: Seat;
  onLeave: () => void;
  asking: boolean;
  setAsking: (v: boolean) => void;
  onPlaying: (v: boolean) => void;
}) {
  const { view, refresh, clock } = useLiveRoom(seat.room, { player: seat.player, token: seat.token }, 1500, undefined, 3000);
  const [now, setNow] = useState(() => Date.now());
  const [picked, setPicked] = useState<{ q: number; choice: number } | null>(null);
  const [sendErr, setSendErr] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(clock()), 250);
    return () => clearInterval(t);
  }, [clock]);

  // The back button asks before leaving only while there is a game to leave.
  useEffect(() => {
    onPlaying(!!view && view.state !== "done" && !!view.me && !view.me.kicked);
  }, [view, onPlaying]);

  // A sound for right or wrong when the answer shows.
  const result =
    view && (view.state === "reveal" || view.state === "board") && view.me && !view.me.kicked
      ? `${view.index}:${view.me.answer?.correct ? "right" : "wrong"}`
      : "";
  const heardFor = useRef<string | null>(null);
  useEffect(() => {
    if (!result) return;
    const [index, how] = result.split(":");
    if (heardFor.current === index) return;
    heardFor.current = index;
    playSfx(how === "right" ? "correct" : "wrong", 0.7);
  }, [result]);
  useEffect(() => preloadSfx(["tap", "correct", "wrong"]), []);

  if (view === undefined)
    return (
      <Middle>
        <p className="font-hand text-[24px] text-mute">joining…</p>
      </Middle>
    );
  if (view === null || (view.me === null && view.state !== "done"))
    return (
      <Middle>
        <p className="font-hand text-[26px]">This game has ended.</p>
        <button type="button" onClick={onLeave} className="btn btn-primary mt-6">
          Join another game
        </button>
      </Middle>
    );
  const me = view.me;
  if (me?.kicked)
    return (
      <Middle>
        <p className="text-[48px]" aria-hidden="true">
          ✋
        </p>
        <p className="mt-2 text-[22px] font-bold">You were removed from this game.</p>
        <Link href="/" className="btn btn-ghost mt-6">
          Go to MIMO
        </Link>
      </Middle>
    );

  const q = view.question;
  // A detective case: the same game, told as a story.
  const kase = caseFromTitle(view.title);
  // A detective mystery: the phone holds the team's clues and a notes grid.
  const mystery = kase ? null : mysteryFromTitle(view.title);
  const mine = me?.answer ?? (picked && picked.q === view.index ? { choice: picked.choice, correct: null, points: null } : null);

  async function answer(i: number) {
    if (!q || mine || startsIn(view!, clock()) > 0) return;
    setPicked({ q: view!.index, choice: i });
    playSfx("tap", 0.7);
    setSendErr(false);
    try {
      await sendAnswer(seat.player, seat.token, view!.index, i);
      void refresh();
    } catch {
      setPicked(null);
      setSendErr(true);
    }
  }

  return (
    <main className="flex flex-1 flex-col pt-4">
      <div className="flex items-center gap-3 rounded-[20px] border-2 border-line bg-soft/40 py-2 pl-2 pr-3">
        <span
          className="grid h-10 w-10 shrink-0 -rotate-3 place-items-center rounded-xl border-2 border-ink bg-hl font-serif text-[19px] font-bold uppercase"
          aria-hidden="true"
        >
          {Array.from(me?.nick ?? seat.nick)[0] ?? "?"}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] font-bold leading-tight">{me?.nick ?? seat.nick}</span>
          {me && view.state !== "lobby" && <span className="block text-[13px] leading-tight text-mute">number {me.rank}</span>}
        </span>
        <SoundToggle className="-my-1" />
        <span className="flex items-baseline gap-1">
          <span className="font-serif text-[24px] font-bold tabular-nums leading-none">{me?.score ?? 0}</span>
          <span className="text-[13px] font-semibold text-mute">pts</span>
        </span>
      </div>
      {asking && (
        <ConfirmModal
          title="Leave the game?"
          text="Your points stay on the big screen, but you can’t answer any more."
          icon={<Icon name="back" size={24} />}
          confirm="Leave"
          cancel="Stay"
          onConfirm={onLeave}
          onCancel={() => setAsking(false)}
        />
      )}

      {view.state === "lobby" && kase && <CaseLobby kase={kase} />}

      {view.state !== "done" && mystery && !(view.state === "question" && startsIn(view, now) > 0) && (
        <MysteryPlay
          m={mystery}
          code={seat.room}
          player={seat.player}
          state={view.state === "lobby" ? "lobby" : view.state === "question" && startsIn(view, now) <= 0 ? "question" : view.state === "question" ? "wait" : "reveal"}
          index={view.index}
          question={q ? { p: q.p, o: q.o, a: q.a } : null}
          left={Math.ceil(secondsLeft(view, now))}
          picked={mine ? mine.choice : null}
          failed={sendErr}
          result={mine || view.state === "reveal" || view.state === "board" ? { right: !!mine?.correct, answered: !!mine, points: mine?.points ?? 0, rank: me?.rank ?? null } : null}
          onPick={(i) => void answer(i)}
        />
      )}

      {view.state === "lobby" && !kase && !mystery && (
        <Middle>
          <p className="mm-write -rotate-1 font-hand text-[30px] text-co">you’re in!</p>
          <p className="mt-2 text-[22px] font-bold">Look at the big screen.</p>
          <p className="mt-1 text-mute">The game starts soon.</p>
          <span className="mm-float mt-6 text-[44px]" aria-hidden="true">
            ✦
          </span>
        </Middle>
      )}

      {view.state === "question" && startsIn(view, now) > 0 && <GetReady left={startsIn(view, now)} total={view.total} seconds={view.seconds} />}

      {kase && view.state === "question" && q && startsIn(view, now) <= 0 && (
        <CaseQuestion
          kase={kase}
          index={view.index}
          prompt={q.p}
          options={q.o}
          left={Math.ceil(secondsLeft(view, now))}
          picked={mine ? mine.choice : null}
          failed={sendErr}
          onPick={(i) => void answer(i)}
        />
      )}

      {!kase && !mystery && view.state === "question" && q && startsIn(view, now) <= 0 && (
        <div className="flex flex-1 flex-col">
          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="font-hand text-[21px] text-co">
              question {view.index + 1} / {view.total}
            </p>
            <span className="grid h-11 w-11 place-items-center rounded-full border-2 border-ink bg-hl font-bold tabular-nums">
              {Math.ceil(secondsLeft(view, now))}
            </span>
          </div>
          <h1 className="headword mt-1 break-words text-[40px] leading-tight">{q.p}</h1>
          {mine ? (
            <Middle>
              <span
                className={`grid h-20 w-20 place-items-center rounded-3xl border-2 border-ink text-[40px] ${CHOICE_STYLE[mine.choice].bg}`}
                aria-hidden="true"
              >
                {CHOICE_STYLE[mine.choice].shape}
              </span>
              <p className="mt-4 text-[22px] font-bold">Answer sent!</p>
              <p className="text-mute">Wait for the others.</p>
            </Middle>
          ) : (
            <div className="mt-4 grid flex-1 grid-cols-1 gap-3 pb-2">
              {q.o.map((opt, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => void answer(i)}
                  className={`tap press flex min-h-[72px] items-center gap-3 rounded-[22px] border-2 border-ink px-4 text-left shadow-[3px_4px_0_0_rgb(var(--ink)/0.9)] ${CHOICE_STYLE[i].bg}`}
                >
                  <span className="text-[26px]" aria-hidden="true">
                    {CHOICE_STYLE[i].shape}
                  </span>
                  <span lang="tr" className="min-w-0 flex-1 text-[20px] font-bold leading-tight">
                    {opt}
                  </span>
                </button>
              ))}
              {sendErr && <p className="text-center font-semibold text-bad">That didn’t send. Tap again.</p>}
            </div>
          )}
        </div>
      )}

      {kase && (view.state === "reveal" || view.state === "board") && q && (
        <CaseAnswer kase={kase} index={view.index} right={!!mine?.correct} answered={!!mine} points={mine?.points ?? 0} rank={me?.rank ?? null} options={q.o} a={q.a} />
      )}

      {!kase && !mystery && (view.state === "reveal" || view.state === "board") && q && (
        <Middle>
          {mine?.correct ? (
            <>
              <p className="mm-pop text-[56px]" aria-hidden="true">
                🎉
              </p>
              <p className="text-[30px] font-bold text-ok">Right!</p>
              <p className="font-serif text-[26px] font-bold tabular-nums">+{mine.points}</p>
              {me?.answer?.ms != null && <p className="mt-1 text-mute">in {secs(me.answer.ms)}</p>}
              {view.fastest?.[0]?.nick === me?.nick && (
                <p className="mm-pop mt-2 -rotate-2 rounded-xl border-2 border-ink bg-hl px-3 py-1 font-hand text-[22px] font-semibold">
                  ⚡ the fastest!
                </p>
              )}
            </>
          ) : (
            <>
              <p className="text-[30px] font-bold text-bad">{mine ? "Not this time" : "Too late"}</p>
              <p className="mt-2 text-mute">
                The answer:{" "}
                <b lang="tr" className="text-ink">
                  {q.a !== null ? q.o[q.a] : ""}
                </b>
              </p>
            </>
          )}
          {me && <p className="mt-6 rounded-2xl border-2 border-ink bg-hl px-4 py-2 text-[20px] font-bold">You are number {me.rank}</p>}
        </Middle>
      )}

      {view.state === "done" && view.ended === "host_left" && <ScreenGone me={me} onLeave={onLeave} />}

      {view.state === "done" && view.ended !== "host_left" && (
        <Finish
          me={me}
          total={view.players.length}
          fastest={!kase && !mystery && !!me && !!view.speedy?.some((p) => p.nick === me.nick)}
          words={kase ? caseWords(kase) : mystery ? mysteryWords(mystery) : undefined}
          onLeave={onLeave}
        />
      )}
    </main>
  );
}

/** The game screen went away, so the game ended: say why, show where this phone finished, and offer the way out. */
function ScreenGone({ me, onLeave }: { me: { rank: number; score: number } | null; onLeave: () => void }) {
  const ok = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ok.current?.focus();
    // Nothing to come back to: a reload starts at the join screen.
    try {
      localStorage.removeItem(SEAT);
    } catch {
      // Nothing saved.
    }
  }, []);
  return (
    <Modal
      role="alertdialog"
      labelledBy="gone-title"
      describedBy="gone-text"
      onClose={onLeave}
      dismissible={false}
      initialFocus={ok}
      width={400}
      className="text-center"
    >
      <svg viewBox="0 0 120 80" className="mx-auto h-20 w-28 text-ink" aria-hidden="true">
        <rect x="18" y="8" width="84" height="54" rx="8" className="fill-soft" stroke="currentColor" strokeWidth="2.5" />
        <path d="M44 22l32 26M76 22L44 48" className="stroke-bad" fill="none" strokeWidth="4" strokeLinecap="round" />
        <path d="M52 62l-5 12M68 62l5 12M40 74h40" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <p className="mt-2 -rotate-1 font-hand text-[26px] text-co">game over</p>
      <h2 id="gone-title" className="headword mt-1 text-[28px] leading-tight">
        The game screen closed
      </h2>
      <p id="gone-text" className="mt-2 text-[16px] leading-relaxed text-mute">
        The game can’t go on without its screen, so it ended for everyone.
      </p>
      {me && (
        <p className="mt-4 rounded-2xl border-2 border-ink bg-hl px-4 py-2 text-[18px] font-bold">
          You finished number {me.rank} with {me.score} points
        </p>
      )}
      <div className="mt-5 flex flex-col gap-2">
        <button ref={ok} type="button" onClick={onLeave} className="btn btn-primary min-h-[50px] text-[16px]">
          Join another game
        </button>
        <Link href="/" className="btn btn-ghost min-h-[46px] text-[15px]">
          Go to MIMO
        </Link>
      </div>
    </Modal>
  );
}

/**
 * Where this phone finished. While the board shows the winners one by one, the phone asks
 * the player to look up; then it shows their own place, big, so nobody has to find their name on the board.
 */
function Finish({
  me,
  total,
  fastest,
  words,
  onLeave,
}: {
  me: { rank: number; score: number } | null;
  total: number;
  fastest: boolean;
  /** After a detective case: the words it taught. */
  words?: { word: string; meaning: string; tr: string }[];
  onLeave: () => void;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => setOpen(true), calm ? 0 : 7000);
    return () => clearTimeout(t);
  }, []);
  if (!open || !me)
    return (
      <Middle>
        <p className="mm-write -rotate-1 font-hand text-[30px] text-co">game over</p>
        <p className="headword mt-3 text-[34px] leading-tight">Eyes on the board!</p>
        <p className="mt-2 text-[17px] text-mute">The winners are coming up…</p>
        <span className="mt-6 flex gap-2" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span key={i} className="pulse-dot h-3 w-3 rounded-full bg-co" style={{ animationDelay: `${i * 200}ms` }} />
          ))}
        </span>
        {!me && (
          <button type="button" onClick={onLeave} className="btn btn-primary mt-8">
            Join another game
          </button>
        )}
      </Middle>
    );
  const podium = me.rank <= 3;
  return (
    <Middle>
      <p className="mm-write -rotate-1 font-hand text-[28px] text-co">{me.rank === 1 ? "you won!" : podium ? "on the podium!" : "you finished"}</p>
      <div className={`mm-pop mt-3 grid h-[168px] w-[168px] place-items-center rounded-full border-[3px] border-ink shadow-[4px_5px_0_rgb(var(--ink))] ${me.rank === 1 ? "bg-hl" : me.rank === 2 ? "bg-co/20" : me.rank === 3 ? "bg-ok/25" : "bg-paper"}`}>
        <span className={`font-serif font-bold leading-none tabular-nums ${ordinal(me.rank).length <= 3 ? "text-[62px]" : ordinal(me.rank).length === 4 ? "text-[50px]" : "text-[42px]"}`}>{ordinal(me.rank)}</span>
      </div>
      <p className="mt-4 text-[20px] font-semibold">
        of {total} {total === 1 ? "player" : "players"}
      </p>
      <p className="mt-1 rounded-full border-2 border-ink bg-paper px-4 py-1 font-serif text-[26px] font-bold tabular-nums">{me.score} points</p>
      {fastest && (
        <p className="mm-pop mt-4 -rotate-2 rounded-xl border-2 border-ink bg-hl px-3 py-1 font-hand text-[22px] font-semibold">⚡ one of the fastest hands</p>
      )}
      {words && (
        <div className="mt-6 w-full max-w-[360px] rounded-2xl border-2 border-ink bg-paper p-3 text-left">
          <p className="font-hand text-[20px] leading-none text-co">words from the case</p>
          <ul className="mt-2 flex flex-col divide-y divide-line">
            {words.map((w) => (
              <li key={w.word} className="py-1.5 text-[15px] leading-snug">
                <b>{w.word}</b> {w.meaning && <span className="text-mute">= {w.meaning}</span>}{" "}
                <span lang="tr" className="text-mute">
                  · {w.tr}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <button type="button" onClick={onLeave} className="btn btn-primary mt-8">
        Join another game
      </button>
    </Middle>
  );
}

function Middle({ children }: { children: React.ReactNode }) {
  return <div className="my-auto flex flex-col items-center py-10 text-center">{children}</div>;
}
