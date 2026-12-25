"use client";

import { spell } from "@/lib/content/spell";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLearner } from "@/lib/store/LearnerProvider";
import { clearDraft, loadDraft, saveDraft } from "@/lib/store/draft";
import {
  canPass, currentCard, currentRound, currentTeam, endTurn, filterDeck, finishReview, isTabooGame, newGame, nextTurn,
  passesUsed, play, scores, setOutcome, setPaused, standings, startTurn, tick, totalTurns, turnScore,
  type TabooCard, type TabooGame, type TabooOutcome,
} from "@/lib/engine/taboo";
import { DECK, DRAFT_KEY, DRAFT_NAME, TEAM_COLORS, teamName } from "@/lib/taboo/shared";
import { playSound, setSoundOn, soundOn, unlockSound } from "@/lib/taboo/sound";
import { Icon } from "../../ui/Icon";
import { RunWater } from "../../ui/RunHead";
import { Loading } from "../../ui/Loading";
import { PondCard, PondEnd } from "@/app/ui/pond/PondScene";

const OUTCOME_LABEL: Record<TabooOutcome, string> = { correct: "Correct", taboo: "Taboo", pass: "Pass" };

function check(v: unknown): v is TabooGame {
  if (!v || typeof v !== "object") return false;
  const settings = (v as TabooGame).settings;
  return !!settings && Array.isArray(settings.levels) && isTabooGame(v, filterDeck(DECK, settings).length);
}

function joinNames(names: string[]) {
  return names.length <= 2 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

function signed(n: number) {
  return n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0";
}

export default function TabooPlay() {
  const router = useRouter();
  const { deviceId } = useLearner();
  const [game, setGame] = useState<TabooGame | null>(null);
  const [state, setState] = useState<"loading" | "none" | "ok">("loading");
  const [fx, setFx] = useState<{ kind: TabooOutcome; n: number } | null>(null);
  const [sound, setSound] = useState(true);

  useEffect(() => setSound(soundOn()), []);

  // Put the game back after a reload; a running turn comes back paused.
  useEffect(() => {
    if (!deviceId) return;
    const d = loadDraft(DRAFT_NAME, DRAFT_KEY, deviceId, check);
    if (d) {
      setGame(d.data.phase === "turn" ? setPaused(d.data, true) : d.data);
      setState("ok");
    } else setState("none");
  }, [deviceId]);

  useEffect(() => {
    if (game && deviceId) saveDraft(DRAFT_NAME, DRAFT_KEY, deviceId, game);
  }, [game, deviceId]);

  const deck = useMemo<TabooCard[]>(() => (game ? filterDeck(DECK, game.settings) : []), [game?.settings]); // eslint-disable-line react-hooks/exhaustive-deps

  const phase = game?.phase;
  const running = phase === "turn" && !game?.paused;

  // The clock.
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = now - last;
      last = now;
      setGame((g) => (g ? tick(g, dt) : g));
    }, 100);
    return () => window.clearInterval(id);
  }, [running]);

  // Sounds for the last ten seconds and the end of a turn.
  const secs = game ? Math.ceil(game.left / 1000) : 0;
  const prevPhase = useRef(phase);
  useEffect(() => {
    if (running && secs <= 10 && secs > 0) playSound("tick");
  }, [secs, running]);
  useEffect(() => {
    if (prevPhase.current === "turn" && phase === "review") playSound("end");
    if (prevPhase.current !== "over" && prevPhase.current !== undefined && phase === "over") playSound("win");
    prevPhase.current = phase;
  }, [phase]);

  // Keep the screen on while a turn runs.
  useEffect(() => {
    if (phase !== "turn") return;
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request("screen").then((l) => (lock = l)).catch(() => {});
    return () => void lock?.release().catch(() => {});
  }, [phase]);

  const gameRef = useRef(game);
  gameRef.current = game;

  const act = useCallback((o: TabooOutcome) => {
    const g = gameRef.current;
    if (!g || play(g, o) === g) return;
    setGame((cur) => (cur ? play(cur, o) : cur));
    playSound(o);
    setFx((f) => ({ kind: o, n: (f?.n ?? 0) + 1 }));
    if (o === "taboo" && navigator.vibrate) navigator.vibrate(120);
  }, []);

  const togglePause = useCallback(() => setGame((g) => (g && g.phase === "turn" ? setPaused(g, !g.paused) : g)), []);

  // Keys for a laptop on the board: → correct, ← taboo, ↓ pass, space pause.
  useEffect(() => {
    if (phase !== "turn") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === "arrowright" || k === "c") act("correct");
      else if (k === "arrowleft" || k === "t") act("taboo");
      else if (k === "arrowdown" || k === "p") act("pass");
      else if (k === " ") togglePause();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, act, togglePause]);

  if (state === "loading") return <Loading />;
  if (state === "none" || !game) {
    return (
      <PondEnd title="No game is open" note="Make teams and start a new game." act="stand">
        <Link href="/taboo/setup" className="btn btn-primary press min-h-[56px] text-[18px]">Set up a game</Link>
      </PondEnd>
    );
  }

  const s = game.settings;
  const team = currentTeam(game);
  const color = TEAM_COLORS[s.teams[team]?.color ?? 0];
  const flipSound = () => {
    const on = !sound;
    setSoundOn(on);
    setSound(on);
    if (on) unlockSound();
  };

  const top = (
    <header className="flex items-center gap-3">
      <Link href="/taboo" className="tap grid h-11 w-11 place-items-center rounded-xl text-mute hover:bg-soft hover:text-ink" aria-label="Leave the game (it stays saved)">
        <Icon name="back" size={20} />
      </Link>
      <span className="min-w-0 flex-1 truncate text-[14px] text-mute">
        Round {Math.min(currentRound(game), s.rounds)} of {s.rounds}
      </span>
      {phase === "turn" && (
        <button
          type="button"
          onClick={togglePause}
          className={`tap grid h-11 w-11 place-items-center rounded-xl hover:bg-soft hover:text-ink ${game.paused ? "bg-soft text-ink" : "text-mute"}`}
          aria-label={game.paused ? "Go on" : "Pause"}
        >
          <Icon name={game.paused ? "play" : "pause"} size={20} />
        </button>
      )}
      <button type="button" onClick={flipSound} aria-pressed={sound} className="tap grid h-11 w-11 place-items-center rounded-xl text-mute hover:bg-soft hover:text-ink" aria-label="Sound">
        <span className={sound ? "" : "opacity-40"}><Icon name="sound" size={20} /></span>
      </button>
    </header>
  );

  return (
    <div lang="en" className="isolate mx-auto flex min-h-[100dvh] max-w-[640px] flex-col px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-[max(12px,env(safe-area-inset-top))]">
      <RunWater />
      {top}
      {phase === "ready" && <Ready game={game} color={color} onStart={() => { unlockSound(); setFx(null); setGame(startTurn(game)); }} />}
      {phase === "turn" && <Turn game={game} deck={deck} color={color} fx={fx} onAct={act} onPause={togglePause} onEnd={() => setGame(endTurn(game))} />}
      {phase === "review" && <Review game={game} deck={deck} color={color} onSet={(i, o) => setGame(setOutcome(game, i, o))} onDone={() => setGame(finishReview(game))} />}
      {phase === "board" && <Board game={game} onNext={() => setGame(nextTurn(game))} />}
      {phase === "over" && (
        <Over
          game={game}
          onAgain={() => setGame(newGame(s, deck.length))}
          onNew={() => { clearDraft(DRAFT_NAME); router.push("/taboo/setup"); }}
        />
      )}
    </div>
  );
}

function TeamName({ game, team, className = "" }: { game: TabooGame; team: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: TEAM_COLORS[game.settings.teams[team].color] }} aria-hidden="true" />
      {teamName(game.settings, team)}
    </span>
  );
}

/** A short wavy pen line in the team's colour. */
function TeamLine({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 80 10" className="h-2.5 w-20" aria-hidden="true">
      <path d="M2 6c7-4 12-4 18 0s12 4 19 0 12-4 19 0 12 4 20-1" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

function Ready({ game, color, onStart }: { game: TabooGame; color: string; onStart: () => void }) {
  const team = currentTeam(game);
  const total = scores(game);
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-7 py-8 text-center" aria-live="polite">
      <div className="pop flex w-full flex-col items-center gap-2">
        <PondCard friends h={200} className="mb-5" />
        <span className="text-[18px] font-semibold text-co">Pass the phone to</span>
        <h1 className="headword mt-1 text-[42px] leading-tight sm:text-[54px]">{teamName(game.settings, team)}</h1>
        <TeamLine color={color} />
        <p className="mt-2 max-w-[360px] text-[16px] leading-relaxed text-mute">
          One player talks. The team guesses. You have {game.settings.seconds} seconds.
        </p>
      </div>
      <button type="button" onClick={onStart} className="rise sheen btn btn-primary min-h-[56px] w-full max-w-[360px] text-[18px]" style={{ animationDelay: "120ms" }}>
        Start the turn
      </button>
      {game.turns.length > 0 && (
        <ul className="rise flex flex-wrap justify-center gap-2 text-[14px]" style={{ animationDelay: "200ms" }} aria-label="Scores">
          {game.settings.teams.map((_, i) => (
            <li key={i} className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5">
              <TeamName game={game} team={i} className="text-mute" /> <span className="font-semibold tabular-nums">{total[i]}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Turn({ game, deck, color, fx, onAct, onPause, onEnd }: {
  game: TabooGame; deck: TabooCard[]; color: string; fx: { kind: TabooOutcome; n: number } | null;
  onAct: (o: TabooOutcome) => void; onPause: () => void; onEnd: () => void;
}) {
  const card = deck[currentCard(game)];
  const total = game.settings.seconds * 1000;
  const secs = Math.ceil(game.left / 1000);
  const low = secs <= 10;
  const turn = game.turns[game.turns.length - 1];
  const passesLeft = game.settings.passes === null ? null : game.settings.passes - passesUsed(turn);
  const passOk = canPass(game);
  const pts = turnScore(turn);

  return (
    <section className="flex flex-1 flex-col gap-4 pt-2">
      <h1 className="sr-only">{teamName(game.settings, turn.team)}&apos;s turn</h1>
      <div className="flex items-center gap-3">
        <TeamName game={game} team={turn.team} className="min-w-0 flex-1 truncate text-[17px] font-medium" />
        <span className="text-[14px] text-mute">This turn <span className="font-semibold tabular-nums text-ink">{signed(pts)}</span></span>
      </div>

      <div className="flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-soft" role="progressbar" aria-label="Time left" aria-valuemin={0} aria-valuemax={game.settings.seconds} aria-valuenow={secs}>
          <div
            className="tb-timer h-full rounded-full"
            style={{ width: `${(game.left / total) * 100}%`, background: low ? "rgb(var(--bad))" : color }}
          />
        </div>
        <span className={`w-12 text-right font-serif text-[26px] font-semibold tabular-nums ${low ? "tb-low text-bad" : ""}`} aria-hidden="true">{secs}</span>
      </div>

      <div className="relative flex flex-1 flex-col justify-center">
        {game.paused ? (
          <div className="tb-soft flex min-h-[320px] flex-col items-center justify-center gap-4 border-dashed p-6 text-center">
            <p className="tb-hand text-[30px]">paused</p>
            <p className="text-mute">The card is hidden. When you go on, you get a new card.</p>
            <div className="flex gap-2">
              <button type="button" onClick={onEnd} className="btn border border-line bg-paper font-medium">End the turn</button>
              <button type="button" onClick={onPause} className="btn btn-primary">Go on</button>
            </div>
          </div>
        ) : (
          <div
            key={`card-${game.next}`}
            className={`tb-card tb-panel relative flex min-h-[320px] flex-col items-center px-6 pb-6 pt-6 text-center ${fx?.kind === "taboo" ? "tb-after-taboo" : ""}`}
          >
            <span className="absolute right-4 top-4 rounded-full border border-line px-2 py-0.5 text-[12px] text-mute">{card.l}</span>
            <span className="text-[17px] first-letter:uppercase leading-none text-co">Say this</span>
            <h2 className="headword mt-2 break-words text-[44px] leading-[1.05] sm:text-[56px]" aria-live="polite">
              {spell(card.w)}
            </h2>
            <div className="my-5 w-full border-t border-dashed border-line" aria-hidden="true" />
            <span className="text-[17px] first-letter:uppercase leading-none text-bad">Don&apos;t say</span>
            <ul className="mt-2 flex flex-col gap-1.5 text-[21px] leading-snug sm:text-[24px]">
              {card.t.map((t, i) => (
                <li key={t} className="tb-word" style={{ animationDelay: `${60 + i * 35}ms` }}>{/* "march" under "walk" is not the month. */ t === "march" && spell(card.w) === card.w ? t : spell(t)}</li>
              ))}
            </ul>
          </div>
        )}
        {fx && !game.paused && (
          <span
            key={`fx-${fx.n}`}
            className={`tb-float pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-full px-3 py-1 text-[15px] font-semibold ${
              fx.kind === "correct" ? "bg-okbg text-ok" : fx.kind === "taboo" ? "bg-badbg text-bad" : "bg-soft text-mute"
            }`}
            aria-hidden="true"
          >
            {fx.kind === "correct" ? "+1" : fx.kind === "taboo" ? "−1" : "Pass"}
          </span>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button type="button" onClick={() => onAct("taboo")} disabled={game.paused} className="press btn min-h-[64px] flex-col gap-0 rounded-[18px] border border-bad/35 bg-badbg px-2 text-bad">
          <span className="text-[17px]">Taboo</span>
          <span className="text-[12px] font-medium">−1</span>
        </button>
        <button type="button" onClick={() => onAct("pass")} disabled={game.paused || !passOk} className="press btn min-h-[64px] flex-col gap-0 rounded-[18px] border border-line bg-paper px-2">
          <span className="text-[17px]">Pass</span>
          <span className="text-[12px] font-normal text-mute">{passesLeft === null ? "any" : `${passesLeft} left`}</span>
        </button>
        <button type="button" onClick={() => onAct("correct")} disabled={game.paused} className="press btn min-h-[64px] flex-col gap-0 rounded-[18px] border border-ok/35 bg-okbg px-2 text-ok">
          <span className="text-[17px]">Correct</span>
          <span className="text-[12px] font-medium">+1</span>
        </button>
      </div>
    </section>
  );
}

function Review({ game, deck, color, onSet, onDone }: {
  game: TabooGame; deck: TabooCard[]; color: string; onSet: (i: number, o: TabooOutcome) => void; onDone: () => void;
}) {
  const turn = game.turns[game.turns.length - 1];
  const pts = turnScore(turn);
  return (
    <section className="flex flex-1 flex-col gap-4 py-4" aria-labelledby="review-h">
      <div className="pop flex flex-col items-center text-center">
        <span className="text-[18px] font-semibold text-co">Time&apos;s up!</span>
        <h1 id="review-h" className="headword mt-2 text-[32px] leading-tight">
          {teamName(game.settings, turn.team)} {signed(pts)}
        </h1>
        <TeamLine color={color} />
      </div>
      {turn.plays.length === 0 ? (
        <p className="tb-soft border-dashed p-5 text-center text-mute">No cards were played in this turn.</p>
      ) : (
        <>
          <p className="text-[14px] text-mute">Is a result wrong? Change it here.</p>
          <ul className="flex flex-col gap-2">
            {turn.plays.map((p, i) => (
              <li key={i} className="rise tb-soft flex flex-wrap items-center gap-2 rounded-[18px] px-4 py-2.5" style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}>
                <span className="min-w-0 flex-1 truncate font-serif text-[19px]">{spell(deck[p.card]?.w ?? "")}</span>
                <span className="flex gap-1" role="group" aria-label={`Result for ${deck[p.card]?.w}`}>
                  {(["correct", "taboo", "pass"] as TabooOutcome[]).map((o) => (
                    <button
                      key={o}
                      type="button"
                      aria-pressed={p.outcome === o}
                      onClick={() => onSet(i, o)}
                      className={`tap min-h-[36px] rounded-full border px-3 text-[13px] font-medium transition-colors ${
                        p.outcome === o
                          ? o === "correct"
                            ? "border-ok/40 bg-okbg text-ok"
                            : o === "taboo"
                              ? "border-bad/40 bg-badbg text-bad"
                              : "border-transparent bg-soft text-ink"
                          : "border-transparent text-mute hover:text-ink"
                      }`}
                    >
                      {OUTCOME_LABEL[o]}
                    </button>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <button type="button" onClick={onDone} className="btn btn-primary mt-auto w-full md:mt-10 min-h-[56px] text-[17px]">
        {game.turns.length >= totalTurns(game) ? "See who won" : "See the scores"}
      </button>
    </section>
  );
}

function Board({ game, onNext }: { game: TabooGame; onNext: () => void }) {
  const total = scores(game);
  const best = Math.max(1, ...total);
  const next = currentTeam(game);
  return (
    <section className="flex flex-1 flex-col gap-5 py-4" aria-labelledby="board-h">
      <div className="pop">
        <span className="text-[16px] font-semibold text-co">After turn {game.turns.length} of {totalTurns(game)}</span>
        <h1 id="board-h" className="headword mt-1 text-[32px]">
          Scores
        </h1>
      </div>
      <ul className="flex flex-col gap-3">
        {game.settings.teams.map((t, i) => (
          <li key={i} className="flex flex-col gap-1.5">
            <span className="flex items-baseline justify-between gap-3">
              <TeamName game={game} team={i} className="font-medium" />
              <span className="font-serif text-[24px] font-semibold tabular-nums">
                <CountUp to={total[i]} />
              </span>
            </span>
            <span className="h-2.5 overflow-hidden rounded-full bg-soft">
              <span className="tb-bar block h-full rounded-full" style={{ width: `${(Math.max(0, total[i]) / best) * 100}%`, background: TEAM_COLORS[t.color], animationDelay: `${i * 70}ms` }} />
            </span>
          </li>
        ))}
      </ul>
      <button type="button" onClick={onNext} className="btn btn-primary mt-auto w-full md:mt-10 min-h-[56px] text-[17px]">
        Next: {teamName(game.settings, next)}
      </button>
    </section>
  );
}

function Over({ game, onAgain, onNew }: { game: TabooGame; onAgain: () => void; onNew: () => void }) {
  const rows = standings(game);
  const winners = rows.filter((r) => r.place === 1);
  const best = Math.max(1, ...rows.map((r) => r.score));
  return (
    <section className="flex flex-1 flex-col gap-6 py-6" aria-labelledby="over-h">
      <div className="pop text-center">
        <PondCard friends act="hop" h={210} className="mb-5" />
        <span className="text-[18px] font-semibold text-co">Game over</span>
        <h1 id="over-h" className="headword mt-2 text-[38px] leading-tight sm:text-[48px]">
          {winners.length === 1 ? (
            <>
              {teamName(game.settings, winners[0].team)} wins
            </>
          ) : (
            "It's a tie"
          )}
        </h1>
        {winners.length > 1 && <p className="mt-1 text-mute">{joinNames(winners.map((w) => teamName(game.settings, w.team)))} share first place.</p>}
      </div>
      <ol className="flex flex-col gap-2">
        {rows.map((r, i) => (
          <li
            key={r.team}
            className={`rise flex items-center gap-3 px-4 py-3 ${r.place === 1 ? "tb-panel bg-hl/30" : "tb-soft"}`}
            style={{ animationDelay: `${150 + i * 90}ms` }}
          >
            <span className="w-6 text-[21px] first-letter:uppercase leading-none text-co">{r.place}.</span>
            <span className="min-w-0 flex-1">
              <TeamName game={game} team={r.team} className="font-medium" />
              <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-soft">
                <span className="tb-bar block h-full rounded-full" style={{ width: `${(Math.max(0, r.score) / best) * 100}%`, background: TEAM_COLORS[game.settings.teams[r.team].color], animationDelay: `${200 + i * 90}ms` }} />
              </span>
            </span>
            <span className="font-serif text-[28px] font-semibold tabular-nums">
              <CountUp to={r.score} />
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-auto grid gap-2 sm:grid-cols-2 md:mt-10">
        <button type="button" onClick={onNew} className="btn btn-ghost min-h-[52px]">
          New game
        </button>
        <button type="button" onClick={onAgain} className="btn btn-primary min-h-[52px]">Play again</button>
      </div>
    </section>
  );
}

/** A score that counts up when it appears; it shows at once under reduced motion. */
function CountUp({ to }: { to: number }) {
  const [n, setN] = useState(to);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || to === 0) {
      setN(to);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - start) / 700));
      setN(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    setN(0);
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{n < 0 ? `−${Math.abs(n)}` : n}</>;
}
