/**
 * How Mimo moves on the message box: it stands on the top edge (y = 0; up is negative), and it can be
 * picked up and thrown. Only numbers here; the drawing is in ChatPal.
 */
export type Air = { x: number; y: number; vx: number; vy: number; /** Degrees. */ turn: number; mode: "fall" | "roll" | "glide"; /** ms in this mode. */ age: number; /** Thrown up: at the top the parachute opens. */ chute: boolean };
export type Room = { left: number; right: number; /** The highest place, a negative number. */ top: number };
/** hit: it met the box this hard and jumps again; land: it stands; open: the parachute. */
export type AirEvent = { kind: "hit" | "land"; speed: number } | { kind: "open" } | null;

export const GRAVITY = 2300;
/** From this height on a parachute is worth it. */
const HIGH = -150;

export function throwPal(x: number, y: number, vx: number, vy: number): Air {
  const up = vy < -450 && -vy > Math.abs(vx) * 0.6;
  const side = !up && Math.abs(vx) > 650;
  return { x, y, vx, vy, turn: 0, mode: side ? "roll" : "fall", age: 0, chute: up };
}

export function stepAir(a: Air, dt: number, room: Room): { air: Air; event: AirEvent } {
  const n = { ...a, age: a.age + dt * 1000 };
  let event: AirEvent = null;
  if (n.mode === "glide") {
    // The cloth opens, then it swings down slowly.
    n.vy += (105 - n.vy) * Math.min(1, dt * 7);
    n.vx = Math.cos(n.age / 620) * 34;
    n.turn = Math.sin(n.age / 620) * 9 * Math.min(1, -n.y / 60);
  } else {
    n.vy += GRAVITY * dt;
    if (n.mode === "roll") n.turn += n.vx * 0.55 * dt;
    else n.turn = Math.max(-20, Math.min(20, n.vx * 0.02));
  }
  n.x += n.vx * dt;
  n.y += n.vy * dt;
  if (n.x < room.left || n.x > room.right) {
    n.x = Math.max(room.left, Math.min(room.right, n.x));
    n.vx *= -0.7;
  }
  if (n.y < room.top) {
    n.y = room.top;
    n.vy = Math.abs(n.vy) * 0.25;
  }
  if (n.mode === "fall" && n.chute && n.vy > -40) {
    n.chute = false;
    if (n.y < HIGH) {
      n.mode = "glide";
      n.age = 0;
      return { air: n, event: { kind: "open" } };
    }
  }
  if (n.y >= 0 && n.vy >= 0) {
    const speed = n.vy;
    n.y = 0;
    if (speed > 480 && n.mode !== "glide") {
      n.vy = -speed * 0.36;
      n.vx *= 0.62;
      event = { kind: "hit", speed };
    } else {
      n.vx = n.vy = n.turn = 0;
      event = { kind: "land", speed };
    }
  }
  return { air: n, event };
}

/** What Mimo does next while nobody plays with it. `roll` is a random number from 0 to 1. */
export type Idle = "wait" | "walk" | "look" | "hop" | "peek" | "fly";
export function nextIdle(roll: number, typing: boolean): Idle {
  // Someone writes: no show now.
  if (typing) return roll < 0.8 ? "wait" : "look";
  return roll < 0.32 ? "wait" : roll < 0.6 ? "walk" : roll < 0.74 ? "look" : roll < 0.85 ? "hop" : roll < 0.95 ? "peek" : "fly";
}
