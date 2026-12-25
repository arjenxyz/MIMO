"use client";

import { useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { clock } from "@/lib/watch";
import { DOCK_THEMES, themeVars } from "@/lib/dockThemes";
import { PixelFace } from "../ui/pond/PixelFriend";
import type { PixelName } from "@/lib/pixelFriends";

/** It is dark in a cinema, whatever colours The Dock has. */
const DARK = {
  ...themeVars(DOCK_THEMES.find((t) => t.id === "midnight")!),
  "--paper": "26 17 30",
  "--soft": "62 44 70",
  "--line": "84 62 94",
  "--mute": "196 176 202",
  "--ink": "250 242 250",
  // What is chosen, and the big buttons, are golden.
  "--co": "255 207 110",
  "--coink": "255 224 138",
  "--onco": "58 26 18",
  "--fill": "255 207 110",
  "--fillink": "255 224 138",
  colorScheme: "dark",
} as CSSProperties;

/** The walls next to the screen: the bar above and the chat, a little lighter than the hall. */
const WALL = { ...DARK, "--paper": "36 25 43" } as CSSProperties;

/** Everything of one open room. The colours of The Dock are back as soon as it is gone. */
export function CinemaRoom({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} data-dock="midnight" style={WALL} className="flex min-h-0 min-w-0 flex-1 flex-col bg-paper text-ink">
      {children}
    </section>
  );
}

/** The golden rod under the bar. The curtains hang from it. */
export function Rod({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`relative z-[1] h-[6px] shrink-0 bg-[linear-gradient(#ffe08a_3px,#d08a2c_3px)] ${className}`} />;
}

/** One pixel of the curtain, on the screen. */
const PX = 4;
const FOLDS = ["#8f1a30", "#b8243c", "#d63a50", "#c93048", "#b8243c", "#8f1a30", "#6f1226"];

/** The curtains, the gold line and a soft light on the wall. */
function paint(c: CanvasRenderingContext2D, w: number, h: number) {
  const p = (x: number, y: number, a: number, b: number, colour: string) => {
    c.fillStyle = colour;
    c.fillRect(Math.round(x), Math.round(y), Math.round(a), Math.round(b));
  };
  p(0, 0, w, h, "#1a111e");
  // Light in the middle, in three steps.
  ["#21162a", "#291b33", "#31203c"].forEach((colour, i) => {
    const [a, b] = [w * (0.44 - i * 0.1), h * (0.5 - i * 0.11)];
    for (let y = -Math.floor(b); y <= b; y++) {
      const half = Math.round(a * Math.sqrt(Math.max(0, 1 - (y / b) ** 2)));
      p(w / 2 - half, h * 0.46 + y, half * 2, 1, colour);
    }
  });
  p(0, h - 5, w, 5, "#4a2a26");
  p(0, h - 5, w, 1, "#7a4838");
  // Two curtains, tied back with gold.
  const wide = Math.max(8, Math.min(34, w * (w < 130 ? 0.1 : 0.13)));
  const knot = Math.round(h * 0.66);
  for (let y = 0; y < h - 2; y++) {
    const near = Math.max(0, 1 - Math.abs(y - knot) / (h * 0.42));
    const edge = Math.round(wide * (1 - 0.42 * near * near) + Math.sin(y / 9) * (y < knot ? 0.6 : 1.1));
    for (let x = 0; x < edge; x++) {
      const colour = x === edge - 1 ? "#6f1226" : FOLDS[Math.floor((x / edge) * wide * 0.8) % FOLDS.length];
      p(x, y, 1, 1, colour);
      p(w - 1 - x, y, 1, 1, colour);
    }
    if (Math.abs(y - knot) < 2) {
      p(0, y, edge + 1, 1, y < knot ? "#ffe08a" : "#e0a52c");
      p(w - edge - 1, y, edge + 1, 1, y < knot ? "#ffe08a" : "#e0a52c");
    }
  }
  // The short curtain over the whole width.
  for (let x = 0; x < w; x++) {
    const down = 5 + Math.round(Math.abs(Math.sin(((x - w / 2) / 14) * Math.PI)) * 3);
    p(x, 0, 1, down, FOLDS[Math.abs(Math.floor(x - w / 2)) % FOLDS.length]);
    p(x, down, 1, 1, "#ffcf6e");
  }
}

/** A drawing behind everything in its box. It is made once for a size, and stands still. */
function Drawing({ draw }: { draw: typeof paint }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    const c = el?.getContext("2d");
    if (!el || !box || !c) return;
    const size = new ResizeObserver(() => {
      const [w, h] = [Math.ceil(box.clientWidth / PX), Math.ceil(box.clientHeight / PX)];
      if (el.width === w && el.height === h) return;
      el.width = w;
      el.height = h;
      el.style.width = `${w * PX}px`;
      el.style.height = `${h * PX}px`;
      draw(c, w, h);
    });
    size.observe(box);
    return () => size.disconnect();
  }, [draw]);
  return <canvas ref={ref} width={0} height={0} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 max-w-none [image-rendering:pixelated]" />;
}

/** The wallpaper of the foyer: wide stripes with small stars. It is quiet, for people read on it. */
function wallpaper(c: CanvasRenderingContext2D, w: number, h: number) {
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [a, b] = [x % 24, (y + (Math.floor(x / 24) % 2) * 12) % 24];
      const star = Math.abs(a - 6) + Math.abs(b - 6) < 3 && !(a === 6 && b === 6);
      c.fillStyle = a === 12 || a === 23 ? "#30223a" : star ? "#31233b" : a > 12 ? "#291d31" : "#24192b";
      c.fillRect(x, y, 1, 1);
    }
}

/** The foyer next to the hall, with the chat and the videos in it. */
export function Foyer({ className = "", children }: { className?: string; children: ReactNode }) {
  return (
    <div className={`relative isolate flex min-h-0 flex-1 flex-col overflow-hidden bg-paper lg:w-[380px] lg:flex-none lg:border-l-4 lg:border-[#120b15] ${className}`}>
      <span className="absolute inset-0 -z-10 overflow-hidden">
        <Drawing draw={wallpaper} />
      </span>
      {children}
    </div>
  );
}

/** The dark hall. `curtains`: when no video is on the screen. */
export function Cinema({ curtains = false, className = "", children }: { curtains?: boolean; className?: string; children: ReactNode }) {
  return (
    <div data-dock="midnight" style={DARK} className={`relative overflow-hidden bg-paper text-ink ${className}`}>
      {curtains && <Drawing draw={paint} />}
      {children}
    </div>
  );
}

/** A red seat from behind; who sits in it looks over the back. */
export function Seat({ children, title }: { children?: ReactNode; title?: string }) {
  return (
    <span className={`relative block h-[52px] w-[44px] shrink-0 ${children ? "" : "opacity-40"}`} title={title}>
      <span className="absolute inset-x-0 top-0 flex justify-center">{children}</span>
      <svg viewBox="0 0 22 13" className="absolute bottom-0 left-0 h-[26px] w-[44px]" shapeRendering="crispEdges" aria-hidden="true">
        <path d="M4 0h14v1h1v12H3V1h1Z" fill="#c93048" />
        <path d="M5 0h12v1H5ZM4 1h1v2H4Z" fill="#f0697c" />
        <path d="M5 9h12v4H5Z" fill="#8f1a30" />
        <path d="M0 5h3v8H0ZM19 5h3v8h-3Z" fill="#a82038" />
        <path d="M0 5h3v1H0ZM19 5h3v1h-3Z" fill="#f0697c" />
      </svg>
    </span>
  );
}

const CAST: PixelName[] = ["frog", "mimo", "duck", "snail", "badger"];
/** Mimo and its friends in the front row. */
export function FrontRow() {
  return (
    <div className="flex justify-center gap-1.5" aria-hidden="true">
      {CAST.map((who) => (
        <Seat key={who}>
          <PixelFace who={who} className="h-[32px] w-auto" />
        </Seat>
      ))}
    </div>
  );
}

/** The door of a room: open with light behind it, or shut with a lock. */
export function PixelDoor({ open, size = 40 }: { open: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 14 16" width={(size * 14) / 16} height={size} shapeRendering="crispEdges" aria-hidden="true" className="shrink-0">
      <path d="M0 0h14v16H0Z" fill="#7a4838" />
      <path d="M0 0h14v1H0Z" fill="#b07a5c" />
      {open ? (
        <>
          <path d="M2 2h10v14H2Z" fill="#ffe08a" />
          <path d="M6 5h6v11H6Z" fill="#fff6cf" />
          <path d="M2 2h4v14H2Z" fill="#c93048" />
          <path d="M5 2h1v14H5Z" fill="#8f1a30" />
          <path d="M4 9h1v2H4Z" fill="#ffcf6e" />
        </>
      ) : (
        <>
          <path d="M2 2h10v14H2Z" fill="#c93048" />
          <path d="M3 3h8v3H3Z" fill="#a82038" />
          <path d="M5 7h4v1h1v2H4V8h1Z" fill="#6f1226" />
          <path d="M6 8h2v2H6Z" fill="#c93048" />
          <path d="M4 10h6v4H4Z" fill="#ffcf6e" />
          <path d="M4 13h6v1H4Z" fill="#e0a52c" />
          <path d="M6 11h2v2H6Z" fill="#6f1226" />
        </>
      )}
    </svg>
  );
}

/** The countdown of a room with nobody inside, like 0:42. */
export function Closing({ at }: { at: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(t);
  }, []);
  return (
    <span className="tabular-nums" aria-hidden="true">
      {clock(Math.max(0, Math.ceil((at - now) / 1000)))}
    </span>
  );
}

const ICONS = {
  play: ["a...", "aa..", "aaa.", "aaaa", "aaa.", "aa..", "a..."],
  pause: ["aa...aa", "aa...aa", "aa...aa", "aa...aa", "aa...aa", "aa...aa", "aa...aa"],
  next: ["a...aa", "aa..aa", "aaa.aa", "aaaaaa", "aaa.aa", "aa..aa", "a...aa"],
  send: ["aa.....", "aaaa...", ".aaaaa.", "..aaaaa", ".aaaaa.", "aaaa...", "aa....."],
  screen: ["aaaaaaaaa", "a.......a", "a.......a", "a.......a", "aaaaaaaaa", "...aaa...", "..aaaaa.."],
  chat: ["aaaaaaaa", "aaaaaaaa", "a.a..a.a", "aaaaaaaa", "aaaaaaaa", ".aa.....", ".a......"],
  film: ["a.aaaa.a", "aaa..aaa", "a.a..a.a", "aaaaaaaa", "a.a..a.a", "aaa..aaa", "a.aaaa.a"],
  bin: ["..aaa..", "aaaaaaa", ".......", ".aaaaa.", ".a.a.a.", ".a.a.a.", ".aaaaa."],
  again: [".aaaa.a", "a....aa", "a...aaa", "a......", "a.....a", "a.....a", ".aaaaa."],
  stop: ["aaaaaaa", "aaaaaaa", "aaaaaaa", "aaaaaaa", "aaaaaaa", "aaaaaaa", "aaaaaaa"],
};

export function PixelIcon({ name, height }: { name: keyof typeof ICONS; height: number }) {
  return (
    <svg viewBox={`0 0 ${ICONS[name][0].length} 7`} height={height} shapeRendering="crispEdges" aria-hidden="true">
      {ICONS[name].flatMap((row, y) => [...row].map((c, x) => c === "a" && <rect key={`${x}.${y}`} x={x} y={y} width={1.02} height={1.02} fill="currentColor" />))}
    </svg>
  );
}

/** A box whose corners are cut in steps, like everything drawn in pixels. */
const STEPS = "polygon(0 6px,3px 6px,3px 3px,6px 3px,6px 0,calc(100% - 6px) 0,calc(100% - 6px) 3px,calc(100% - 3px) 3px,calc(100% - 3px) 6px,100% 6px,100% calc(100% - 6px),calc(100% - 3px) calc(100% - 6px),calc(100% - 3px) calc(100% - 3px),calc(100% - 6px) calc(100% - 3px),calc(100% - 6px) 100%,6px 100%,6px calc(100% - 3px),3px calc(100% - 3px),3px calc(100% - 6px),0 calc(100% - 6px))";

/** One key of the projector. It has a lower edge, and goes down when it is pressed. */
export function PixelKey({ icon, label, gold = false, onClick, children }: { icon?: keyof typeof ICONS; label: string; gold?: boolean; onClick: () => void; children?: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={`tap group shrink-0 rounded-md ${gold ? "h-11 w-[52px]" : "h-10 w-[42px] max-[370px]:w-[37px]"}`}>
      <span className={`grid h-full w-full place-items-center pb-[3px] text-[13.5px] font-bold tabular-nums group-active:pb-0 group-active:shadow-none ${gold ? "bg-[#ffcf6e] text-[#3a1a12] shadow-[inset_0_-4px_0_#d08a2c] group-hover:bg-[#ffe08a]" : "bg-soft text-ink shadow-[inset_0_-4px_0_#2a1c32] group-hover:bg-line"}`} style={{ clipPath: STEPS }}>
        {icon ? <PixelIcon name={icon} height={gold ? 17 : 14} /> : children}
      </span>
    </button>
  );
}

/** The speed: a key, and a small list above it. */
export function PixelSpeed({ value, rates, onPick }: { value: number; rates: readonly number[]; onPick: (rate: number) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const key = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLElement>("[aria-checked=true]")?.focus();
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    // A press on the video never reaches this page; it only takes the focus.
    const left = () => setOpen(false);
    document.addEventListener("pointerdown", away);
    window.addEventListener("blur", left);
    return () => {
      document.removeEventListener("pointerdown", away);
      window.removeEventListener("blur", left);
    };
  }, [open]);
  const close = () => {
    setOpen(false);
    key.current?.focus();
  };
  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    if (!open) return;
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
    } else if (e.key === "Tab") setOpen(false);
    else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const all = [...box.current!.querySelectorAll<HTMLElement>("[role=menuitemradio]")];
      const n = all.indexOf(document.activeElement as HTMLElement) + (e.key === "ArrowDown" ? 1 : -1);
      all[(n + all.length) % all.length].focus();
    }
  };
  return (
    <span ref={box} onKeyDown={onKey} className="relative block h-10 w-[56px] shrink-0 max-[370px]:w-[46px]">
      <button ref={key} type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label={`Speed for everyone: ${value}×`} title="Speed for everyone" className="tap group h-full w-full rounded-md">
        <span className={`grid h-full w-full place-items-center pb-[3px] text-[13.5px] font-bold tabular-nums shadow-[inset_0_-4px_0_#2a1c32] ${open ? "bg-line" : "bg-soft group-hover:bg-line"}`} style={{ clipPath: STEPS }}>
          {value}×
        </span>
      </button>
      {open && (
        // The outer shape is the edge, the inner one the paper.
        <span role="menu" aria-label="Speed for everyone" className="absolute bottom-full right-0 z-30 mb-1.5 block w-[104px] bg-[#6f5480] p-[3px]" style={{ clipPath: STEPS }}>
          <span className="block bg-[#2a1c32] p-1" style={{ clipPath: STEPS }}>
            {[...rates].reverse().map((r) => (
              <button
                key={r}
                type="button"
                role="menuitemradio"
                aria-checked={r === value}
                tabIndex={-1}
                onClick={() => {
                  close();
                  if (r !== value) onPick(r);
                }}
                className={`flex h-10 w-full items-center justify-center text-[14px] font-bold tabular-nums outline-none ${r === value ? "bg-[#ffcf6e] text-[#3a1a12] focus-visible:bg-[#ffe08a]" : "text-ink hover:bg-soft focus-visible:bg-soft"}`}
              >
                {r}×
              </button>
            ))}
          </span>
        </span>
      )}
    </span>
  );
}

/** The time of the video: a red carpet, and Duko walks over it. The real slider lies on top, unseen. */
export function PixelSeek({ share, children }: { /** 0 to 1 */ share: number; children: ReactNode }) {
  const at = `${(Math.min(1, Math.max(0, share)) * 100).toFixed(2)}%`;
  return (
    <span className="group relative block h-9 min-w-0 flex-1 rounded-md ring-[#ffcf6e] [&:has(:focus-visible)]:ring-2">
      <span className="absolute inset-x-0 bottom-[5px] h-3 bg-soft" style={{ clipPath: "polygon(0 3px,3px 3px,3px 0,calc(100% - 3px) 0,calc(100% - 3px) 3px,100% 3px,100% calc(100% - 3px),calc(100% - 3px) calc(100% - 3px),calc(100% - 3px) 100%,3px 100%,3px calc(100% - 3px),0 calc(100% - 3px))" }} aria-hidden="true">
        <span className="absolute inset-y-0 left-0 bg-[#c93048] shadow-[inset_0_3px_0_#ffcf6e,inset_0_-3px_0_#8f1a30]" style={{ width: at }} />
      </span>
      {/* It stays inside the bar at both ends. */}
      <span className="pointer-events-none absolute inset-x-[13px] bottom-[14px]" aria-hidden="true">
        <span className="absolute bottom-0 -translate-x-1/2" style={{ left: at }}>
          <PixelFace who="duck" className="h-[22px] w-auto -scale-x-100" />
        </span>
      </span>
      {children}
    </span>
  );
}

/** The big golden button of the cinema, cut like the keys below the video. */
export function GoldButton({ icon = false, className = "", children, ...rest }: { /** With a play sign. */ icon?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...rest} className={`tap group inline-block min-h-[52px] rounded-md disabled:opacity-50 ${className}`}>
      <span className="flex min-h-[52px] w-full items-center justify-center gap-3 bg-[#ffcf6e] px-7 pb-[4px] font-show text-[17px] font-bold text-[#3a1a12] shadow-[inset_0_-5px_0_#d08a2c] group-enabled:group-hover:bg-[#ffe08a] group-enabled:group-active:pb-0 group-enabled:group-active:shadow-none" style={{ clipPath: STEPS }}>
        {icon && <PixelIcon name="play" height={16} />}
        {children}
      </span>
    </button>
  );
}

/** A cinema ticket, with a bite out of each side. */
const TICKET = "polygon(0 0,100% 0,100% calc(50% - 12px),calc(100% - 4px) calc(50% - 12px),calc(100% - 4px) calc(50% - 8px),calc(100% - 8px) calc(50% - 8px),calc(100% - 8px) calc(50% + 8px),calc(100% - 4px) calc(50% + 8px),calc(100% - 4px) calc(50% + 12px),100% calc(50% + 12px),100% 100%,0 100%,0 calc(50% + 12px),4px calc(50% + 12px),4px calc(50% + 8px),8px calc(50% + 8px),8px calc(50% - 8px),4px calc(50% - 8px),4px calc(50% - 12px),0 calc(50% - 12px))";
const HOLES = "repeating-linear-gradient(90deg,#c93048 0 4px,transparent 4px 12px)";

/** What is on the screen, or comes next, printed on a ticket. */
export function Ticket({ label, title }: { label: string; title: string }) {
  return (
    <div className="w-full max-w-[460px] bg-[#fff3d6] px-5 py-3 text-[#3a1a12] md:px-9 md:py-5" style={{ clipPath: TICKET, backgroundImage: `${HOLES},${HOLES}`, backgroundSize: "calc(100% - 24px) 4px", backgroundPosition: "12px 6px, 12px calc(100% - 6px)", backgroundRepeat: "no-repeat" }}>
      <p className="text-[13px] font-bold text-[#a8223a]">{label}</p>
      <h2 className="headword mt-0.5 line-clamp-2 break-words text-[19px] !text-[#3a1a12] leading-tight md:text-[26px]">{title}</h2>
    </div>
  );
}

/** The key that sends a message. */
export function SendKey({ disabled }: { disabled: boolean }) {
  return (
    <button type="submit" disabled={disabled} aria-label="Send" className="tap group h-10 w-[42px] shrink-0 rounded-md disabled:opacity-40">
      <span className="grid h-full w-full place-items-center bg-[#ffcf6e] pb-[3px] text-[#3a1a12] shadow-[inset_0_-4px_0_#d08a2c] group-enabled:group-hover:bg-[#ffe08a] group-enabled:group-active:pb-0 group-enabled:group-active:shadow-none" style={{ clipPath: STEPS }}>
        <PixelIcon name="send" height={14} />
      </span>
    </button>
  );
}

const LIT = "polygon(0 4px,4px 4px,4px 0,calc(100% - 4px) 0,calc(100% - 4px) 4px,100% 4px,100% 100%,0 100%)";
const BULBS = "linear-gradient(90deg,#ffe9a8 0 4px,transparent 4px 12px,#d08a2c 12px 16px,transparent 16px)";

/** The red sign over the foyer, with a row of bulbs. The part you are in is lit. */
export function Sign<T extends string>({ label, parts, on, onPick, className = "" }: { className?: string; label: string; parts: readonly { id: T; text: string; icon: "screen" | "chat" | "film"; count?: number; /** Something new is in it. */ dot?: boolean }[]; on: T; onPick: (id: T) => void }) {
  return (
    <div className={`relative shrink-0 bg-[#8f1a30] px-3 pb-[12px] pt-2 shadow-[inset_0_-12px_0_#6f1226] max-lg:pb-0 max-lg:pt-1 max-lg:shadow-none ${className}`}>
      <div role="tablist" aria-label={label} className="flex min-w-0 flex-1 gap-1.5">
        {parts.map((p) => (
          <button key={p.id} type="button" role="tab" aria-selected={on === p.id} onClick={() => onPick(p.id)} className="tap group min-h-[42px] min-w-0 flex-1 max-lg:min-h-[38px]">
            <span className={`flex h-[42px] w-full items-center justify-center gap-2.5 max-lg:h-[38px] max-lg:gap-1.5 font-show text-[16px] font-bold ${on === p.id ? "bg-[#fff3d6] text-[#8f1a30]" : "bg-[#7a1529] text-[#ffc9cf] group-hover:bg-[#a82038] group-hover:text-white"}`} style={{ clipPath: LIT }}>
              <span className="max-[350px]:hidden">
                <PixelIcon name={p.icon} height={14} />
              </span>
              {p.text}
              {p.count ? <span className={`px-1.5 text-[13px] leading-[20px] tabular-nums ${on === p.id ? "bg-[#8f1a30] text-[#fff3d6]" : "bg-[#ffcf6e] text-[#3a1a12]"}`}>{p.count}</span> : null}
              {p.dot && (
                <span className="h-2 w-2 bg-[#ffcf6e]">
                  <span className="sr-only">New messages</span>
                </span>
              )}
            </span>
          </button>
        ))}
      </div>
      <span aria-hidden="true" className="absolute inset-x-3 bottom-1 h-1 max-lg:hidden" style={{ backgroundImage: BULBS, backgroundSize: "24px 4px" }} />
    </div>
  );
}

/** A lamp on the wall, with its light in steps. */
export function Lamp() {
  return (
    <svg viewBox="0 0 16 16" className="h-12 w-12 shrink-0 max-lg:hidden" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M4 0h8v1h2v2h1v7h-1v2h-2v1H4v-1H2v-2H1V3h1V1h2Z" fill="#3d2a38" />
      <path d="M5 2h6v1h2v6h-2v2H5V9H3V3h2Z" fill="#573a3c" />
      <path d="M6 3h4v1h1v4H5V4h1Z" fill="#ffe9a8" />
      <path d="M7 4h2v3H7Z" fill="#fffbe8" />
      <path d="M4 8h8v1h-1v1H5V9H4Z" fill="#ffcf6e" />
      <path d="M7 10h2v4H7ZM6 14h4v1H6Z" fill="#d08a2c" />
    </svg>
  );
}

/** A small ticket in the chat: another video came on the screen. */
export function Stub({ label, title }: { label: string; title: string }) {
  return (
    <div className="mx-2 my-1.5 flex shrink-0 items-stretch lg:my-2.5 bg-[#fff3d6] text-[#3a1a12]" style={{ clipPath: TICKET }}>
      <span className="grid w-[46px] shrink-0 place-items-center border-r-4 border-dotted border-[#c93048]/60 pl-1.5 text-[#c93048]">
        <PixelIcon name="film" height={16} />
      </span>
      <p className="min-w-0 flex-1 py-1.5 pl-3 pr-5 leading-snug lg:py-2">
        <span className="block text-[12px] font-bold text-[#a8223a]">{label}</span>
        <span className="line-clamp-1 break-all text-[14.5px] font-bold lg:line-clamp-2 lg:break-words">{title}</span>
      </p>
    </div>
  );
}

const HELLOS = ["Hi everyone!", "What are we watching?", "I love this video!"];

/** Nobody has written yet: Mimo and Duko wait in the front row, with ideas for a first message. */
export function QuietRoom({ onPick }: { onPick: (text: string) => void }) {
  return (
    <div className="m-auto flex w-full flex-col items-center py-2 text-center lg:max-w-[300px] lg:py-4">
      <span className="relative bg-[#fff3d6] px-4 py-2 text-[15px] font-bold text-[#3a1a12]" style={{ clipPath: STEPS }}>
        No messages yet. Say hello!
      </span>
      <span aria-hidden="true" className="mb-1 h-2 w-2 translate-x-[-26px] bg-[#fff3d6] [@media(max-height:560px)]:max-lg:hidden shadow-[-4px_4px_0_-2px_#fff3d6]" />
      <span className="flex gap-1.5 [@media(max-height:560px)]:max-lg:hidden" aria-hidden="true">
        {(["mimo", "duck"] as const).map((who) => (
          <Seat key={who}>
            <PixelFace who={who} className="h-[32px] w-auto" />
          </Seat>
        ))}
      </span>
      <span className="mt-2.5 flex max-w-[320px] flex-wrap justify-center gap-2 lg:mt-4">
        {HELLOS.map((t) => (
          <button key={t} type="button" onClick={() => onPick(t)} className="tap group min-h-[40px] shrink-0">
            <span className="flex h-10 items-center whitespace-nowrap bg-soft px-3 text-[14px] font-semibold lg:px-3.5 group-hover:bg-line" style={{ clipPath: STEPS }}>
              {t}
            </span>
          </button>
        ))}
      </span>
    </div>
  );
}

const SKIES = [
  ["#2b2a6b", "#4a3f94", "#ffcf6e", "#23512f", "#17381f"],
  ["#c9546a", "#f08a6a", "#ffe9a8", "#5b2a55", "#3b1b3f"],
  ["#2a6f97", "#5fb0c9", "#fff3d6", "#2f7d5b", "#1d5540"],
  ["#5a2b6b", "#a24b86", "#ffd2e0", "#2d2a5c", "#1d1b40"],
];

/** A small drawn poster, for a video whose picture is not here. */
function Poster({ id }: { id: number }) {
  const [top, low, sun, back, front] = SKIES[id % SKIES.length];
  const hill = (base: number, high: number, turn: number) => Array.from({ length: 32 }, (_, x) => Math.round(base - high * Math.sin(((x + turn) / 32) * Math.PI * 1.6)));
  return (
    <svg viewBox="0 0 32 18" className="h-full w-full" shapeRendering="crispEdges" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="32" height="18" fill={top} />
      <rect y="7" width="32" height="11" fill={low} />
      <path d="M1 0h4v1h1v4H5v1H1V5H0V1h1Z" transform={`translate(${6 + ((id * 7) % 18)} 3)`} fill={sun} />
      {hill(12, 3, id * 5).map((y, x) => (
        <rect key={`b${x}`} x={x} y={y} width="1.02" height="18" fill={back} />
      ))}
      {hill(15, 2, id * 11 + 9).map((y, x) => (
        <rect key={`f${x}`} x={x} y={y} width="1.02" height="18" fill={front} />
      ))}
    </svg>
  );
}

const HOLE = "linear-gradient(transparent 5px,#4f3a5a 5px 13px,transparent 13px)";

/** A strip of film. Every video is one picture on it. */
export function Film({ children }: { children: ReactNode }) {
  return (
    <ul className="relative bg-[#120b15] px-[22px] py-1.5">
      {["left-[7px]", "right-[7px]"].map((side) => (
        <li key={side} role="presentation" aria-hidden="true" className={`absolute bottom-[5px] top-[5px] w-2 ${side}`} style={{ backgroundImage: HOLE, backgroundSize: "8px 18px", backgroundRepeat: "no-repeat round" }} />
      ))}
      {children}
    </ul>
  );
}

/** One picture on the film. `src` only once YouTube may be asked for it. */
export function Frame({ id, src, title, note, length, now = false, old = false, onPlay, onRemove }: { id: number; src: string | null; title: string; note: string; length: string | null; /** It is on the screen. */ now?: boolean; old?: boolean; onPlay?: () => void; onRemove?: () => void }) {
  const [broken, setBroken] = useState(false);
  const picture = (
    <span className={`relative block h-[63px] w-[108px] overflow-hidden border-[3px] ${now ? "border-[#ffcf6e]" : "border-[#4f3a5a] group-enabled:group-hover:border-[#ffcf6e]"}`}>
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} className="h-full w-full object-cover" />
      ) : (
        <Poster id={id} />
      )}
      {length && <span className="absolute bottom-0 right-0 bg-[#120b15] px-1 text-[11.5px] font-bold leading-[17px] tabular-nums text-white">{length}</span>}
      {onPlay && (
        <span className="absolute left-1/2 top-1/2 grid h-7 w-8 -translate-x-1/2 -translate-y-1/2 place-items-center bg-[#ffcf6e] text-[#3a1a12] shadow-[inset_0_-3px_0_#d08a2c] group-hover:bg-[#ffe08a]">
          <PixelIcon name={old ? "again" : "play"} height={14} />
        </span>
      )}
    </span>
  );
  const say = `${old ? "Play again" : "Play now"}: ${title}`;
  return (
    <li className="flex items-center gap-3 border-b-2 border-[#2a1c32] py-2.5 last:border-0">
      {onPlay ? (
        <button type="button" onClick={onPlay} aria-label={say} title={old ? "Play again" : "Play now"} className="tap group shrink-0">
          {picture}
        </button>
      ) : (
        <span className="shrink-0">{picture}</span>
      )}
      <div className="min-w-0 flex-1">
        {now && <p className="text-[12px] font-bold text-co">On the screen now</p>}
        <p className="line-clamp-2 break-words text-[14.5px] font-semibold leading-snug" title={title}>
          {title}
        </p>
        <p className="mt-0.5 truncate text-[12.5px] text-mute">{note}</p>
      </div>
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label={`Remove: ${title}`} title="Remove" className="tap grid h-10 w-8 shrink-0 place-items-center rounded-md text-mute hover:bg-badbg hover:text-bad">
          <PixelIcon name="bin" height={15} />
        </button>
      )}
    </li>
  );
}
