/** What a throw means. Speeds are in pixels a second; down is positive. */
export type Toss = "up" | "down" | "side" | "drop";

export function tossOf(vx: number, vy: number): Toss {
  if (vy < -450 && -vy > Math.abs(vx) * 0.6) return "up";
  if (vy > 600 && vy > Math.abs(vx) * 0.6) return "down";
  if (Math.abs(vx) > 700) return "side";
  return "drop";
}

export type Sample = { x: number; y: number; t: number };

/** The speed of a finger or a mouse at `now`, from its last 90 ms. A pause before letting go is no throw. */
export function speedOf(samples: Sample[], now: number, max = 2400): { x: number; y: number } {
  const near = samples.filter((s) => now - s.t <= 90);
  if (near.length < 2) return { x: 0, y: 0 };
  const a = near[0];
  const b = near[near.length - 1];
  const dt = Math.max(16, now - a.t) / 1000;
  const cut = (v: number) => Math.max(-max, Math.min(max, v));
  return { x: cut((b.x - a.x) / dt), y: cut((b.y - a.y) / dt) };
}
