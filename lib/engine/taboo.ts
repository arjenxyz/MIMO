/**
 * Taboo for a classroom: teams take turns on one device. One player describes
 * the word on the card without saying it or the words under it; their team
 * guesses before the time runs out.
 */

export type TabooCard = { w: string; l: string; p: string; t: string[] };
export type TabooLevel = "A1" | "A2" | "B1" | "B2";
export const TABOO_LEVELS: TabooLevel[] = ["A1", "A2", "B1", "B2"];

export type TabooOutcome = "correct" | "taboo" | "pass";

export type TabooTeam = { name: string; color: number };

export type TabooSettings = {
  teams: TabooTeam[];
  /** Seconds in one turn. */
  seconds: number;
  /** Turns each team plays. */
  rounds: number;
  /** Passes a team may use in one turn; null for no limit. */
  passes: number | null;
  /** Card source: CEFR levels, or the learner's own packs. */
  levels: TabooLevel[];
  packIds: string[] | null;
};

export type TabooPlay = { card: number; outcome: TabooOutcome };

export type TabooTurn = { team: number; plays: TabooPlay[] };

export type TabooPhase = "ready" | "turn" | "review" | "board" | "over";

export type TabooGame = {
  settings: TabooSettings;
  /** Indexes into the filtered deck, in drawing order. */
  order: number[];
  /** Next position in `order`. */
  next: number;
  turns: TabooTurn[];
  phase: TabooPhase;
  /** Milliseconds left in the running turn. */
  left: number;
  paused: boolean;
};

export const TEAM_NAMES = ["Red", "Blue", "Green", "Yellow", "Purple", "Orange"];

export function defaultSettings(): TabooSettings {
  return {
    teams: [
      { name: "Red team", color: 0 },
      { name: "Blue team", color: 1 },
    ],
    seconds: 60,
    rounds: 3,
    passes: 3,
    levels: ["A1", "A2"],
    packIds: null,
  };
}

/** Cards that fit the chosen source. */
export function filterDeck(deck: TabooCard[], s: Pick<TabooSettings, "levels" | "packIds">): TabooCard[] {
  if (s.packIds) {
    const ids = new Set(s.packIds);
    return deck.filter((c) => ids.has(c.p));
  }
  const levels = new Set<string>(s.levels);
  return deck.filter((c) => levels.has(c.l));
}

/** A shuffled drawing order for `n` cards. */
export function shuffled(n: number, random: () => number = Math.random): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function newGame(settings: TabooSettings, deckSize: number, random: () => number = Math.random): TabooGame {
  return { settings, order: shuffled(deckSize, random), next: 0, turns: [], phase: "ready", left: settings.seconds * 1000, paused: false };
}

export const totalTurns = (g: TabooGame) => g.settings.rounds * g.settings.teams.length;

/** The team whose turn is next (or running). */
export function currentTeam(g: TabooGame): number {
  const done = g.phase === "turn" || g.phase === "review" ? g.turns.length - 1 : g.turns.length;
  return done % g.settings.teams.length;
}

/** Which round (1-based) the current or next turn is in. */
export function currentRound(g: TabooGame): number {
  const done = g.phase === "turn" || g.phase === "review" ? g.turns.length - 1 : g.turns.length;
  return Math.floor(done / g.settings.teams.length) + 1;
}

/** The card on screen during a turn: the next one in the drawing order. */
export function currentCard(g: TabooGame): number {
  return g.order[g.next % g.order.length];
}

export function startTurn(g: TabooGame): TabooGame {
  if (g.phase !== "ready") return g;
  return { ...g, phase: "turn", left: g.settings.seconds * 1000, paused: false, turns: [...g.turns, { team: currentTeam(g), plays: [] }] };
}

export function passesUsed(turn: TabooTurn | undefined) {
  return turn ? turn.plays.filter((p) => p.outcome === "pass").length : 0;
}

export function canPass(g: TabooGame): boolean {
  if (g.settings.passes === null) return true;
  return passesUsed(g.turns[g.turns.length - 1]) < g.settings.passes;
}

export function play(g: TabooGame, outcome: TabooOutcome): TabooGame {
  if (g.phase !== "turn" || g.paused || g.left <= 0) return g;
  if (outcome === "pass" && !canPass(g)) return g;
  const turns = g.turns.slice();
  const last = turns[turns.length - 1];
  turns[turns.length - 1] = { ...last, plays: [...last.plays, { card: currentCard(g), outcome }] };
  return { ...g, turns, next: g.next + 1 };
}

export function tick(g: TabooGame, ms: number): TabooGame {
  if (g.phase !== "turn" || g.paused) return g;
  const left = Math.max(0, g.left - ms);
  // The card left on screen was seen by the team that just played, so it is set aside.
  return left === 0 ? { ...g, left, phase: "review", next: g.next + 1 } : { ...g, left };
}

export function endTurn(g: TabooGame): TabooGame {
  return g.phase === "turn" ? { ...g, left: 0, phase: "review", next: g.next + 1 } : g;
}

/**
 * Pause or go on. The card is hidden while paused, and going on draws a new
 * card (the old one is skipped with no points), so a pause is a real break
 * and not extra time to think about the card.
 */
export function setPaused(g: TabooGame, paused: boolean): TabooGame {
  if (g.phase !== "turn" || g.paused === paused) return g;
  return paused ? { ...g, paused } : { ...g, paused, next: g.next + 1 };
}

/** Change one result during the review, if the class disagrees. */
export function setOutcome(g: TabooGame, index: number, outcome: TabooOutcome): TabooGame {
  if (g.phase !== "review") return g;
  const turns = g.turns.slice();
  const last = turns[turns.length - 1];
  if (!last.plays[index]) return g;
  turns[turns.length - 1] = { ...last, plays: last.plays.map((p, i) => (i === index ? { ...p, outcome } : p)) };
  return { ...g, turns };
}

export function finishReview(g: TabooGame): TabooGame {
  if (g.phase !== "review") return g;
  return { ...g, phase: g.turns.length >= totalTurns(g) ? "over" : "board" };
}

export function nextTurn(g: TabooGame): TabooGame {
  return g.phase === "board" ? { ...g, phase: "ready", left: g.settings.seconds * 1000 } : g;
}

export const points = (o: TabooOutcome) => (o === "correct" ? 1 : o === "taboo" ? -1 : 0);

export function turnScore(t: TabooTurn): number {
  return t.plays.reduce((n, p) => n + points(p.outcome), 0);
}

export function scores(g: TabooGame): number[] {
  const s = g.settings.teams.map(() => 0);
  for (const t of g.turns) s[t.team] += turnScore(t);
  return s;
}

/** Teams in order of score; teams on the same score share a place. */
export function standings(g: TabooGame): { team: number; score: number; place: number }[] {
  const s = scores(g);
  const rows = s.map((score, team) => ({ team, score })).sort((a, b) => b.score - a.score || a.team - b.team);
  return rows.map((r) => ({ ...r, place: rows.findIndex((x) => x.score === r.score) + 1 }));
}

/** Checks a saved game before it is put back on screen. */
export function isTabooGame(v: unknown, deckSize: number): v is TabooGame {
  if (!v || typeof v !== "object") return false;
  const g = v as TabooGame;
  const s = g.settings;
  const okInt = (n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 0;
  return (
    !!s &&
    Array.isArray(s.teams) &&
    s.teams.length >= 2 &&
    s.teams.length <= 6 &&
    s.teams.every((t) => typeof t?.name === "string" && okInt(t.color)) &&
    okInt(s.seconds) &&
    okInt(s.rounds) &&
    (s.passes === null || okInt(s.passes)) &&
    Array.isArray(g.order) &&
    g.order.length === deckSize &&
    g.order.every((i) => okInt(i) && i < deckSize) &&
    okInt(g.next) &&
    Array.isArray(g.turns) &&
    g.turns.every((t) => okInt(t.team) && t.team < s.teams.length && Array.isArray(t.plays) && t.plays.every((p) => okInt(p.card) && p.card < deckSize && ["correct", "taboo", "pass"].includes(p.outcome))) &&
    ["ready", "turn", "review", "board", "over"].includes(g.phase) &&
    typeof g.left === "number" &&
    typeof g.paused === "boolean"
  );
}
