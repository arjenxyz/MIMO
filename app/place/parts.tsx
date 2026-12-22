"use client";

import { useEffect, useRef, useState } from "react";
import { playSfx } from "@/lib/live/sound";
import { WallError, wallAnswer, wallQuestion, type WallAnswer, type WallQuestion } from "@/lib/place/client";
import { clampGuide, guideFromPixels, MAX_GUIDE, MAX_PIXELS, PALETTE, PIXELS_PER_ANSWER, SIZE, STREAK_EVERY, type Guide } from "@/lib/place/shared";
import { speak } from "@/lib/speak";
import { Icon } from "../ui/Icon";

/** The 16 colours. The picked one shows its English name. */
export function Palette({
  value,
  onChange,
  hint,
  compact = false,
}: {
  value: number;
  onChange: (c: number) => void;
  hint: number;
  compact?: boolean;
}) {
  return (
    <div>
      <div className={`grid grid-cols-8 ${compact ? "gap-1.5 sm:gap-2" : "gap-1.5"}`} role="radiogroup" aria-label="Colour">
        {PALETTE.map((p, i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={value === i}
            aria-label={p.name}
            title={p.name}
            onClick={() => onChange(i)}
            className={`press relative ${compact ? "h-8 sm:h-9" : "aspect-square"} rounded-[9px] border transition-transform ${
              value === i ? "z-[1] scale-110 border-ink ring-2 ring-ink ring-offset-2 ring-offset-paper" : "border-ink/25 hover:scale-105"
            }`}
            style={{ background: p.hex }}
          >
            {hint === i && value !== i && (
              <span
                className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full border border-paper bg-co text-[9px] font-bold text-white"
                aria-hidden="true"
              >
                ★
              </span>
            )}
          </button>
        ))}
      </div>
      {!compact && (
        <p className="mt-2 text-[14px] text-mute">
          Colour: <span className="font-semibold text-ink">{PALETTE[value].name}</span>
          {hint >= 0 && hint !== value && (
            <>
              {" "}
              · your guide says{" "}
              <button type="button" onClick={() => onChange(hint)} className="font-semibold text-co underline underline-offset-2">
                {PALETTE[hint].name}
              </button>
            </>
          )}
        </p>
      )}
    </div>
  );
}

/** Word questions: a right answer gives two pixels. */
export function Quiz({ onPixels, onClose }: { onPixels: (n: number) => void; onClose: () => void }) {
  const [q, setQ] = useState<WallQuestion | null>(null);
  const [res, setRes] = useState<(WallAnswer & { picked: number }) | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [streak, setStreak] = useState(0);
  const first = useRef<HTMLButtonElement>(null);

  async function next() {
    setBusy(true);
    setErr(null);
    setRes(null);
    try {
      const n = await wallQuestion();
      setQ(n);
      onPixels(n.pixels);
      if (!("full" in n)) setStreak(n.streak);
    } catch (e) {
      if (e instanceof WallError && e.kind === "wait") setWait(5);
      else setErr(e instanceof WallError ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void next();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (q && !("full" in q) && !res) first.current?.focus();
  }, [q, res]);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => {
      if (wait === 1) void next();
      setWait((w) => w - 1);
    }, 1000);
    return () => clearTimeout(t);
  }, [wait]); // eslint-disable-line react-hooks/exhaustive-deps

  async function answer(i: number) {
    if (!q || "full" in q || res || busy) return;
    setBusy(true);
    try {
      const r = await wallAnswer(i);
      setRes({ ...r, picked: i });
      onPixels(r.pixels);
      playSfx(r.right ? "correct" : "wrong", 0.6);
      setStreak(r.streak);
    } catch (e) {
      if (e instanceof WallError && e.kind === "noquestion") void next();
      else setErr(e instanceof WallError ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Get pixels" aria-live="polite">
      <div className="flex items-center justify-between gap-2">
        <p className="tb-hand">
          know the word, get {PIXELS_PER_ANSWER} pixels
          {streak > 0 && ` · ${streak} in a row, bonus in ${STREAK_EVERY - (streak % STREAK_EVERY)}`}
        </p>
        <button
          type="button"
          onClick={onClose}
          className="press -mr-1 grid h-9 w-9 place-items-center rounded-full text-mute hover:text-ink"
          aria-label="Back to the wall"
        >
          <Icon name="close" size={20} />
        </button>
      </div>

      {err && <p className="mt-3 rounded-[10px] bg-badbg px-3 py-2 text-[14px] text-bad">{err}</p>}

      {wait > 0 && <p className="mt-4 text-[16px]">Next question in {wait} s…</p>}

      {q && "full" in q && (
        <div className="mt-3">
          <p className="text-[17px] font-semibold">Your hands are full: {MAX_PIXELS} pixels.</p>
          <p className="mt-1 text-[15px] text-mute">Place some on the wall, then come back for more.</p>
          <button type="button" onClick={onClose} className="btn btn-primary mt-4 min-h-[46px] w-full text-[16px]">
            Back to the wall
          </button>
        </div>
      )}

      {q && !("full" in q) && wait <= 0 && (
        <div className="mt-2">
          <p className="text-[15px] text-mute">What does this word mean?</p>
          <div className="mt-1 flex items-center gap-2">
            <p lang="en" className="headword text-[34px] leading-tight">
              {q.word}
            </p>
            <button
              type="button"
              onClick={() => void speak(q.word)}
              className="press grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line bg-paper text-co"
              aria-label={`Listen to ${q.word}`}
            >
              <Icon name="sound" size={18} />
            </button>
          </div>
          {q.pos && <p className="text-[13px] italic text-mute">{q.pos}</p>}
          <div className="mt-3 grid gap-2">
            {q.options.map((o, i) => {
              const right = res && i === res.answer;
              const wrong = res && i === res.picked && !res.right;
              return (
                <button
                  key={i}
                  ref={i === 0 ? first : undefined}
                  type="button"
                  lang="tr"
                  disabled={!!res || busy}
                  onClick={() => void answer(i)}
                  className={`press flex min-h-[48px] items-center gap-3 rounded-[12px] border px-3 py-2 text-left text-[16px] transition-colors ${
                    right
                      ? "border-ok bg-okbg font-semibold text-ok"
                      : wrong
                        ? "border-bad bg-badbg text-bad"
                        : "border-ink/30 bg-paper hover:border-ink"
                  } disabled:cursor-default`}
                >
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-current text-[12px] font-bold">
                    {"ABCD"[i]}
                  </span>
                  <span className="min-w-0 flex-1">{o}</span>
                  {right && <Icon name="check" size={18} />}
                </button>
              );
            })}
          </div>
          {res && (
            <div className="rise mt-3">
              <p className={`text-[16px] font-semibold ${res.right ? "text-ok" : "text-bad"}`}>
                {res.right
                  ? `Right! +${res.gain} pixels${res.gain > PIXELS_PER_ANSWER ? ` · bonus for ${STREAK_EVERY} in a row` : ""}`
                  : "Not this time. Try the next one."}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" onClick={onClose} className="btn min-h-[46px] border border-line bg-paper text-[15px] font-medium">
                  Draw ({res.pixels})
                </button>
                <button type="button" onClick={() => (res.right ? void next() : setWait(5))} className="btn btn-primary min-h-[46px] text-[15px]">
                  Next question
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** Draws a small picture big, square by square, for the previews. */
function cellsToCanvas(c: HTMLCanvasElement | null, g: Guide | null) {
  if (!c || !g) return;
  c.width = g.w;
  c.height = g.h;
  const ctx = c.getContext("2d");
  if (!ctx) return;
  const img = ctx.createImageData(g.w, g.h);
  g.cells.forEach((col, i) => {
    if (col < 0) return;
    const [r, gg, b] = PALETTE[col].rgb;
    img.data.set([r, gg, b, 255], i * 4);
  });
  ctx.putImageData(img, 0, 0);
}

/** A photo made small in steps of a half, which keeps fine lines that one big jump would lose. */
function shrink(image: HTMLImageElement, w: number, h: number): ImageData | null {
  let src: CanvasImageSource = image;
  let sw = image.naturalWidth, sh = image.naturalHeight;
  while (sw / 2 >= w * 2 && sh / 2 >= h * 2) {
    const c = document.createElement("canvas");
    c.width = Math.round(sw / 2);
    c.height = Math.round(sh / 2);
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(src, 0, 0, c.width, c.height);
    src = c;
    sw = c.width;
    sh = c.height;
  }
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const ctx = out.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h);
}

/** Your own picture guide from a photo. It is made on this device and only you see it. */
export function GuidePanel({
  guide,
  setGuide,
  on,
  setOn,
  left,
  damaged,
  onNext,
  onClose,
}: {
  guide: Guide | null;
  setGuide: (g: Guide | null) => void;
  on: boolean;
  setOn: (v: boolean) => void;
  left: number;
  damaged: number;
  onNext: () => void;
  onClose: () => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<{ el: HTMLImageElement; url: string } | null>(null);
  const [width, setWidth] = useState(() => guide?.w ?? 64);
  const [dither, setDither] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => () => {
    if (img) URL.revokeObjectURL(img.url);
  }, [img]);

  useEffect(() => cellsToCanvas(preview.current, guide), [guide]);

  function make(image: HTMLImageElement, w: number, smooth: boolean, keep: Guide | null) {
    const ww = Math.max(4, Math.min(MAX_GUIDE, w));
    const h = Math.max(1, Math.min(SIZE, Math.round((ww * image.naturalHeight) / image.naturalWidth)));
    const data = shrink(image, ww, h);
    if (!data) return;
    const g = guideFromPixels(data.data, ww, h, smooth);
    // Keep the middle of the guide in the same place when it gets bigger or smaller.
    setGuide(keep ? clampGuide({ ...g, x: Math.round(keep.x + (keep.w - ww) / 2), y: Math.round(keep.y + (keep.h - h) / 2) }) : g);
    setOn(true);
  }

  function pick(f: File | undefined) {
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      setErr("Pick a photo or a picture.");
      return;
    }
    setErr(null);
    const url = URL.createObjectURL(f);
    const image = new Image();
    image.onload = () => {
      setImg({ el: image, url });
      make(image, width, dither, null);
    };
    image.onerror = () => {
      setErr("This picture didn't open. Try another one.");
      URL.revokeObjectURL(url);
    };
    image.src = url;
  }

  function nudge(dx: number, dy: number) {
    if (guide) setGuide(clampGuide({ ...guide, x: guide.x + dx * step, y: guide.y + dy * step }));
  }
  const step = guide && guide.w >= 64 ? 4 : 1;

  return (
    <section aria-label="My guide">
      <div className="flex items-center justify-between gap-2">
        <p className="headword text-[22px]">My picture guide</p>
        <button type="button" onClick={onClose} className="press -mr-1 grid h-9 w-9 place-items-center rounded-full text-mute hover:text-ink" aria-label="Close">
          <Icon name="close" size={20} />
        </button>
      </div>
      <p className="mt-1 text-[14px] leading-snug text-mute">
        MIMO turns your photo into pixels and shows it on the wall, only for you. The photo stays on this device.
      </p>
      <input ref={file} type="file" accept="image/*" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} tabIndex={-1} aria-hidden="true" />

      {guide && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <figure className="rounded-[12px] border border-line bg-soft p-2">
            {img ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={img.url} alt="Your photo" className="mx-auto max-h-[140px] w-auto rounded-[6px] object-contain" />
            ) : (
              <span className="grid h-[140px] place-items-center text-center text-[13px] text-mute">Pick the photo again to change it.</span>
            )}
            <figcaption className="mt-1 text-center text-[12px] text-mute">Photo</figcaption>
          </figure>
          <figure className="rounded-[12px] border border-line bg-soft p-2">
            <canvas ref={preview} className="mx-auto max-h-[140px] w-auto max-w-full rounded-[6px] [image-rendering:pixelated]" style={{ aspectRatio: `${guide.w} / ${guide.h}`, height: 140 }} />
            <figcaption className="mt-1 text-center text-[12px] text-mute">
              On the wall · {guide.w} × {guide.h}
            </figcaption>
          </figure>
        </div>
      )}

      <button type="button" onClick={() => file.current?.click()} className="btn btn-primary mt-3 min-h-[46px] w-full text-[15px]">
        <Icon name="upload" size={18} />
        {guide ? "Pick another photo" : "Pick a photo"}
      </button>
      {err && <p className="mt-2 text-[14px] text-bad">{err}</p>}

      {guide && (
        <div className="mt-4 flex flex-col gap-3">
          {img && (
            <>
              <label className="block">
                <span className="flex justify-between text-[14px]">
                  <span>Detail</span>
                  <span className="text-mute">
                    {guide.w} × {guide.h} = {(guide.cells.filter((c) => c >= 0).length).toLocaleString("en")} pixels
                  </span>
                </span>
                <input
                  type="range"
                  min={16}
                  max={MAX_GUIDE}
                  step={4}
                  value={width}
                  onChange={(e) => setWidth(Number(e.target.value))}
                  onPointerUp={() => make(img.el, width, dither, guide)}
                  onKeyUp={() => make(img.el, width, dither, guide)}
                  className="mt-1 w-full accent-[rgb(var(--co))]"
                  aria-label="Detail: how many squares wide"
                />
                <span className="flex justify-between text-[12px] text-mute">
                  <span>Fewer pixels, faster</span>
                  <span>More detail</span>
                </span>
              </label>
              <label className="flex items-center gap-2 text-[14px]">
                <input
                  type="checkbox"
                  checked={dither}
                  onChange={(e) => {
                    setDither(e.target.checked);
                    make(img.el, width, e.target.checked, guide);
                  }}
                  className="h-5 w-5 accent-[rgb(var(--co))]"
                />
                Smooth colours (mixes colours for soft shades)
              </label>
            </>
          )}
          <div className="flex items-center gap-3">
            <span className="text-[14px]">Move</span>
            <div className="grid grid-cols-3 gap-1" role="group" aria-label="Move the guide">
              <span />
              <Arrow label="Up" d="M12 19V5M6 11l6-6 6 6" onClick={() => nudge(0, -1)} />
              <span />
              <Arrow label="Left" d="M19 12H5M11 6l-6 6 6 6" onClick={() => nudge(-1, 0)} />
              <span className="grid h-8 w-10 place-items-center text-[11px] text-mute">
                {guide.x + 1},{guide.y + 1}
              </span>
              <Arrow label="Right" d="M5 12h14M13 6l6 6-6 6" onClick={() => nudge(1, 0)} />
              <span />
              <Arrow label="Down" d="M12 5v14M6 13l6 6 6-6" onClick={() => nudge(0, 1)} />
              <span />
            </div>
            <label className="ml-auto flex items-center gap-2 text-[14px]">
              <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} className="h-5 w-5 accent-[rgb(var(--co))]" />
              Show
            </label>
          </div>
          <p className="text-[14px] text-mute">
            {left === 0 ? "The wall matches your guide. Well done!" : `${left.toLocaleString("en")} squares still need a colour.`}
            {damaged > 0 && (
              <>
                {" "}
                <span className="font-medium text-bad">
                  {damaged} {damaged === 1 ? "was" : "were"} changed by someone else (red).
                </span>
              </>
            )}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setGuide(null)} className="btn min-h-[44px] border border-line bg-paper text-[14px] font-medium text-mute hover:text-ink">
              Remove guide
            </button>
            <button type="button" onClick={onNext} disabled={left === 0} className="btn min-h-[44px] border border-ink/70 bg-paper text-[14px] font-medium disabled:opacity-40">
              Go to my picture
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function Arrow({ label, d, onClick }: { label: string; d: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={`Move ${label.toLowerCase()}`}
      onClick={onClick}
      className="press grid h-8 w-8 place-items-center rounded-[8px] border border-line bg-paper text-ink hover:border-ink"
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={d} />
      </svg>
    </button>
  );
}

/** "3 min ago", in easy words. */
export function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} days ago`;
}
