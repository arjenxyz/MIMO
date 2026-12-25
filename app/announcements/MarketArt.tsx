"use client";

import { useId } from "react";
import { itemUrl, partsOf, type Look, type Thing } from "@/lib/market";
import { MOVING_CARDS, cardStyle } from "@/lib/marketArt";
import { Icon } from "../ui/Icon";
import { PixelFriend } from "../ui/pond/PixelFriend";
import { MovingCard } from "./MovingCard";
import { BannerArt, Framed } from "./Wear";

const COIN = ["...oooooo...", "..oyyyyyyo..", ".oyyllllyyo.", "oyylyyyyyyyo", "oylyKyyKyydo", "oylyKyyKyydo", "oylyyyyyyydo", "oyyKyyyyKydo", "oyyyKKKKyydo", ".oyyyyyyddo.", "..oyddddyo..", "...oooooo..."];
const COIN_COLOURS: Record<string, string> = { o: "#b9781c", y: "#ffcf3c", l: "#fff0a0", d: "#f0ac2e", K: "#7a4a12" };
const STALL = ["ccwwccwwccwwcc", "ccwwccwwccwwcc", "ccwwccwwccwwcc", "ccwwccwwccwwcc", "cc..cc..cc..cc", ".b..........b.", ".b..........b.", ".b..........b.", "bbbbbbbbbbbbbb", ".dddddddddddd.", ".dddddddddddd.", ".dddddddddddd."];

/** Letters to pixels: every letter is one colour, a point is nothing. */
function Pixels({ rows, colours, width, className = "" }: { rows: string[]; colours: Record<string, string>; width: number; className?: string }) {
  const w = rows[0].length;
  return (
    <svg width={width} height={(width * rows.length) / w} viewBox={`0 0 ${w} ${rows.length}`} shapeRendering="crispEdges" aria-hidden="true" className={`shrink-0 ${className}`}>
      {rows.flatMap((row, y) => [...row].map((l, x) => l !== "." && <rect key={`${x}.${y}`} x={x} y={y} width={1.02} height={1.02} fill={colours[l]} />))}
    </svg>
  );
}
/** One mimo: a gold coin with a smile. */
export const Coin = ({ size = 16, className }: { size?: number; className?: string }) => <Pixels rows={COIN} colours={COIN_COLOURS} width={size} className={className} />;

/** Every department is a stall on the pier, with its own colour. */
export const STALLS: Record<Thing["kind"], string> = { set: "#3d5cf0", frame: "#ff7f66", card: "#8a6cf0", banner: "#1fa58f" };
export const Stall = ({ kind, size = 28 }: { kind: Thing["kind"]; size?: number }) => <Pixels rows={STALL} colours={{ c: STALLS[kind], w: "#dde3f6", b: "#8a5a3c", d: "#b57b54" }} width={size} />;

/** The striped cloth over a shop window, with a red stripe in the middle, so both ends are the same. `px`: how big one pixel of it is. */
export function Awning({ px, className = "" }: { px: number; className?: string }) {
  const id = useId();
  return (
    <svg width="100%" height={13 * px} className={`block ${className}`} shapeRendering="crispEdges" aria-hidden="true">
      <pattern id={id} x="50%" width={28 * px} height={13 * px} patternUnits="userSpaceOnUse">
        {["#ff7f66", "#ffffff", "#ff7f66"].map((c, i) => (
          <g key={i} transform={`scale(${px}) translate(${i * 14 - 7})`}>
            <path d="M0 0h14v9h-1v2h-2v1h-2v1h-4v-1h-2v-1h-2v-2h-1z" fill={c} />
            <path d="M0 0h14v2h-14z" fill="#0b1650" opacity=".09" />
          </g>
        ))}
      </pattern>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

/** The way into the Market, in the list of channels: the front of the shop in small, with its two sellers. */
export function ShopDoor({ here, onOpen }: { here: boolean; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} aria-current={here ? "page" : undefined} className={`press tap group relative mb-3 mt-1 block w-full shrink-0 overflow-hidden rounded-2xl bg-[#0f1f6b] text-left text-white ${here ? "ring-2 ring-co ring-offset-2 ring-offset-rail" : "hover:bg-[#172b8a]"}`}>
      {/* The cloth begins a little over the edge, so the door stays low. */}
      <Awning px={2} className="-mt-2" />
      <span className="block px-3.5 pb-[11px] pt-[7px] font-show text-[17px] font-bold leading-none">Market</span>
      <span className="absolute bottom-0 right-3.5 flex items-end gap-1.5" aria-hidden="true">
        <PixelFriend who="frog" scale={2} still="hover" />
        <PixelFriend who="duck" scale={2} still="hover" />
      </span>
    </button>
  );
}

/** Nobody’s face: in the shop the thing itself is what you look at. */
export function Blank({ size }: { size: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-full bg-[#c3cdec] text-white" style={{ width: size, height: size }}>
      <Icon name="user" size={Math.round(size * 0.56)} />
    </span>
  );
}

/**
 * A thing of the Market in its box: always the same small profile card, and only what is sold has colours.
 * So a frame, a card and a banner can’t be mistaken for each other.
 */
export function ThingArt({ thing, big = false, small = false }: { thing: Thing; /** In the shop window. */ big?: boolean; /** Three in a row on a phone. */ small?: boolean }) {
  const look: Look = Object.fromEntries(partsOf(thing).map((p) => [p.kind, p]));
  if (thing.kind === "frame")
    return (
      // Beside the channels on a middle screen the places are the smallest.
      <span className="grid h-full w-full place-items-center bg-[#e8ecfa] md:max-lg:[&>*]:scale-[0.84]">
        <Framed item={thing} size={small ? 58 : 84}>
          <Blank size={small ? 58 : 84} />
        </Framed>
      </span>
    );
  const { banner, card, frame } = look;
  const face = big ? 76 : small ? 34 : 46;
  const seam = big ? 47 : banner ? (card ? 50 : 63) : 30;
  const moves = card && !card.image && card.id in MOVING_CARDS;
  return (
    <span className="relative block h-full w-full overflow-hidden bg-[#f4f6fd]">
      <span className="absolute inset-x-0 top-0 block overflow-hidden bg-[#d5dcf3]" style={{ height: `${seam}%` }}>
        {banner && <BannerArt item={banner} still={big ? false : "hover"} />}
      </span>
      <span className="absolute inset-x-0 bottom-0 block" style={{ ...(card && cardStyle(card.id, itemUrl(card), card.dark)), top: `${seam}%` }}>
        {moves && <MovingCard id={card.id} small={!big} />}
        <span className={`absolute rounded-full ${big ? "left-5 p-1" : small ? "left-2 p-[2px]" : "left-3 p-[3px]"}`} style={{ top: -face * 0.56, backgroundColor: card ? "rgb(var(--paper))" : "#f4f6fd" }}>
          <Framed item={frame} size={face} live={big}>
            <Blank size={face} />
          </Framed>
        </span>
        {/* The words of the card, only as lines. */}
        {!big && !small && !frame && (
          <span className="absolute left-[70px] top-2.5 block" aria-hidden="true">
            <span className={`block h-[5px] w-14 rounded-full ${card ? "bg-ink/50" : "bg-[#c3cdec]"}`} />
            <span className={`mt-[5px] block h-[5px] w-9 rounded-full ${card ? "bg-ink/25" : "bg-[#dbe1f4]"}`} />
          </span>
        )}
      </span>
    </span>
  );
}
