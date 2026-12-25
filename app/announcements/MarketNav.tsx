"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { KINDS, SET, type Thing } from "@/lib/market";
import { Icon } from "../ui/Icon";
import { Coin, Stall } from "./MarketArt";

export type Place = "front" | Thing["kind"] | "mine";
export const DEPARTMENTS = [{ ...SET, many: "Sets" }, ...KINDS];
export const PLACES: { id: Place; name: string }[] = [{ id: "front", name: "Shop" }, ...DEPARTMENTS.map((k) => ({ id: k.id, name: k.many }))];

const ROW = "tap flex min-h-[44px] w-full select-none items-center gap-2.5 rounded-xl px-3 text-left text-[15px]";
const row = (on: boolean) => `${ROW} ${on ? "bg-ink/[0.07] font-semibold text-ink" : "text-mute hover:bg-ink/[0.04] hover:text-ink"}`;
const Sign = ({ children }: { children: ReactNode }) => (
  <span className="grid w-[22px] shrink-0 place-items-center" aria-hidden="true">
    {children}
  </span>
);
function Group({ name, children, className = "" }: { name: string; children: ReactNode; className?: string }) {
  return (
    <div role="group" aria-label={name} className={`flex flex-col gap-1 ${className}`}>
      <h2 className="flex min-h-[32px] items-center px-3 text-[12px] font-bold uppercase tracking-[0.05em] text-mute">{name}</h2>
      {children}
    </div>
  );
}

/** In the Market the departments stand in the place of the channels, with the way back over them. */
export function MarketNav({ place, news, onPlace, onEarn, onBack, children }: { place: Place; /** Something new waits in the channels. */ news: boolean; onPlace: (p: Place) => void; onEarn: () => void; onBack: () => void; children?: ReactNode }) {
  return (
    <nav aria-label="Market" className="mt-2 flex min-h-0 flex-1 flex-col">
      {/* It stays while the list under it scrolls. It stands where the door was: the second half of a double click must not go back at once. */}
      <button type="button" data-market="back" onClick={(e) => e.detail < 2 && onBack()} className="press tap mb-2 flex min-h-[53px] w-full shrink-0 items-center gap-2.5 rounded-2xl bg-paper px-3 text-left font-show text-[16px] font-bold ring-1 ring-line hover:ring-2 hover:ring-co">
        <Icon name="back" size={20} className="shrink-0 text-co" />
        <span className="min-w-0 flex-1 truncate">Back to channels</span>
        {news && (
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-co">
            <span className="sr-only">, something new</span>
          </span>
        )}
      </button>
      <div className="list-scroll relative -mx-1 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-1 pb-3">
      <Group name="Market">
        {PLACES.map((p) => (
          <button key={p.id} type="button" onClick={() => onPlace(p.id)} aria-current={place === p.id ? "page" : undefined} className={row(place === p.id)}>
            <Sign>{p.id === "front" || p.id === "mine" ? <Icon name="store" size={20} /> : <Stall kind={p.id} size={21} />}</Sign>
            {p.name}
          </button>
        ))}
      </Group>
      <Group name="For you" className="mt-2">
        <button type="button" onClick={() => onPlace("mine")} aria-current={place === "mine" ? "page" : undefined} className={row(place === "mine")}>
          <Sign>
            <Icon name="hanger" size={20} />
          </Sign>
          My things
        </button>
        <button type="button" onClick={onEarn} className={row(false)}>
          <Sign>
            <Coin size={18} />
          </Sign>
          How to earn mimos
        </button>
        <Link href="/design" className={row(false)}>
          <Sign>
            <Icon name="palette" size={20} />
          </Sign>
          Make your own
        </Link>
      </Group>
      {children && <div className="mt-3">{children}</div>}
      </div>
    </nav>
  );
}
