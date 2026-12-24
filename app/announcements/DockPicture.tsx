"use client";

import { useEffect, useRef, useState } from "react";
import { CAST } from "@/lib/cast";
import { DOCK_PICTURES, dockPicture, type DockPicture as Id } from "@/lib/dockPictures";
import type { Scene } from "@/lib/dockScenes";
import { BANNER_TOPS } from "@/lib/market";
import { HILL_H } from "@/lib/pixelHill";
import { whileHovered } from "@/lib/whileHovered";
import { Icon } from "../ui/Icon";
import { DockHill } from "./DockHill";
import { DockPier } from "./DockSign";

type Drawings = Pick<typeof import("@/lib/dockScenes"), "SCENES" | "pen" | "paintBack">;
/** The walls of the lofi room, with and without music (lofiRoom.ts). */
const ROOMS: Record<string, string> = { "room-lofi": "#4a3f8f", "room-quiet": "#1f2350" };
/** One of the drawn scenes. What stands still is painted once, only the rest is painted again. */
function DockScene({ id, still: frozen }: { id: string; still: boolean | "hover" }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [lib, setLib] = useState<Drawings | null>(null);
  useEffect(() => {
    let on = true;
    // Without a connection the colour of the sky stays.
    const from: Promise<Drawings> = id.startsWith("room-") ? import("@/lib/lofiRoom") : id.startsWith("bot-") ? import("@/lib/botScenes") : id.startsWith("banner-set-") ? import("@/lib/marketSets") : id in BANNER_TOPS ? import("@/lib/marketScenes") : import("@/lib/dockScenes");
    from.then((m) => on && setLib(m), () => {});
    return () => {
      on = false;
    };
  }, [id]);

  useEffect(() => {
    const el = ref.current;
    const c = el?.getContext("2d");
    const scene: Scene | undefined = lib?.SCENES.find((s) => s.id === id);
    if (!el || !c || !lib || !scene) return;
    const back = document.createElement("canvas");
    let tick = 40;
    const paint = () => {
      c.drawImage(back, 0, 0);
      scene.live(lib.pen(c, el.width), tick);
    };
    const fit = new ResizeObserver(() => {
      // Two screen pixels for one of the picture, on every width.
      el.width = back.width = Math.max(100, Math.ceil(el.parentElement!.clientWidth / 2));
      back.height = HILL_H;
      el.style.width = `${el.width * 2}px`;
      const b = back.getContext("2d");
      if (b) lib.paintBack(b, scene, back.width);
      paint();
    });
    fit.observe(el.parentElement!);
    let timer: ReturnType<typeof setInterval> | undefined;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const still = Boolean(frozen) || calm;
    const free =
      frozen === "hover" && !calm
        ? whileHovered(el, (on) => {
            clearInterval(timer);
            timer = on ? setInterval(() => (tick++, paint()), 140) : undefined;
          })
        : undefined;
    // It only moves while it is on the screen.
    const watch = new IntersectionObserver(([e]) => {
      if (still) return;
      clearInterval(timer);
      timer = e.isIntersecting ? setInterval(() => (tick++, paint()), 140) : undefined;
    });
    watch.observe(el);
    return () => {
      free?.();
      clearInterval(timer);
      fit.disconnect();
      watch.disconnect();
    };
  }, [lib, id, frozen]);

  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: CAST.find((f) => `bot-${f.who}` === id)?.sky ?? ROOMS[id] ?? BANNER_TOPS[id] ?? dockPicture(id).top }} aria-hidden="true">
      <canvas ref={ref} width={132} height={HILL_H} className="absolute bottom-0 right-0 max-w-none [image-rendering:pixelated]" style={{ height: HILL_H * 2 }} />
    </div>
  );
}

/** The picture at the top of the channels. `still="hover"`: it moves while the mouse is on its row. */
export function DockPicture({ id, still = false }: { id: string; still?: boolean | "hover" }) {
  if (id === "hill") return <DockHill still={Boolean(still)} />;
  if (id === "dock") return <DockPier still={still} />;
  return <DockScene key={id} id={id} still={still} />;
}

/** All the pictures in small. */
export function PicturePicker({ label, now, onPick }: { label: string; now: Id | null; onPick: (id: Id) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-x-3 gap-y-2.5 p-0.5">
      {DOCK_PICTURES.map(({ id, name }) => {
        const on = id === now;
        return (
          <button key={id} type="button" role="radio" aria-checked={on} onClick={() => onPick(id)} className="press tap group text-left">
            <span className={`relative block h-[71px] overflow-hidden rounded-xl ring-2 ${on ? "ring-co" : "ring-line group-hover:ring-mute/60"}`}>
              {/* The real picture at half its size. */}
              <span className="absolute left-0 top-0 block h-[142px] w-[200%] origin-top-left scale-50">
                <DockPicture id={id} still />
              </span>
              {on && (
                <span className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-co" style={{ color: "rgb(var(--onco, 255 255 255))" }}>
                  <Icon name="check" size={13} />
                </span>
              )}
            </span>
            <span className={`mt-1 block truncate px-0.5 text-[13px] font-semibold ${on ? "text-ink" : "text-mute"}`}>{name}</span>
          </button>
        );
      })}
    </div>
  );
}
