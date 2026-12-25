import { describe, expect, it } from "vitest";
import { HIGH, planMeeting, scene, type Plan } from "./palMeet";

const host = { x: 900, y: 800, left: 620, right: 960 };
const plans: Plan[] = [];
for (const game of [0, 0.4, 0.9])
  for (const back of [0, 0.9])
    for (const guest of [{ x: 300, y: 760 }, { x: 1500, y: 860 }]) for (const up of [20, 110]) plans.push(planMeeting({ guest, host, up, rolls: [game, back] }));

describe("two friends meet", () => {
  it("knows three games and both ways home", () => {
    expect(new Set(plans.map((p) => p.game)).size).toBe(3);
    expect(new Set(plans.map((p) => p.back)).size).toBe(2);
  });
  it("starts and ends at home, without a jump in between", () => {
    for (const p of plans) {
      let last = scene(p, 0);
      expect(last.guest.x).toBeCloseTo(p.from.x);
      expect(last.host.x).toBeCloseTo(p.was);
      let ms = 0;
      while (!last.done && ms < 30_000) {
        const now = scene(p, (ms += 16));
        for (const who of ["guest", "host"] as const) expect(Math.hypot(now[who].x - last[who].x, now[who].y - last[who].y), `${p.game} ${p.back} ${who} ${ms}`).toBeLessThan(14);
        // The one at home stays on its edge.
        expect(now.host.x).toBeGreaterThanOrEqual(host.left - 1);
        expect(now.host.x).toBeLessThanOrEqual(host.right + 1);
        expect(now.guest.y).toBeGreaterThanOrEqual(Math.min(p.from.y, p.at.y) - HIGH - 1);
        last = now;
      }
      expect(last.done).toBe(true);
      expect(ms).toBeLessThan(17_000);
      expect(last.guest).toMatchObject(p.from);
      expect(last.host.x).toBeCloseTo(p.at.x);
    }
  });
});
