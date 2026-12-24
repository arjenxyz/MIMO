"use client";

import { useEffect, useRef } from "react";
import { emoteIn, emoteLabel, emoteParts, emoteSize, type EmoteName } from "@/lib/emoteNames";

type Art = typeof import("@/lib/emotes");
export type Tools = { art: Art; ink: Record<string, string> };
let tools: Tools | null = null;
let loading: Promise<Tools> | null = null;
/** The drawings come once, when the first moving emoji is on the screen. */
export const loadEmotes = () =>
  (loading ??= Promise.all([import("@/lib/emotes"), import("@/lib/emoteArt")])
    .then(([art, { INK }]) => (tools = { art, ink: INK }))
    .catch((e) => {
      loading = null;
      throw e;
    }));

/** Every picture is drawn once and kept. */
const drawn = new Map<string, HTMLCanvasElement>();
export function picture({ art, ink }: Tools, code: string, frame: number) {
  const key = `${code}/${frame}`;
  let c = drawn.get(key);
  if (!c) {
    c = document.createElement("canvas");
    c.width = c.height = 32;
    const ctx = c.getContext("2d")!;
    art.emoteOf(code)!.draw(frame).cells.forEach((row, y) =>
      row.forEach((k, x) => {
        if (k === ".") return;
        ctx.fillStyle = ink[k];
        ctx.fillRect(x, y, 1, 1);
      }),
    );
    drawn.set(key, c);
  }
  return c;
}

/** One clock moves all emoji that are on the screen, so a hundred of them need one timer. */
const live = new Map<HTMLCanvasElement, { code: string; frame: number }>();
let clock: ReturnType<typeof setInterval> | undefined;
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function paint(el: HTMLCanvasElement, on: { code: string; frame: number }, still: boolean) {
  const e = tools?.art.emoteOf(on.code);
  if (!tools || !e) return;
  const frame = still ? e.frames >> 1 : Math.floor(Date.now() / e.ms) % e.frames;
  if (frame === on.frame) return;
  on.frame = frame;
  const ctx = el.getContext("2d")!;
  ctx.clearRect(0, 0, 32, 32);
  ctx.drawImage(picture(tools, on.code, frame), 0, 0);
}
function tick() {
  if (document.hidden) return;
  const still = calm();
  live.forEach((on, el) => paint(el, on, still));
}
let eyes: IntersectionObserver | undefined;
const codes = new WeakMap<Element, string>();
function watch(el: HTMLCanvasElement, code: string) {
  eyes ??= new IntersectionObserver((list) => {
    for (const x of list) {
      const c = x.target as HTMLCanvasElement;
      if (x.isIntersecting && codes.has(c)) live.set(c, { code: codes.get(c)!, frame: -1 });
      else live.delete(c);
    }
    settle();
    tick();
  });
  codes.set(el, code);
  eyes.observe(el);
  return () => {
    eyes!.unobserve(el);
    codes.delete(el);
    live.delete(el);
    settle();
  };
}
function settle() {
  if (live.size && !clock) clock = setInterval(tick, 45);
  if (!live.size && clock) clock = void clearInterval(clock) as undefined;
}

/** One moving emoji. `quiet`: the text next to it already says what it is. */
export function Emote({ e, size = 32, quiet = false, className = "" }: { e: EmoteName; size?: number; quiet?: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let off = () => {};
    let gone = false;
    void loadEmotes().then(
      () => !gone && (off = watch(el, e.code)),
      () => {},
    );
    return () => {
      gone = true;
      off();
    };
  }, [e.code]);
  return (
    <canvas
      ref={ref}
      width={32}
      height={32}
      role={quiet ? undefined : "img"}
      aria-hidden={quiet || undefined}
      aria-label={quiet ? undefined : emoteLabel(e)}
      title={quiet ? undefined : emoteLabel(e)}
      className={`inline-block max-w-none [image-rendering:pixelated] ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

/** An emoji of either kind: a sign like 😀, or the code of a moving one. */
export function AnyEmoji({ e, size, quiet = true }: { e: string; size: number; quiet?: boolean }) {
  const x = emoteIn(e);
  return x ? <Emote e={x} size={size} quiet={quiet} className="shrink-0" /> : <>{e}</>;
}

/** Inside a line of words the picture hangs over a little, so the line stays as high as the others. */
export const IN_LINE = "-my-1.5 mx-px align-middle";

/** Plain text with its moving emoji. `line`: a one-line preview, always small. */
export function EmoteText({ text, line = false }: { text: string; line?: boolean }) {
  const size = line ? 22 : emoteSize(text);
  return (
    <>
      {emoteParts(text).map((p, i) => (p.emote ? <Emote key={i} e={p.emote} size={size} className={size > 32 ? "mr-1 align-bottom" : IN_LINE} /> : p.text))}
    </>
  );
}
