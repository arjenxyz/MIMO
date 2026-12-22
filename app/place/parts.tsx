"use client";

import { useEffect, useRef, useState } from "react";
import { playSfx } from "@/lib/live/sound";
import {
  WallError,
  wallAnswer,
  wallQuestion,
  type WallAnswer,
  type WallQuestion,
} from "@/lib/place/client";
import {
  clampGuide,
  guideFromPixels,
  MAX_PIXELS,
  PALETTE,
  PIXELS_PER_ANSWER,
  SIZE,
  type Guide,
} from "@/lib/place/shared";
import { speak } from "@/lib/speak";
import { Icon } from "../ui/Icon";

/** The 16 colours. The picked one shows its English name. */
export function Palette({
  value,
  onChange,
  hint,
}: {
  value: number;
  onChange: (c: number) => void;
  hint: number;
}) {
  return (
    <div>
      <div
        className="grid grid-cols-8 gap-1.5"
        role="radiogroup"
        aria-label="Colour"
      >
        {PALETTE.map((p, i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={value === i}
            aria-label={p.name}
            title={p.name}
            onClick={() => onChange(i)}
            className={`press relative aspect-square rounded-[9px] border transition-transform ${
              value === i
                ? "z-[1] scale-110 border-ink ring-2 ring-ink ring-offset-2 ring-offset-paper"
                : "border-ink/25 hover:scale-105"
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
      <p className="mt-2 text-[14px] text-mute">
        Colour:{" "}
        <span className="font-semibold text-ink">{PALETTE[value].name}</span>
        {hint >= 0 && hint !== value && (
          <>
            {" "}
            · your guide says{" "}
            <button
              type="button"
              onClick={() => onChange(hint)}
              className="font-semibold text-co underline underline-offset-2"
            >
              {PALETTE[hint].name}
            </button>
          </>
        )}
      </p>
    </div>
  );
}

/** Your pixels as a row of small squares. */
export function PixelMeter({ n }: { n: number }) {
  return (
    <span className="flex flex-wrap gap-[3px]" aria-hidden="true">
      {Array.from({ length: MAX_PIXELS }, (_, i) => (
        <span
          key={i}
          className={`h-2.5 w-2.5 rounded-[2px] ${i < n ? "bg-co" : "bg-soft"}`}
        />
      ))}
    </span>
  );
}

/** Word questions: a right answer gives two pixels. */
export function Quiz({
  onPixels,
  onClose,
}: {
  onPixels: (n: number) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState<WallQuestion | null>(null);
  const [res, setRes] = useState<(WallAnswer & { picked: number }) | null>(
    null,
  );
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
    } catch (e) {
      if (e instanceof WallError && e.kind === "wait") setWait(5);
      else
        setErr(
          e instanceof WallError
            ? e.message
            : "Something went wrong. Try again.",
        );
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
      setStreak((s) => (r.right ? s + 1 : 0));
    } catch (e) {
      if (e instanceof WallError && e.kind === "noquestion") void next();
      else
        setErr(
          e instanceof WallError
            ? e.message
            : "Something went wrong. Try again.",
        );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="tb-panel bg-hl/40 p-4"
      aria-label="Get pixels"
      aria-live="polite"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="tb-hand">know the word, get {PIXELS_PER_ANSWER} pixels</p>
        <button
          type="button"
          onClick={onClose}
          className="press -mr-1 grid h-9 w-9 place-items-center rounded-full text-mute hover:text-ink"
          aria-label="Back to the wall"
        >
          <Icon name="close" size={20} />
        </button>
      </div>

      {err && (
        <p className="mt-3 rounded-[10px] bg-badbg px-3 py-2 text-[14px] text-bad">
          {err}
        </p>
      )}

      {wait > 0 && (
        <p className="mt-4 text-[16px]">Next question in {wait} s…</p>
      )}

      {q && "full" in q && (
        <div className="mt-3">
          <p className="text-[17px] font-semibold">
            Your hands are full: {MAX_PIXELS} pixels.
          </p>
          <p className="mt-1 text-[15px] text-mute">
            Place some on the wall, then come back for more.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-primary mt-4 min-h-[46px] w-full text-[16px]"
          >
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
              <p
                className={`text-[16px] font-semibold ${res.right ? "text-ok" : "text-bad"}`}
              >
                {res.right
                  ? `Right! +${PIXELS_PER_ANSWER} pixels${streak >= 3 ? ` · ${streak} in a row` : ""}`
                  : "Not this time. Try the next one."}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="btn min-h-[46px] border border-line bg-paper text-[15px] font-medium"
                >
                  Draw ({res.pixels})
                </button>
                <button
                  type="button"
                  onClick={() => (res.right ? void next() : setWait(5))}
                  className="btn btn-primary min-h-[46px] text-[15px]"
                >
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
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [width, setWidth] = useState(24);
  const [err, setErr] = useState<string | null>(null);

  function make(image: HTMLImageElement, w: number, keep: Guide | null) {
    const h = Math.max(
      1,
      Math.min(
        SIZE,
        Math.round((w * image.naturalHeight) / image.naturalWidth),
      ),
    );
    const ww = Math.max(1, Math.min(SIZE, w));
    const c = document.createElement("canvas");
    c.width = ww;
    c.height = h;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, ww, h);
    const g = guideFromPixels(ctx.getImageData(0, 0, ww, h).data, ww, h);
    setGuide(keep ? clampGuide({ ...g, x: keep.x, y: keep.y }) : g);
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
      setImg(image);
      make(image, width, null);
      URL.revokeObjectURL(url);
    };
    image.onerror = () => {
      setErr("This picture didn't open. Try another one.");
      URL.revokeObjectURL(url);
    };
    image.src = url;
  }

  function nudge(dx: number, dy: number) {
    if (guide)
      setGuide(clampGuide({ ...guide, x: guide.x + dx, y: guide.y + dy }));
  }

  return (
    <section className="tb-soft p-4" aria-label="My guide">
      <div className="flex items-center justify-between gap-2">
        <p className="tb-hand">my picture guide</p>
        <button
          type="button"
          onClick={onClose}
          className="press -mr-1 grid h-9 w-9 place-items-center rounded-full text-mute hover:text-ink"
          aria-label="Close the guide settings"
        >
          <Icon name="close" size={20} />
        </button>
      </div>
      <p className="mt-1 text-[14px] leading-snug text-mute">
        Pick a photo. MIMO turns it into pixels and shows it on the wall, only
        for you. The photo stays on this device. You still place every pixel
        yourself.
      </p>
      <input
        ref={file}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => pick(e.target.files?.[0])}
        tabIndex={-1}
        aria-hidden="true"
      />
      <button
        type="button"
        onClick={() => file.current?.click()}
        className="btn btn-primary mt-3 min-h-[46px] w-full text-[15px]"
      >
        <Icon name="upload" size={18} />
        {guide ? "Pick another photo" : "Pick a photo"}
      </button>
      {err && <p className="mt-2 text-[14px] text-bad">{err}</p>}

      {guide && (
        <div className="mt-4 flex flex-col gap-3">
          {img && (
            <label className="block">
              <span className="flex justify-between text-[14px]">
                <span>Size</span>
                <span className="text-mute">
                  {guide.w} × {guide.h} pixels
                </span>
              </span>
              <input
                type="range"
                min={8}
                max={SIZE}
                step={2}
                value={width}
                onChange={(e) => {
                  const w = Number(e.target.value);
                  setWidth(w);
                  make(img, w, guide);
                }}
                className="mt-1 w-full accent-[rgb(var(--co))]"
              />
            </label>
          )}
          <div className="flex items-center gap-3">
            <span className="text-[14px]">Move</span>
            <div
              className="grid grid-cols-3 gap-1"
              role="group"
              aria-label="Move the guide"
            >
              <span />
              <Arrow
                label="Up"
                d="M12 19V5M6 11l6-6 6 6"
                onClick={() => nudge(0, -1)}
              />
              <span />
              <Arrow
                label="Left"
                d="M19 12H5M11 6l-6 6 6 6"
                onClick={() => nudge(-1, 0)}
              />
              <span className="grid h-8 w-8 place-items-center text-[11px] text-mute">
                {guide.x + 1},{guide.y + 1}
              </span>
              <Arrow
                label="Right"
                d="M5 12h14M13 6l6 6-6 6"
                onClick={() => nudge(1, 0)}
              />
              <span />
              <Arrow
                label="Down"
                d="M12 5v14M6 13l6 6 6-6"
                onClick={() => nudge(0, 1)}
              />
              <span />
            </div>
            <label className="ml-auto flex items-center gap-2 text-[14px]">
              <input
                type="checkbox"
                checked={on}
                onChange={(e) => setOn(e.target.checked)}
                className="h-5 w-5 accent-[rgb(var(--co))]"
              />
              Show
            </label>
          </div>
          <p className="text-[14px] text-mute">
            {left === 0
              ? "The wall matches your guide. Well done!"
              : `${left} squares still need a colour.`}
            {damaged > 0 && (
              <>
                {" "}
                <span className="font-medium text-bad">
                  {damaged} {damaged === 1 ? "was" : "were"} changed by someone
                  else (red).
                </span>
              </>
            )}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setGuide(null)}
              className="btn min-h-[44px] border border-line bg-paper text-[14px] font-medium text-mute hover:text-ink"
            >
              Remove guide
            </button>
            <button
              type="button"
              onClick={onNext}
              disabled={left === 0}
              className="btn min-h-[44px] border border-ink/70 bg-paper text-[14px] font-medium disabled:opacity-40"
            >
              Next square
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function Arrow({
  label,
  d,
  onClick,
}: {
  label: string;
  d: string;
  onClick: () => void;
}) {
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
