"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { EMPTY, PALETTE, SIZE, type Guide } from "@/lib/place/shared";
import { Icon } from "../ui/Icon";

type Pt = { x: number; y: number };
export type Box = { a: Pt; b: Pt };

const EMPTY_RGB = [246, 246, 242] as const;
const MAX_SCALE = 48;

/**
 * The wall on a canvas. Drag to move, pinch or scroll to zoom, tap a square to pick it.
 * In box mode a drag draws a box (moderators use it to clear an area).
 */
export function Wall({
  board,
  version,
  selected,
  onSelect,
  guide,
  guideOn,
  damage,
  boxMode = false,
  box,
  onBox,
}: {
  board: Uint8Array;
  /** Changes whenever board changes, so the picture is drawn again. */
  version: number;
  selected: Pt | null;
  onSelect: (p: Pt) => void;
  guide: Guide | null;
  guideOn: boolean;
  /** Guide squares (y * SIZE + x) that someone changed after they were right. */
  damage: Set<number>;
  boxMode?: boolean;
  box?: Box | null;
  onBox?: (b: Box) => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const wallImg = useRef<HTMLCanvasElement | null>(null);
  const guideImg = useRef<HTMLCanvasElement | null>(null);
  const [dim, setDim] = useState({ w: 0, h: 0 }); // the canvas size on screen, in CSS pixels
  const px = Math.min(dim.w, dim.h); // the side of the biggest square that fits
  const view = useRef({ scale: 1, ox: 0, oy: 0 });
  const [, redraw] = useState(0);
  const fitted = useRef(false);

  // The size of the square on screen.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const read = () => setDim({ w: Math.floor(el.clientWidth), h: Math.floor(el.clientHeight) });
    const ro = new ResizeObserver(read);
    ro.observe(el);
    read();
    return () => ro.disconnect();
  }, []);

  const fit = useCallback(() => {
    if (!px) return;
    const scale = (px * 0.96) / SIZE;
    view.current = { scale, ox: (dim.w - SIZE * scale) / 2, oy: (dim.h - SIZE * scale) / 2 };
    redraw((n) => n + 1);
  }, [px, dim.w, dim.h]);

  useEffect(() => {
    if (!px) return;
    if (!fitted.current) {
      fitted.current = true;
      fit();
    } else {
      // Keep the zoom when the screen turns, but stay inside the wall.
      const v = view.current;
      v.scale = Math.max(v.scale, px / SIZE);
      clamp();
      redraw((n) => n + 1);
    }
  }, [px, dim.w, dim.h]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Keeps the wall on screen: centred while it is smaller than the screen, edge to edge when bigger. */
  function clamp() {
    const v = view.current;
    v.scale = Math.min(MAX_SCALE, Math.max(minScale(), v.scale));
    const w = SIZE * v.scale;
    const pad = 24;
    v.ox = w + pad * 2 <= dim.w ? (dim.w - w) / 2 : Math.min(pad, Math.max(dim.w - w - pad, v.ox));
    v.oy = w + pad * 2 <= dim.h ? (dim.h - w) / 2 : Math.min(pad, Math.max(dim.h - w - pad, v.oy));
  }
  function minScale() {
    return (px * 0.96) / SIZE;
  }

  // The wall as a tiny 64 x 64 picture, drawn big later.
  useEffect(() => {
    const c = (wallImg.current ??= document.createElement("canvas"));
    c.width = SIZE;
    c.height = SIZE;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const img = ctx.createImageData(SIZE, SIZE);
    for (let i = 0; i < board.length; i++) {
      const rgb = board[i] === EMPTY ? EMPTY_RGB : PALETTE[board[i]].rgb;
      img.data[i * 4] = rgb[0];
      img.data[i * 4 + 1] = rgb[1];
      img.data[i * 4 + 2] = rgb[2];
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    redraw((n) => n + 1);
  }, [board, version]);

  useEffect(() => {
    if (!guide) {
      guideImg.current = null;
      redraw((n) => n + 1);
      return;
    }
    const c = document.createElement("canvas");
    c.width = guide.w;
    c.height = guide.h;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const img = ctx.createImageData(guide.w, guide.h);
    guide.cells.forEach((col, i) => {
      if (col < 0) return;
      const rgb = PALETTE[col].rgb;
      img.data[i * 4] = rgb[0];
      img.data[i * 4 + 1] = rgb[1];
      img.data[i * 4 + 2] = rgb[2];
      img.data[i * 4 + 3] = 255;
    });
    ctx.putImageData(img, 0, 0);
    guideImg.current = c;
    redraw((n) => n + 1);
  }, [guide]);

  // Draw everything.
  useEffect(() => {
    const c = canvas.current;
    const src = wallImg.current;
    if (!c || !src || !px) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    if (c.width !== Math.round(dim.w * dpr) || c.height !== Math.round(dim.h * dpr)) {
      c.width = Math.round(dim.w * dpr);
      c.height = Math.round(dim.h * dpr);
    }
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const { scale: s, ox, oy } = view.current;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, dim.w, dim.h);
    // A soft shadow under the wall.
    ctx.fillStyle = "rgba(0,0,0,.06)";
    ctx.fillRect(ox + 3, oy + 4, SIZE * s, SIZE * s);
    ctx.drawImage(src, ox, oy, SIZE * s, SIZE * s);
    ctx.strokeStyle = "rgba(0,0,0,.35)";
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(ox) - 0.5, Math.round(oy) - 0.5, Math.round(SIZE * s) + 1, Math.round(SIZE * s) + 1);

    const g = guideImg.current;
    if (g && guide && guideOn) {
      if (s >= 10) {
        // Close up: a small square of the guide's colour in the middle of each square.
        const k = s * 0.36;
        for (let gy = 0; gy < guide.h; gy++)
          for (let gx = 0; gx < guide.w; gx++) {
            const col = guide.cells[gy * guide.w + gx];
            if (col < 0) continue;
            const x = guide.x + gx,
              y = guide.y + gy;
            const sx = ox + x * s,
              sy = oy + y * s;
            if (sx + s < 0 || sy + s < 0 || sx > dim.w || sy > dim.h) continue;
            const now = board[y * SIZE + x];
            const done = now === col;
            // Someone put another colour here: show it in red, so you can fix it.
            if (damage.has(y * SIZE + x)) {
              ctx.strokeStyle = "#e50000";
              ctx.lineWidth = Math.max(2.5, s * 0.17);
              ctx.strokeRect(sx + ctx.lineWidth / 2, sy + ctx.lineWidth / 2, s - ctx.lineWidth, s - ctx.lineWidth);
            }
            ctx.fillStyle = PALETTE[col].hex;
            ctx.globalAlpha = done ? 0.25 : 1;
            ctx.fillRect(sx + (s - k) / 2, sy + (s - k) / 2, k, k);
            if (!done) {
              ctx.globalAlpha = 0.5;
              ctx.strokeStyle = "#222";
              ctx.lineWidth = 1;
              ctx.strokeRect(sx + (s - k) / 2 + 0.5, sy + (s - k) / 2 + 0.5, k - 1, k - 1);
            }
          }
        ctx.globalAlpha = 1;
      } else {
        ctx.globalAlpha = 0.55;
        ctx.drawImage(g, ox + guide.x * s, oy + guide.y * s, guide.w * s, guide.h * s);
        ctx.globalAlpha = 1;
        // Far away: squares that someone changed show as small red marks.
        ctx.fillStyle = "#e50000";
        for (let gy = 0; gy < guide.h; gy++)
          for (let gx = 0; gx < guide.w; gx++) {
            const col = guide.cells[gy * guide.w + gx];
            const x = guide.x + gx,
              y = guide.y + gy;
            if (col < 0 || x >= SIZE || y >= SIZE) continue;
            if (damage.has(y * SIZE + x)) ctx.fillRect(ox + x * s + s * 0.2, oy + y * s + s * 0.2, s * 0.6, s * 0.6);
          }
      }
      // The edge of the guide.
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = "rgba(36,80,164,.7)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(ox + guide.x * s, oy + guide.y * s, guide.w * s, guide.h * s);
      ctx.setLineDash([]);
    }

    // Lines between the squares when you are close.
    if (s >= 12) {
      ctx.strokeStyle = "rgba(0,0,0,.07)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= SIZE; i++) {
        const p = Math.round(ox + i * s) + 0.5;
        if (p >= 0 && p <= dim.w) {
          ctx.moveTo(p, Math.max(0, oy));
          ctx.lineTo(p, Math.min(dim.h, oy + SIZE * s));
        }
        const q = Math.round(oy + i * s) + 0.5;
        if (q >= 0 && q <= dim.h) {
          ctx.moveTo(Math.max(0, ox), q);
          ctx.lineTo(Math.min(dim.w, ox + SIZE * s), q);
        }
      }
      ctx.stroke();
    }

    if (box) {
      const x0 = Math.min(box.a.x, box.b.x),
        y0 = Math.min(box.a.y, box.b.y);
      const x1 = Math.max(box.a.x, box.b.x) + 1,
        y1 = Math.max(box.a.y, box.b.y) + 1;
      ctx.fillStyle = "rgba(229,0,0,.12)";
      ctx.fillRect(ox + x0 * s, oy + y0 * s, (x1 - x0) * s, (y1 - y0) * s);
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = "#e50000";
      ctx.lineWidth = 2;
      ctx.strokeRect(ox + x0 * s, oy + y0 * s, (x1 - x0) * s, (y1 - y0) * s);
      ctx.setLineDash([]);
    }

    if (selected) {
      const sx = ox + selected.x * s,
        sy = oy + selected.y * s;
      const pad = Math.max(2, s * 0.12);
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#ffffff";
      ctx.strokeRect(sx - pad, sy - pad, s + pad * 2, s + pad * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#111111";
      ctx.strokeRect(sx - pad, sy - pad, s + pad * 2, s + pad * 2);
    }
  });

  // Moving, zooming and picking.
  const pointers = useRef(new Map<number, Pt>());
  const gesture = useRef<{
    start: Pt;
    moved: boolean;
    pinch?: { d: number; scale: number; mid: Pt; ox: number; oy: number };
    boxFrom?: Pt;
  } | null>(null);

  function local(e: { clientX: number; clientY: number }): Pt {
    const r = canvas.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function square(p: Pt): Pt | null {
    const { scale: s, ox, oy } = view.current;
    const x = Math.floor((p.x - ox) / s),
      y = Math.floor((p.y - oy) / s);
    return x >= 0 && y >= 0 && x < SIZE && y < SIZE ? { x, y } : null;
  }

  function zoomAt(p: Pt, factor: number) {
    const v = view.current;
    const next = Math.min(MAX_SCALE, Math.max(minScale(), v.scale * factor));
    const k = next / v.scale;
    v.ox = p.x - (p.x - v.ox) * k;
    v.oy = p.y - (p.y - v.oy) * k;
    v.scale = next;
    clamp();
    redraw((n) => n + 1);
  }

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomAt(local(e), Math.exp(-e.deltaY * 0.0018));
    };
    c.addEventListener("wheel", wheel, { passive: false });
    return () => c.removeEventListener("wheel", wheel);
  });

  function down(e: React.PointerEvent) {
    canvas.current?.setPointerCapture(e.pointerId);
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const v = view.current;
      gesture.current = {
        start: p,
        moved: true,
        pinch: {
          d: Math.hypot(a.x - b.x, a.y - b.y) || 1,
          scale: v.scale,
          mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
          ox: v.ox,
          oy: v.oy,
        },
      };
    } else if (pointers.current.size === 1) {
      const sq = boxMode ? square(p) : null;
      gesture.current = { start: p, moved: false, boxFrom: sq ?? undefined };
      if (sq && onBox) onBox({ a: sq, b: sq });
    }
  }

  function move(e: React.PointerEvent) {
    if (!pointers.current.has(e.pointerId)) return;
    const prev = pointers.current.get(e.pointerId)!;
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    const g = gesture.current;
    if (!g) return;
    const v = view.current;
    if (g.pinch && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const next = Math.min(MAX_SCALE, Math.max(minScale(), g.pinch.scale * (d / g.pinch.d)));
      const k = next / g.pinch.scale;
      v.scale = next;
      v.ox = mid.x - (g.pinch.mid.x - g.pinch.ox) * k;
      v.oy = mid.y - (g.pinch.mid.y - g.pinch.oy) * k;
      clamp();
      redraw((n) => n + 1);
      return;
    }
    if (!g.moved && Math.hypot(p.x - g.start.x, p.y - g.start.y) > 6) g.moved = true;
    if (!g.moved) return;
    if (g.boxFrom && onBox) {
      const sq = square(p);
      if (sq) onBox({ a: g.boxFrom, b: sq });
      return;
    }
    v.ox += p.x - prev.x;
    v.oy += p.y - prev.y;
    clamp();
    redraw((n) => n + 1);
  }

  function up(e: React.PointerEvent) {
    const had = pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (!had || !g) return;
    if (pointers.current.size === 0) {
      if (!g.moved && !g.pinch) {
        const sq = square(local(e));
        if (sq) {
          if (boxMode && onBox) onBox({ a: g.boxFrom ?? sq, b: sq });
          else onSelect(sq);
        }
      }
      gesture.current = null;
    } else if (g.pinch) {
      // One finger left after a pinch: keep moving from here, no tap.
      const [rest] = [...pointers.current.values()];
      gesture.current = { start: rest, moved: true };
    }
  }

  // Move the view so a picked square stays on screen (for example after "next square").
  useEffect(() => {
    if (!selected || !px) return;
    const v = view.current;
    const sx = v.ox + selected.x * v.scale,
      sy = v.oy + selected.y * v.scale;
    const m = v.scale * 1.5;
    if (sx < m || sy < m || sx > dim.w - m - v.scale || sy > dim.h - m - v.scale) {
      if (v.scale < 10) v.scale = Math.min(MAX_SCALE, Math.max(10, px / 24));
      v.ox = dim.w / 2 - (selected.x + 0.5) * v.scale;
      v.oy = dim.h / 2 - (selected.y + 0.5) * v.scale;
      clamp();
      redraw((n) => n + 1);
    }
  }, [selected, px]); // eslint-disable-line react-hooks/exhaustive-deps

  const zoomed = view.current.scale > minScale() + 0.01;

  return (
    <div ref={wrap} className="absolute inset-0 select-none overflow-hidden">
      <canvas
        ref={canvas}
        role="img"
        aria-label={`The pixel wall, ${SIZE} by ${SIZE} squares. ${selected ? `Square ${selected.x + 1}, ${selected.y + 1} is picked.` : ""}`}
        className={`absolute inset-0 block h-full w-full touch-none ${boxMode ? "cursor-crosshair" : "cursor-pointer"}`}
        style={{ width: dim.w || "100%", height: dim.h || "100%" }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />
      <div className="absolute bottom-3 right-3 flex flex-col gap-1.5">
        <ZoomButton label="Zoom in" onClick={() => zoomAt(selected ? centerOf(selected) : { x: px / 2, y: px / 2 }, 1.6)}>
          <Icon name="plus" size={18} />
        </ZoomButton>
        {zoomed && (
          <ZoomButton label="Zoom out" onClick={() => zoomAt({ x: dim.w / 2, y: dim.h / 2 }, 1 / 1.6)}>
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.9}
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M5 12h14" />
            </svg>
          </ZoomButton>
        )}
        {zoomed && (
          <ZoomButton label="See the whole wall" onClick={fit}>
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.9}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
            </svg>
          </ZoomButton>
        )}
      </div>
    </div>
  );

  function centerOf(p: Pt): Pt {
    const v = view.current;
    return { x: v.ox + (p.x + 0.5) * v.scale, y: v.oy + (p.y + 0.5) * v.scale };
  }
}

function ZoomButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="press grid h-10 w-10 place-items-center rounded-full border border-ink/70 bg-paper/95 text-ink shadow-sm disabled:opacity-40"
    >
      {children}
    </button>
  );
}
