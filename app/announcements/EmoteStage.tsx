"use client";

import { useEffect, useRef, useState } from "react";
import { ACTS, MOST_ACTORS, enter, isOver, newWorld, step, type Actor, type Bit, type World } from "@/lib/emotePlay";
import { playIsOn, playIsPossible } from "@/lib/emotePlayPref";
import { loadEmotes, picture, type Tools } from "./Emote";

type Call = { code: string; x: number; y: number; seed: number };
let tell: ((c: Call[]) => void) | null = null;

/** Emoji jump out of these places on the screen and play. `seed`: the number of the message, so everyone sees the same show. */
export function playEmotes(list: { code: string; at: DOMRect }[], seed: number) {
  if (!list.length || !playIsOn() || !playIsPossible()) return;
  tell?.(list.slice(0, MOST_ACTORS).map(({ code, at }) => ({ code, x: at.left + at.width / 2, y: at.bottom, seed })));
}

const COLORS = ["#ee3348", "#ffd23d", "#37c871", "#9d6bff", "#58b8ff", "#ff8a4c"];
const HOT = ["#ffd23d", "#ff7a1f", "#ee3348"];

/** Small things are drawn once, with their dark line, and kept. */
const things = new Map<string, HTMLCanvasElement>();
function thingPic({ ink }: Tools, art: typeof import("@/lib/emoteArt"), name: string) {
  let c = things.get(name);
  if (!c) {
    const w = art.THING[name][0].length + 2;
    const h = art.THING[name].length + 2;
    const s = art.thing(art.sheet(), name, 1, 1, name === "puff" ? null : /^(z|zS|note|notes)$/.test(name) ? "W" : "K");
    c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const k = s.at(x, y);
        if (k === ".") continue;
        ctx.fillStyle = ink[k];
        ctx.fillRect(x, y, 1, 1);
      }
    things.set(name, c);
  }
  return c;
}

/** The see-through layer over the page where the emoji play. Nobody can press it, so it is never in the way. */
export function EmoteStage() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [calls, setCalls] = useState<Call[]>([]);
  const waiting = useRef<Call[]>([]);
  const on = calls.length > 0;
  useEffect(() => {
    const mine = (c: Call[]) => {
      waiting.current.push(...c);
      setCalls((x) => (x.length ? x : c));
    };
    tell = mine;
    return () => {
      if (tell === mine) tell = null;
    };
  }, []);

  useEffect(() => {
    const el = ref.current;
    const ctx = el?.getContext("2d");
    if (!on || !el || !ctx) return;
    let raf = 0;
    let gone = false;
    const stop = () => {
      waiting.current = [];
      if (!gone) setCalls([]);
    };
    void Promise.all([loadEmotes(), import("@/lib/emoteArt")])
      .then(([tools, art]) => {
        if (gone) return;
        const size = 96;
        let ratio = 1;
        let o: World | null = null;
        const fit = () => {
          ratio = Math.min(2, window.devicePixelRatio || 1);
          const w = document.documentElement.clientWidth;
          const h = window.innerHeight;
          el.width = w * ratio;
          el.height = h * ratio;
          // They walk on top of the message box.
          const box = document.querySelector("[data-emote-floor]")?.getBoundingClientRect();
          const floor = box && box.top > size * 2 && box.top < h ? box.top + 3 : h - 8;
          if (o) Object.assign(o, { w, h, floor });
          return { w, h, floor };
        };
        const draw = (pic: CanvasImageSource, x: number, y: number, w: number, h: number, flip: boolean, rot: number, px = 0.5, py = 0.5) => {
          ctx.save();
          ctx.translate(x, y);
          if (flip) ctx.scale(-1, 1);
          if (rot) ctx.rotate(flip ? -rot : rot);
          ctx.drawImage(pic, -w * px, -h * py, w, h);
          ctx.restore();
        };
        const drawBit = (b: Bit) => {
          const left = b.life - b.age;
          ctx.globalAlpha = Math.min(1, left / 0.35);
          if (b.what[0] === "~") {
            const fire = b.what === "~fire";
            ctx.fillStyle = fire ? HOT[Math.min(2, Math.floor((b.age / b.life) * 3))] : COLORS[b.color];
            const s = Math.round(fire ? b.size * (left / b.life) : b.size);
            // Paper turns while it falls.
            const high = fire ? s : Math.max(2, Math.abs(Math.sin(b.age * 7 + b.sway)) * s);
            ctx.fillRect(Math.round(b.x), Math.round(b.y), s, high);
          } else {
            const pic = thingPic(tools, art, b.what);
            const k = Math.max(1, Math.round(b.size));
            ctx.drawImage(pic, Math.round(b.x - (pic.width * k) / 2), Math.round(b.y - (pic.height * k) / 2), pic.width * k, pic.height * k);
          }
          ctx.globalAlpha = 1;
        };
        const drawActor = (a: Actor) => {
          const e = tools.art.emoteOf(a.code)!;
          const frame = a.frame === null ? Math.floor((a.age * 1000) / e.ms) % e.frames : a.frame % e.frames;
          const s = size * (0.35 + 0.65 * a.grow);
          const looks = ACTS[a.code].looks;
          const flip = looks !== undefined && a.dir !== looks;
          // A shell rolls around its own middle.
          const roll = a.code === "snail-peek" && a.frame === 8;
          if (roll) draw(picture(tools, a.code, frame), a.x, a.y - s * 0.34, s, s, false, a.rot, 21 / 32, 17.5 / 32);
          else draw(picture(tools, a.code, frame), a.x, a.y - a.lift, s, s, flip, a.rot, 0.5, 0.93);
        };
        let then = performance.now();
        const loop = (now: number) => {
          if (document.hidden || !playIsOn()) return stop();
          const { w, h, floor } = o ?? fit();
          o ??= newWorld(w, h, floor, size, waiting.current[0]?.seed ?? 1);
          for (const c of waiting.current.splice(0)) enter(o, c.code, c.x, c.y);
          // Small steps, so a slow phone sees the same show.
          let dt = Math.min(0.1, (now - then) / 1000);
          then = now;
          for (; dt > 0; dt -= 1 / 60) step(o, Math.min(dt, 1 / 60));
          ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
          ctx.clearRect(0, 0, o.w, o.h);
          ctx.imageSmoothingEnabled = false;
          o.bits.forEach(drawBit);
          o.actors.forEach(drawActor);
          for (const g of o.games) {
            if (!g.ball) continue;
            const pic = thingPic(tools, art, "ball");
            draw(pic, g.ball.x, g.ball.y, pic.width * 3, pic.height * 3, false, g.t * 6);
          }
          if (isOver(o)) return stop();
          raf = requestAnimationFrame(loop);
        };
        const resize = () => void fit();
        window.addEventListener("resize", resize);
        off = () => window.removeEventListener("resize", resize);
        raf = requestAnimationFrame(loop);
      })
      .catch(stop);
    let off = () => {};
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      off();
    };
  }, [on]);

  return on ? <canvas ref={ref} aria-hidden="true" data-emote-stage className="pointer-events-none fixed inset-0 z-[58] h-full w-full" /> : null;
}
