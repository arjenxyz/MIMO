"use client";

import { useEffect, useRef } from "react";
import { nextIdle, stepAir, throwPal, type Air } from "@/lib/chatPal";
import { GEAR_H, GEAR_W, GEAR_X, GEAR_Y, gearFrame, type Gear } from "@/lib/palGear";
import { join, type Spot } from "@/lib/palMeet";
import { speedOf, type Sample } from "@/lib/palToss";
import { DUCK_COLORS, duckFrame } from "@/lib/pixelFriends";
import { PAL_COLORS, PAL_H, PAL_W, palFrame, type Pose } from "@/lib/pixelPal";
import { useTheme } from "../ui/pond/useTheme";

const FRAME = 140;
const S = 2;
const W = PAL_W * S;
const H = PAL_H * S;
/** The body in the middle of the picture; the rest is air for the sprout and the sleep signs. */
const BODY = { x: 7 * S, w: 12 * S };
/** So long after the last sign of life on the page Mimo goes to sleep. */
const SLEEPY = 60_000;

type Mode = "ground" | "held" | "air" | "peek" | "fly" | "meet";

const BALL = [".RR.", "RRWW", "WWRR", ".RR."];

const draw = (ctx: CanvasRenderingContext2D, rows: string[], flip: boolean, colors: Record<string, string> = PAL_COLORS) => {
  const w = ctx.canvas.width;
  ctx.clearRect(0, 0, w, ctx.canvas.height);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === ".") continue;
      ctx.fillStyle = colors[row[x]];
      ctx.fillRect(flip ? w - 1 - x : x, y, 1, 1);
    }
  });
};

/**
 * Mimo on the top edge of the message box. Left alone it breathes, looks around, walks a little, hides
 * behind the box and looks out, and sleeps when nobody is there. It looks at the mouse, keeps still while
 * someone writes and jumps when a message goes out. A tap makes it jump, fly a little or hide. It can be picked up and thrown: up it comes back with
 * a parachute, down it is flat for a moment, to the side it rolls and gets dizzy.
 * Decoration only: a screen reader and the keyboard don't meet it.
 */
export function ChatPal({ who = "mimo", away = false, typing = false, sent = 0 }: { /** Mimo, or its friend the duck. In a watch room the two visit each other (palMeet). */ who?: "mimo" | "duck"; /** It is not here; it only comes to visit. */ away?: boolean; /** Something is in the box. */ typing?: boolean; /** Goes up with each message sent. */ sent?: number }) {
  const layer = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const spin = useRef<HTMLSpanElement>(null);
  const body = useRef<HTMLCanvasElement>(null);
  const gear = useRef<HTMLCanvasElement>(null);
  const hand = useRef<HTMLSpanElement>(null);
  const ball = useRef<HTMLCanvasElement>(null);
  const theme = useTheme();
  const worn = useRef(theme);
  worn.current = theme;
  const writes = useRef(typing);
  const cheer = useRef<() => void>(() => {});
  const wake = useRef<() => void>(() => {});

  useEffect(() => {
    writes.current = typing;
    if (typing) wake.current();
  }, [typing]);
  const before = useRef(sent);
  useEffect(() => {
    if (sent !== before.current) cheer.current();
    before.current = sent;
  }, [sent]);

  useEffect(() => {
    const air = layer.current;
    const el = box.current;
    const grip = hand.current;
    const ctx = body.current?.getContext("2d");
    const extraCtx = gear.current?.getContext("2d");
    if (!air || !el || !grip || !ctx || !extraCtx) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const pos = { x: Math.max(0, air.clientWidth - W - 34), y: 0 };
    let mode: Mode = "ground";
    let tick = 0;
    let flip = true;
    let turn = 0;
    /** Flat after a fall: 0 is normal. */
    let flat = 0;
    let wait = 20;
    let goal: number | null = null;
    let hops = 0;
    let dizzy = 0;
    let deep = 0;
    let seen = Date.now();
    let raf = 0;
    let last = 0;
    let painted = 0;
    let fall: Air | null = null;
    let extra: Omit<Gear, "tick"> = {};
    let bare = true;

    const under = air.closest("[data-pal-room]");
    /** Where it may go: over the box, and up to the top of the chat. */
    const room = () => {
      const me = air.getBoundingClientRect();
      // Under a video it stays in the box below the player.
      const top = under ? under.getBoundingClientRect().top - 70 : (air.closest("section")?.getBoundingClientRect().top ?? 0);
      return { left: -BODY.x, right: Math.max(0, air.clientWidth - BODY.x - BODY.w), top: Math.min(-60, top + 70 + H - me.bottom) };
    };
    const show = () => {
      el.style.transform = `translate(${Math.round(pos.x)}px, ${Math.round(pos.y)}px)`;
      if (spin.current) spin.current.style.transform = turn || flat ? `rotate(${turn.toFixed(1)}deg) scale(${(1 + flat * 0.7).toFixed(3)}, ${(1 - flat).toFixed(3)})` : "";
      // Behind the box: what is under its edge can't be seen.
      const roof = under ? Math.round(under.getBoundingClientRect().top - air.getBoundingClientRect().top) : -3000;
      air.style.clipPath = mode === "peek" ? `inset(${roof}px -3000px 0 -3000px)` : under && mode !== "ground" ? `inset(${roof}px -3000px -3000px -3000px)` : "";
    };
    const paint = (act: Pose["act"]) => {
      const turned = act === "stand" || act === "walk" || act === "hop" || act === "fly";
      if (who === "duck") draw(ctx, duckFrame({ act, tick }), !flip, DUCK_COLORS);
      else draw(ctx, palFrame({ act, tick, hat: worn.current?.hat }), turned && flip);
      const some = extra.chute || extra.dizzy;
      if (some) draw(extraCtx, gearFrame({ ...extra, silk: worn.current?.silk, tick }), false);
      else if (!bare) extraCtx.clearRect(0, 0, GEAR_W, GEAR_H);
      bare = !some;
    };

    // --- left alone ----------------------------------------------------------------
    const settle = () => {
      mode = "ground";
      fall = null;
      extra = {};
      turn = 0;
      goal = null;
      pos.y = 0;
      wait = 12 + Math.floor(Math.random() * 20);
    };
    const step = () => {
      if (away || mode === "held" || mode === "air" || mode === "meet") return;
      tick++;
      const r = room();
      pos.x = Math.min(r.right, Math.max(r.left, pos.x));
      if (mode === "peek") {
        // Down behind the box, then only the eyes over the edge, a look to both sides, and up again.
        deep++;
        const to = deep < 5 ? deep * 7 : deep < 13 ? 32 : deep < 16 ? 32 - (deep - 12) * 6 : deep < 31 ? 10 : Math.max(0, 10 - (deep - 30) * 5);
        if (deep === 20 || deep === 26) flip = !flip;
        pos.y = to;
        paint("stand");
        show();
        if (deep > 30 && to === 0) {
          settle();
          hops = 6;
        }
        return;
      }
      if (mode === "fly") {
        // A little round with the sprout as a propeller.
        deep++;
        const to = goal ?? pos.x;
        pos.x += Math.sign(to - pos.x) * Math.min(5, Math.abs(to - pos.x));
        flip = to < pos.x;
        pos.y = -Math.sin(Math.min(1, deep / 26) * Math.PI) * 46;
        paint("fly");
        show();
        if (deep >= 26) settle();
        return;
      }
      if (flat > 0) flat = flat < 0.05 ? 0 : flat * 0.55;
      if (dizzy > 0) {
        extra = --dizzy > 0 ? { dizzy: true } : {};
        paint(dizzy > 0 ? "dizzy" : "stand");
        return show();
      }
      if (hops > 0) {
        hops--;
        pos.y = -[0, 4, 7, 8, 7, 4][hops % 6] * 1.5;
        paint("hop");
        if (hops === 0) pos.y = 0;
        return show();
      }
      pos.y = 0;
      if (Date.now() - seen > SLEEPY && !writes.current) {
        paint("sleep");
        return show();
      }
      if (goal !== null) {
        const gap = goal - pos.x;
        if (Math.abs(gap) < S) goal = null;
        else {
          flip = gap < 0;
          pos.x += Math.sign(gap) * S;
          paint("walk");
          return show();
        }
      }
      paint("stand");
      show();
      if (--wait > 0) return;
      const next = nextIdle(Math.random(), writes.current);
      wait = 14 + Math.floor(Math.random() * 28);
      if (next === "look") flip = !flip;
      else if (next === "hop") hops = 6;
      else if (next === "walk" || next === "fly") {
        // It likes the right half: the words begin on the left.
        goal = Math.round(r.right - Math.random() * Math.min(260, (r.right - r.left) * 0.55));
        if (next === "fly") {
          mode = "fly";
          deep = 0;
        }
      } else if (next === "peek") {
        mode = "peek";
        deep = 0;
      }
    };

    // --- picked up and thrown --------------------------------------------------------
    const finger = { id: -1, x: 0, y: 0, offX: 0, offY: 0, startX: 0, startY: 0, moved: false };
    let trail: Sample[] = [];
    let shakes: number[] = [];
    let taps = 0;
    let way = 0;
    const picture = (now: number, act: Pose["act"]) => {
      if (now - painted < 70) return;
      painted = now;
      tick++;
      paint(act);
    };
    const fly = (now: number) => {
      const dt = Math.min(0.034, (now - last) / 1000);
      last = now;
      if (!fall) return;
      const { air: next, event } = stepAir(fall, dt, room());
      fall = next;
      pos.x = next.x;
      pos.y = next.y;
      turn = next.turn;
      flat = Math.max(0, flat - dt * 3.2);
      if (event?.kind === "open") extra = { chute: true };
      if (event?.kind === "hit" || event?.kind === "land") flat = Math.min(0.5, event.speed / 3200);
      if (event?.kind === "hit" && event.speed > 1500) dizzy = 16;
      if (event?.kind === "land") {
        const rolled = next.mode === "roll";
        const soft = next.mode === "glide";
        settle();
        if (rolled) dizzy = 20;
        if (soft) hops = 6;
        paint(dizzy ? "dizzy" : "stand");
        return show();
      }
      show();
      picture(now, next.mode === "glide" ? "glide" : next.mode === "roll" || dizzy ? "dizzy" : "held");
      raf = requestAnimationFrame(fly);
    };
    const hold = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const me = air.getBoundingClientRect();
      const r = room();
      const x = Math.min(r.right + 14, Math.max(r.left - 14, finger.x - me.left - finger.offX));
      const y = Math.min(H * 0.8, Math.max(r.top, finger.y - me.bottom - finger.offY));
      // It follows the hand a little late and swings like something that hangs.
      const near = 1 - Math.pow(0.00001, dt * 3);
      const vx = ((x - pos.x) * near) / Math.max(dt, 0.001);
      pos.x += (x - pos.x) * near;
      pos.y += (y - pos.y) * near;
      turn += (Math.max(-32, Math.min(32, vx * 0.035)) - turn) * Math.min(1, dt * 12);
      if (Math.abs(vx) > 420 && Math.sign(vx) !== way) {
        way = Math.sign(vx);
        shakes = [...shakes.filter((t) => now - t < 1100), now];
        if (shakes.length >= 6) {
          dizzy = 22;
          extra = { dizzy: true };
        }
      }
      show();
      picture(now, dizzy ? "dizzy" : "held");
      raf = requestAnimationFrame(hold);
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || finger.id !== -1) return;
      // The message box keeps the cursor.
      e.preventDefault();
      seen = Date.now();
      const me = air.getBoundingClientRect();
      Object.assign(finger, { id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, offX: e.clientX - me.left - pos.x, offY: e.clientY - me.bottom - pos.y, moved: false });
      trail = [{ x: e.clientX, y: e.clientY, t: performance.now() }];
      try {
        grip.setPointerCapture(e.pointerId);
      } catch {
        // The pointer is already gone.
      }
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== finger.id) return;
      finger.x = e.clientX;
      finger.y = e.clientY;
      trail = [...trail.slice(-12), { x: e.clientX, y: e.clientY, t: performance.now() }];
      if (finger.moved || Math.hypot(e.clientX - finger.startX, e.clientY - finger.startY) < 5) return;
      finger.moved = true;
      cancelAnimationFrame(raf);
      mode = "held";
      fall = null;
      extra = {};
      hops = dizzy = flat = 0;
      shakes = [];
      last = performance.now();
      if (!calm) raf = requestAnimationFrame(hold);
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== finger.id) return;
      finger.id = -1;
      seen = Date.now();
      if (!finger.moved) {
        // Only a tap: each one brings something else.
        if (calm || mode !== "ground") return;
        goal = null;
        const act = taps++ % 4;
        if (act === 1) {
          mode = "fly";
          deep = 0;
          goal = Math.max(room().left, Math.min(room().right, pos.x + (Math.random() < 0.5 ? -70 : 70)));
        } else if (act === 3) {
          mode = "peek";
          deep = 0;
        } else hops = 12;
        return;
      }
      cancelAnimationFrame(raf);
      if (calm) {
        pos.x = Math.min(room().right, Math.max(room().left, finger.x - air.getBoundingClientRect().left - finger.offX));
        settle();
        paint("stand");
        return show();
      }
      const v = e.type === "pointerup" ? speedOf(trail, performance.now()) : { x: 0, y: 0 };
      if (pos.y > 8) {
        // Let go in front of the box: it is behind it now, and climbs out.
        mode = "peek";
        deep = 5;
        turn = 0;
        return;
      }
      mode = "air";
      extra = {};
      fall = throwPal(pos.x, Math.min(0, pos.y), v.x, v.y);
      last = performance.now();
      raf = requestAnimationFrame(fly);
    };
    grip.addEventListener("pointerdown", onDown);
    grip.addEventListener("pointermove", onMove);
    grip.addEventListener("pointerup", onUp);
    grip.addEventListener("pointercancel", onUp);

    wake.current = () => {
      if (Date.now() - seen > SLEEPY && mode === "ground") hops = 6;
      seen = Date.now();
      if (mode === "ground" && goal === null) flip = true;
    };
    cheer.current = () => {
      seen = Date.now();
      if (mode !== "ground" || calm) return;
      goal = null;
      hops = 12;
    };
    /** The mouse is near: Mimo looks at it. Any sign of life keeps it awake. */
    const onLook = (e: PointerEvent) => {
      const slept = Date.now() - seen > SLEEPY;
      seen = Date.now();
      if (mode !== "ground" || goal !== null || hops > 0) return;
      if (slept) return void (hops = 6);
      const me = el.getBoundingClientRect();
      const dx = e.clientX - (me.left + W / 2);
      if (Math.abs(dx) > 14 && Math.abs(dx) < 220 && Math.abs(e.clientY - me.bottom) < 200) flip = dx < 0;
    };

    // --- a visit ---------------------------------------------------------------------
    const toy = ball.current?.getContext("2d");
    if (toy) draw(toy, BALL, false);
    const middle = BODY.x + BODY.w / 2;
    const at = (): Spot => {
      const me = air.getBoundingClientRect();
      // One that lives off the page comes from its right side.
      return away ? { x: window.innerWidth + 40, y: me.bottom - 70 } : { x: me.left + pos.x + middle, y: me.bottom };
    };
    const leave = calm
      ? () => {}
      : join({
          who,
          away,
          seen: () => air.clientWidth > 0,
          ready: () => away || (mode === "ground" && finger.id === -1 && !writes.current && dizzy === 0 && Date.now() - seen < SLEEPY),
          spot: () => {
            const me = air.getBoundingClientRect();
            const r = room();
            return { ...at(), left: me.left + r.left + middle, right: me.left + r.right + middle };
          },
          roof: () => {
            const u = under?.getBoundingClientRect();
            return u && u.height > 0 ? { x: u.right, y: u.top } : null;
          },
          begin: () => {
            settle();
            hops = dizzy = flat = 0;
            mode = "meet";
            // Nobody catches them while they play.
            grip.style.pointerEvents = "none";
            el.style.visibility = "";
          },
          put: (p, toyAt, roof) => {
            const me = air.getBoundingClientRect();
            pos.x = p.x - me.left - middle;
            pos.y = p.y - me.bottom;
            turn = p.turn;
            flip = p.left;
            extra = p.chute ? { chute: true } : {};
            show();
            const [rx, ry] = roof ? [Math.round(roof.x - me.left), Math.round(roof.y - me.top)] : [0, 0];
            air.style.clipPath = roof ? `polygon(-4000px ${ry}px, ${rx}px ${ry}px, ${rx}px -4000px, 4000px -4000px, 4000px 4000px, -4000px 4000px)` : "";
            const b = ball.current;
            if (b) {
              b.style.visibility = toyAt ? "visible" : "hidden";
              if (toyAt) b.style.transform = `translate(${Math.round(toyAt.x - me.left - 5)}px, ${Math.round(toyAt.y - me.bottom)}px)`;
            }
            const now = performance.now();
            if (now - painted < 100) return;
            painted = now;
            tick++;
            paint(p.act);
          },
          end: () => {
            const r = room();
            const x = Math.min(r.right, Math.max(r.left, pos.x));
            settle();
            pos.x = x;
            if (ball.current) ball.current.style.visibility = "hidden";
            grip.style.pointerEvents = "";
            el.style.visibility = away ? "hidden" : "";
            paint("stand");
            show();
          },
        });

    if (away) el.style.visibility = "hidden";
    paint("stand");
    show();
    let timer: ReturnType<typeof setInterval> | undefined;
    const run = () => {
      const on = document.visibilityState === "visible";
      if (on && !timer) timer = setInterval(step, FRAME);
      if (!on && timer) {
        clearInterval(timer);
        timer = undefined;
      }
    };
    if (!calm) {
      run();
      document.addEventListener("visibilitychange", run);
      document.addEventListener("pointermove", onLook, { passive: true });
    }
    return () => {
      leave();
      clearInterval(timer);
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", run);
      document.removeEventListener("pointermove", onLook);
      grip.removeEventListener("pointerdown", onDown);
      grip.removeEventListener("pointermove", onMove);
      grip.removeEventListener("pointerup", onUp);
      grip.removeEventListener("pointercancel", onUp);
      wake.current = cheer.current = () => {};
    };
  }, [who, away]);

  return (
    <div ref={layer} className="pointer-events-none absolute inset-x-0 bottom-full z-[5] h-0" aria-hidden="true">
      <div ref={box} className="absolute bottom-0 left-0" style={{ width: W, height: H }}>
        <span ref={spin} className="relative block h-full w-full" style={{ transformOrigin: "50% 100%" }}>
          <canvas ref={body} width={PAL_W} height={PAL_H} className="relative z-10 block h-full w-full [image-rendering:pixelated]" />
          <canvas ref={gear} width={GEAR_W} height={GEAR_H} className="absolute block max-w-none [image-rendering:pixelated]" style={{ left: -GEAR_X * S, top: -GEAR_Y * S, width: GEAR_W * S, height: GEAR_H * S }} />
        </span>
        <span ref={hand} className="pal-hand pointer-events-auto absolute bottom-0" style={{ left: BODY.x - 4, width: BODY.w + 8, height: H - 8 }} />
      </div>
      <canvas ref={ball} width={4} height={4} className="absolute bottom-0 left-0 h-2.5 w-2.5 [image-rendering:pixelated]" style={{ visibility: "hidden" }} />
    </div>
  );
}
