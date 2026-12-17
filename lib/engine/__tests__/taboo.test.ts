import { describe, expect, it } from "vitest";
import deck from "@/lib/content/taboo.json";
import {
  canPass, currentRound, currentTeam, defaultSettings, endTurn, filterDeck, finishReview, isTabooGame, newGame, nextTurn,
  play, scores, setOutcome, standings, startTurn, tick, totalTurns, type TabooCard,
} from "../taboo";

const cards = deck as TabooCard[];
const seq = (vals: number[]) => { let i = 0; return () => vals[i++ % vals.length]; };

describe("taboo deck", () => {
  it("has sensible cards", () => {
    expect(cards.length).toBeGreaterThan(1500);
    for (const c of cards) {
      expect(c.t.length).toBeGreaterThanOrEqual(4);
      expect(c.t.length).toBeLessThanOrEqual(5);
      expect(new Set(c.t).size).toBe(c.t.length);
      expect(c.t).not.toContain(c.w);
      expect(["A1", "A2", "B1", "B2"]).toContain(c.l);
    }
  });
  it("filters by level or pack", () => {
    expect(filterDeck(cards, { levels: ["A1"], packIds: null }).every((c) => c.l === "A1")).toBe(true);
    const p = cards[0].p;
    expect(filterDeck(cards, { levels: [], packIds: [p] }).every((c) => c.p === p)).toBe(true);
  });
});

describe("taboo game", () => {
  it("plays a whole game", () => {
    let g = newGame({ ...defaultSettings(), rounds: 2, passes: 1 }, 50, seq([0.3, 0.7, 0.1]));
    expect(totalTurns(g)).toBe(4);
    expect(currentTeam(g)).toBe(0);
    g = startTurn(g);
    g = play(g, "correct");
    g = play(g, "correct");
    g = play(g, "pass");
    expect(canPass(g)).toBe(false);
    expect(play(g, "pass")).toBe(g);
    g = play(g, "taboo");
    g = tick(g, 59_000);
    expect(g.phase).toBe("turn");
    g = tick(g, 2_000);
    expect(g.phase).toBe("review");
    expect(play(g, "correct")).toBe(g);
    g = setOutcome(g, 3, "correct");
    g = finishReview(g);
    expect(g.phase).toBe("board");
    expect(scores(g)).toEqual([3, 0]);
    g = nextTurn(g);
    expect(currentTeam(g)).toBe(1);
    expect(currentRound(g)).toBe(1);
    g = finishReview(endTurn(play(startTurn(g), "taboo")));
    g = nextTurn(g);
    expect(currentRound(g)).toBe(2);
    g = finishReview(endTurn(startTurn(g)));
    g = finishReview(endTurn(startTurn(nextTurn(g))));
    expect(g.phase).toBe("over");
    expect(standings(g)[0]).toEqual({ team: 0, score: 3, place: 1 });
    expect(isTabooGame(JSON.parse(JSON.stringify(g)), 50)).toBe(true);
    expect(isTabooGame({ ...g, order: [1, 2] }, 50)).toBe(false);
  });
  it("gives teams on the same score the same place", () => {
    const g = newGame(defaultSettings(), 10);
    expect(standings(g).map((r) => r.place)).toEqual([1, 1]);
  });
});
