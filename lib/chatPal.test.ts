import { describe, expect, it } from "vitest";
import { nextIdle, stepAir, throwPal, type Air, type AirEvent, type Room } from "./chatPal";

const room: Room = { left: 0, right: 600, top: -500 };
/** Runs a throw until Mimo stands again. */
function run(a: Air) {
  const events: NonNullable<AirEvent>[] = [];
  let top = 0;
  let steps = 0;
  for (; steps < 2000; steps++) {
    const r = stepAir(a, 1 / 60, room);
    a = r.air;
    top = Math.min(top, a.y);
    expect(a.x).toBeGreaterThanOrEqual(room.left);
    expect(a.x).toBeLessThanOrEqual(room.right);
    expect(a.y).toBeGreaterThanOrEqual(room.top);
    expect(a.y).toBeLessThanOrEqual(0);
    if (r.event) events.push(r.event);
    if (r.event?.kind === "land") break;
  }
  return { a, events, top, seconds: steps / 60 };
}

describe("Mimo on the message box", () => {
  it("falls on the box when it is let go, and stands straight", () => {
    const r = run(throwPal(300, -120, 0, 0));
    expect(r.events.at(-1)?.kind).toBe("land");
    expect(r.a).toMatchObject({ y: 0, vx: 0, vy: 0, turn: 0 });
    expect(r.seconds).toBeLessThan(2);
  });
  it("comes down with a parachute when it is thrown up high, and without one from a small jump", () => {
    const high = run(throwPal(300, -80, 40, -1500));
    expect(high.events.some((e) => e.kind === "open")).toBe(true);
    expect(high.seconds).toBeGreaterThan(2);
    expect(high.seconds).toBeLessThan(8);
    expect(run(throwPal(300, -10, 0, -500)).events.some((e) => e.kind === "open")).toBe(false);
  });
  it("never leaves the chat, however hard the throw is", () => {
    for (const [vx, vy] of [[2400, -2400], [-2400, 2400], [2400, 0], [0, -2400], [-2400, -300]]) expect(run(throwPal(590, -200, vx, vy)).events.at(-1)?.kind).toBe("land");
  });
  it("rolls when it is thrown to the side, and hits the box when thrown down", () => {
    expect(throwPal(0, 0, 900, 0).mode).toBe("roll");
    const down = run(throwPal(300, -100, 0, 2000));
    expect(down.events[0]).toMatchObject({ kind: "hit" });
    expect((down.events[0] as { speed: number }).speed).toBeGreaterThan(1700);
  });
  it("keeps still while someone writes", () => {
    for (let r = 0; r < 1; r += 0.05) expect(["wait", "look"]).toContain(nextIdle(r, true));
    expect(new Set(Array.from({ length: 100 }, (_, i) => nextIdle(i / 100, false))).size).toBe(6);
  });
});
