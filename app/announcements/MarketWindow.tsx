"use client";

import { KINDS, SET, partsOf, type Look, type Market as State, type Thing } from "@/lib/market";
import { Modal, ModalHead } from "../ui/Modal";
import { Coin, ThingArt } from "./MarketArt";
import { Face, type Member } from "./Members";
import { ProfileFace, type CardRole } from "./ProfileCard";
import { Framed } from "./Wear";

export const mimos = (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "mimo" : "mimos"}`;

/** One thing from near: your own card with it, what it is, and the button to get it or put it on. */
export function ThingWindow({ thing, state, me, roles, look, has, wears, fresh, busy, problem, onBuy, onWear, onEarn, onClose }: { thing: Thing; state: State; me: Member; roles: CardRole[]; look?: Look; has: boolean; wears: boolean; /** They got it a moment ago. */ fresh: boolean; busy: boolean; problem: string | null; onBuy: () => void; onWear: (on: boolean) => void; onEarn: () => void; onClose: () => void }) {
  const parts = partsOf(thing);
  const set = thing.kind === "set";
  const frame = parts.find((p) => p.kind === "frame");
  const missing = thing.price - state.mimos;
  return (
    <Modal onClose={onClose} labelledBy="item-title" width={720}>
      <div className="flex flex-col sm:grid sm:grid-cols-[272px_minmax(0,1fr)] md:grid-cols-[320px_minmax(0,1fr)] sm:grid-rows-[auto_1fr_auto] sm:gap-x-6 md:gap-x-8">
        <div className="sm:col-start-2 sm:row-start-1">
          <ModalHead id="item-title" title={thing.name} onClose={onClose} />
          <p className="-mt-2 mb-4 text-[15.5px] leading-snug text-mute">{[SET, ...KINDS].find((k) => k.id === thing.kind)!.note}</p>
        </div>
        <div className="mx-auto w-full max-w-[320px] self-start overflow-hidden rounded-[22px] bg-paper ring-1 ring-line sm:col-start-1 sm:row-span-3 sm:row-start-1" role="group" aria-label="Your card with it">
          <ProfileFace m={me} roles={roles.slice(0, 3)} look={{ ...look, ...Object.fromEntries(parts.map((p) => [p.kind, p])) }} />
        </div>

        <div className="mt-6 sm:col-start-2 sm:mt-2">
          {set && (
            <section aria-label="In this set">
              <h3 className="text-[16px] font-bold">In this set</h3>
              <ul className="mt-2 divide-y divide-line">
                {parts.map((p) => (
                  <li key={p.id} className="flex items-center gap-3.5 py-2.5 first:pt-1">
                    <span className="block h-[58px] w-[74px] shrink-0 overflow-hidden rounded-[10px]">
                      <span className="block h-[116px] w-[148px] origin-top-left scale-50">
                        <ThingArt thing={p} />
                      </span>
                    </span>
                    <span className="text-[15.5px] font-semibold">{KINDS.find((k) => k.id === p.kind)!.one}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {frame && !set && (
            <section aria-label="In the chat">
              <h3 className="text-[16px] font-bold">In the chat</h3>
              <div className="mt-2.5 flex items-start gap-4 rounded-2xl bg-rail px-4 py-4">
                <Framed item={frame} size={42} live>
                  <Face m={me} size={42} />
                </Framed>
                <p className="min-w-0 text-[15px] leading-snug">
                  <b className="block truncate text-co">{me.name}</b>
                  Hello everyone!
                </p>
              </div>
            </section>
          )}
          {!frame && <p className="max-w-[300px] text-[15.5px] leading-relaxed text-mute">Everyone in The Dock sees it when they open your profile.</p>}
        </div>

        <div className="sticky -bottom-5 z-[1] -mx-5 -mb-5 mt-4 bg-paper px-5 pb-5 pt-3 sm:static sm:col-start-2 sm:mx-0 sm:mb-0 sm:mt-6 sm:border-t sm:border-line sm:p-0 sm:pt-5">
          <p role="status" className={problem ? "mb-3 rounded-xl bg-badbg px-3.5 py-2.5 text-[14.5px] text-bad" : fresh && !wears ? "mb-3 flex items-center gap-2 text-[15.5px] font-semibold text-ok" : "sr-only"}>
            {problem ?? (fresh ? "It’s yours! Put it on now or later." : "")}
          </p>
          {has ? (
            <button type="button" disabled={busy} onClick={() => onWear(!wears)} className={`btn press w-full ${wears ? "btn-ghost" : "btn-primary"}`}>
              {wears ? (set ? "Take it all off" : "Take it off") : set ? "Put it all on" : "Put it on"}
            </button>
          ) : (
            <>
              <p className="mb-3 flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 font-show text-[25px] font-bold leading-none tabular-nums">
                  <Coin size={24} />
                  {thing.price ? thing.price.toLocaleString("en-GB") : "Free"}
                </span>
                {thing.price > 0 && <span className="text-right text-[14px] leading-snug text-mute">{missing > 0 ? `You have ${mimos(state.mimos)}` : `${mimos(-missing)} left after this`}</span>}
              </p>
              {missing > 0 ? (
                <>
                  <p className="mb-3 text-[15.5px] font-semibold">You need {mimos(missing).replace(" ", " more ")}.</p>
                  <button type="button" onClick={onEarn} className="btn btn-ghost press w-full">
                    How to earn mimos
                  </button>
                </>
              ) : (
                <button type="button" disabled={busy} onClick={onBuy} className="btn btn-primary press w-full">
                  {busy ? "One moment…" : "Get it"}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
