"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { KINDS, SET, type Thing } from "@/lib/market";
import { Icon } from "../ui/Icon";
import { Coin, Sign } from "./MarketArt";

export type Place = "front" | Thing["kind"] | "mine";
export const DEPARTMENTS = [{ ...SET, many: "Sets" }, ...KINDS];
export const PLACES: { id: Place; name: string }[] = [{ id: "front", name: "Shop" }, ...DEPARTMENTS.map((k) => ({ id: k.id, name: k.many }))];
/** How many things every department sells, how many they have, and the mimos of today. */
export type Stock = Record<Thing["kind"] | "mine" | "today" | "cap", number>;

/** One line of the menu: its sign, its name and a number. */
function Line({ sign, name, more, said }: { sign: ReactNode; name: string; more?: ReactNode; /** The number in words. */ said?: string }) {
  return (
    <>
      {sign}
      <span className="min-w-0 flex-1 truncate">{name}</span>
      {more !== undefined && (
        <span className="shrink-0 text-[13.5px] font-medium tabular-nums text-mute" aria-hidden={said ? "true" : undefined}>
          {more}
        </span>
      )}
      {said && <span className="sr-only">, {said}</span>}
    </>
  );
}
const row = (on: boolean) => `tap flex min-h-[48px] w-full shrink-0 select-none items-center gap-3 rounded-2xl pl-1 pr-3 text-left text-[15.5px] font-semibold text-ink ${on ? "bg-paper shadow-[0_1px_4px_rgb(var(--ink)/0.1)] ring-1 ring-line" : "hover:bg-ink/[0.04]"}`;

/** In the Market the departments stand in the place of the channels, with the way back over them. */
export function MarketNav({ place, stock, news, onPlace, onEarn, onBack, children }: { place: Place; stock: Stock | null; /** Something new waits in the channels. */ news: boolean; onPlace: (p: Place) => void; onEarn: () => void; onBack: () => void; children?: ReactNode }) {
  return (
    <nav aria-label="Market" className="mt-1 flex min-h-0 flex-1 flex-col">
      {/* It stays while the list under it scrolls. It stands where the door was: the second half of a double click must not go back at once. */}
      <button type="button" data-market="back" onClick={(e) => e.detail < 2 && onBack()} className="tap group flex min-h-[48px] w-full shrink-0 items-center gap-2.5 rounded-2xl pl-1 pr-3 text-left text-[15px] font-semibold text-mute hover:text-ink">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink/[0.06] text-ink transition-transform group-hover:-translate-x-0.5 group-hover:bg-ink/10">
          <Icon name="back" size={19} />
        </span>
        <span className="min-w-0 flex-1 truncate">Back to channels</span>
        {news && (
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-co">
            <span className="sr-only">, something new</span>
          </span>
        )}
      </button>
      <hr className="mb-1 mt-1.5 shrink-0 border-line" />
      <div className="list-scroll relative -mx-1 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-1 pb-3 pt-1">
        {PLACES.map((p) => {
          const n = p.id !== "front" && p.id !== "mine" ? stock?.[p.id] : undefined;
          return (
            <button key={p.id} type="button" onClick={() => onPlace(p.id)} aria-current={place === p.id ? "page" : undefined} className={row(place === p.id)}>
              <Line sign={<Sign name={p.id} tile />} name={p.name} more={n} said={n === undefined ? undefined : `${n} things`} />
            </button>
          );
        })}
        <hr className="my-2 shrink-0 border-line" />
        <button type="button" onClick={() => onPlace("mine")} aria-current={place === "mine" ? "page" : undefined} className={row(place === "mine")}>
          <Line sign={<Sign name="mine" tile />} name="My things" more={stock?.mine || undefined} said={stock?.mine ? `${stock.mine} things` : undefined} />
        </button>
        <button type="button" onClick={onEarn} className={row(false)}>
          <Line
            sign={
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#fff3cc]">
                <Coin size={24} />
              </span>
            }
            name="Earn mimos"
            more={stock ? `${stock.today}/${stock.cap}` : undefined}
            said={stock ? `today ${stock.today} of ${stock.cap}` : undefined}
          />
        </button>
        <Link href="/design" className={row(false)}>
          <Line sign={<Sign name="make" tile />} name="Make your own" />
        </Link>
        {children && <div className="mt-3">{children}</div>}
      </div>
    </nav>
  );
}
