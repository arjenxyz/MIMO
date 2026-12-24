import { describe, expect, it } from "vitest";
import { ACTS, MOST_ACTORS, enter, isOver, newWorld, step, type GameKind, type World } from "./emotePlay";
import { THING } from "./emoteArt";
import { EMOTE_NAMES } from "./emoteNames";

const run = (o: World, seconds: number, each?: () => void) => {
  for (let i = 0; i < seconds * 60 && !isOver(o); i++) {
    step(o, 1 / 60);
    each?.();
  }
};
const SCREENS = [
  [1360, 900, 820],
  [390, 844, 740],
  [320, 568, 470],
] as const;

describe("emoji that play", () => {
  it("knows what every emoji does, with things that are drawn", () => {
    expect(Object.keys(ACTS).sort()).toEqual(EMOTE_NAMES.map((e) => e.code).sort());
    for (const a of Object.values(ACTS)) for (const r of a.rain ?? []) for (const w of r.what) expect(w[0] === "~" || w in THING, w).toBe(true);
  });
  it("each one moves, stays near the screen, and goes away", () => {
    for (const { code } of EMOTE_NAMES)
      for (const [w, h, floor] of SCREENS) {
        const o = newWorld(w, h, floor, 96, 7);
        const a = enter(o, code, 200, 400)!;
        let far = 0;
        // One check at the end instead of thousands on the way.
        const wrong = new Set<string>();
        run(o, 25, () => {
          if (![a.x, a.y, a.vx, a.vy, a.rot, a.lift].every(Number.isFinite)) wrong.add("not a number");
          if (o.bits.length > 230) wrong.add("too many bits");
          if (!o.actors.length) return;
          far = Math.max(far, Math.abs(a.x - 200) + Math.abs(a.y - 400));
          if (a.y > floor + 25) wrong.add("under the floor");
          if (a.y <= -200) wrong.add("too high");
        });
        expect([...wrong], `${code} ${w}`).toEqual([]);
        expect(far, code).toBeGreaterThan(40);
        expect(isOver(o), `${code} ${w} is over`).toBe(true);
      }
  });
  it("two find each other, play every kind of game, and go", () => {
    const seen = new Set<GameKind>();
    EMOTE_NAMES.forEach((x, i) =>
      EMOTE_NAMES.slice(i).forEach((y, k) => {
        const [w, h, floor] = SCREENS[(i + k) % 3];
        const o = newWorld(w, h, floor, 96, i * 31 + k);
        enter(o, x.code, w * 0.3, h / 2);
        enter(o, y.code, w * 0.7, h / 2);
        let played = false;
        run(o, 40, () => {
          for (const g of o.games) {
            played = true;
            if (g.on) seen.add(g.kind);
          }
        });
        expect(played, `${x.code} ${y.code}`).toBe(true);
        expect(isOver(o), `${x.code} ${y.code} is over`).toBe(true);
      }),
    );
    expect([...seen].sort()).toEqual(["ball", "dance", "hug", "ride", "tag"]);
  });
  it("lets only a few in at a time", () => {
    const o = newWorld(400, 800, 700, 96, 1);
    for (let i = 0; i < 9; i++) enter(o, "duck-run", 100, 100);
    expect(o.actors).toHaveLength(MOST_ACTORS);
    expect(enter(o, "nobody", 1, 1)).toBeNull();
    run(o, 60);
    expect(isOver(o)).toBe(true);
  });
  it("is the same show for the same message", () => {
    const show = () => {
      const o = newWorld(800, 600, 500, 96, 42);
      enter(o, "mimo-party", 200, 300);
      run(o, 3);
      return o.actors.map((a) => [a.x, a.y]);
    };
    expect(show()).toEqual(show());
  });
});
