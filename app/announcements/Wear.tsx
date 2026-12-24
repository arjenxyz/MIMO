"use client";

import { useEffect, useState, type ReactNode } from "react";
import { bannerArt, itemUrl, type MarketItem } from "@/lib/market";
import { FRAME_SCALE, frameUrl } from "@/lib/marketArt";
import { DockPicture } from "./DockPicture";

/** A face with a frame around it. The frame takes no room of its own, so nothing next to it moves. */
export function Framed({ item, size, children }: { item: MarketItem | undefined; size: number; children: ReactNode }) {
  // Our own frames are painted in the browser.
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => setSrc(item ? (itemUrl(item) ?? frameUrl(item.id)) : null), [item]);
  if (!item) return <>{children}</>;
  const wide = Math.round(size * FRAME_SCALE);
  return (
    <span className="relative block shrink-0" style={{ width: size, height: size }}>
      {children}
      {src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" aria-hidden="true" onError={() => setSrc(null)} className="pointer-events-none absolute max-w-none select-none object-contain" style={{ width: wide, height: wide, left: (size - wide) / 2, top: (size - wide) / 2 }} />
      )}
    </span>
  );
}

/** A banner from the Market: a drawing that moves, or the picture the developer added. */
export function BannerArt({ item, still = false }: { item: MarketItem; still?: boolean }) {
  const url = itemUrl(item);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <DockPicture id={bannerArt(item.id)} still={still} />;
}
