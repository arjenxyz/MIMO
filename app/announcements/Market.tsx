"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { setLook, useLooks } from "@/lib/dockLooks";
import { KINDS, SET, itemUrl, marketError, partsOf, readMarket, type ItemKind, type Look, type Market as State, type MarketItem, type MarketSet, type Thing } from "@/lib/market";
import { MOVING_CARDS, cardStyle } from "@/lib/marketArt";
import { createClient } from "@/lib/supabase/client";
import { Icon } from "../ui/Icon";
import { Modal, ModalHead } from "../ui/Modal";
import { PixelFriend } from "../ui/pond/PixelFriend";
import { DockPicture } from "./DockPicture";
import { Face, type Member } from "./Members";
import { ProfileFace, type CardRole } from "./ProfileCard";
import { MovingCard } from "./MovingCard";
import { BannerArt, Framed } from "./Wear";

const COIN = ["...oooooo...", "..oyyyyyyo..", ".oyyllllyyo.", "oyylyyyyyyyo", "oylyKyyKyydo", "oylyKyyKyydo", "oylyyyyyyydo", "oyyKyyyyKydo", "oyyyKKKKyydo", ".oyyyyyyddo.", "..oyddddyo..", "...oooooo..."];
const COIN_COLOURS: Record<string, string> = { o: "#b9781c", y: "#ffcf3c", l: "#fff0a0", d: "#f0ac2e", K: "#7a4a12" };
/** One mimo: a gold coin with a smile. */
export function Coin({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true" className={`shrink-0 ${className}`}>
      {COIN.flatMap((row, y) => [...row].map((l, x) => l !== "." && <rect key={`${x}.${y}`} x={x} y={y} width={1.02} height={1.02} fill={COIN_COLOURS[l]} />))}
    </svg>
  );
}
const mimos = (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "mimo" : "mimos"}`;

/** What an item looks like, on its card in the Market. */
export function ItemArt({ item, me }: { item: MarketItem; me: Member }) {
  if (item.kind === "banner")
    return (
      <span className="relative block h-full w-full overflow-hidden">
        <BannerArt item={item} still="hover" />
      </span>
    );
  if (item.kind === "frame")
    return (
      <span className="grid h-full w-full place-items-center bg-co/[0.09]">
        <Framed item={item} size={78}>
          <Face m={me} size={78} />
        </Framed>
      </span>
    );
  if (!item.image && item.id in MOVING_CARDS)
    return (
      <span className="relative block h-full w-full overflow-hidden">
        <MovingCard id={item.id} small />
      </span>
    );
  // A small card in its colours.
  return (
    <span className="grid h-full w-full place-items-center bg-co/[0.09]">
      <span className="block h-[104px] w-[92px] overflow-hidden rounded-xl shadow-[0_6px_16px_-6px_rgb(8_16_60/0.5)]" style={cardStyle(item.id, itemUrl(item), item.dark) ?? undefined}>
        <span className="block h-7 bg-ink/20" />
        <span className="-mt-3.5 ml-2 block h-7 w-7 rounded-full bg-ink/70 ring-[3px] ring-paper" />
        <span className="ml-2 mt-1.5 block h-1.5 w-12 rounded-full bg-ink/80" />
        <span className="ml-2 mt-1 block h-1.5 w-8 rounded-full bg-mute/70" />
        <span className="mx-2 mt-2 block h-6 rounded-md bg-soft/80" />
      </span>
    </span>
  );
}

/** A whole set at once: the banner over the card, and the frame where they meet. */
export function SetArt({ set, me }: { set: MarketSet; me: Member }) {
  const look: Look = Object.fromEntries(set.parts.map((p) => [p.kind, p]));
  return (
    <span className="relative block h-full w-full overflow-hidden" style={look.card ? (cardStyle(look.card.id, itemUrl(look.card), look.card.dark) ?? undefined) : undefined}>
      <span className="relative block h-[120px] overflow-hidden">{look.banner && <BannerArt item={look.banner} still="hover" />}</span>
      <span className="absolute inset-x-0 bottom-0 top-[120px]">{look.card && !look.card.image && look.card.id in MOVING_CARDS && <MovingCard id={look.card.id} small />}</span>
      <span className="absolute left-5 top-[76px] rounded-full bg-paper p-1">
        <Framed item={look.frame} size={68}>
          <Face m={me} size={68} />
        </Framed>
      </span>
    </span>
  );
}

/** The Market of The Dock: things for your profile, paid with the mimos you earn by writing. */
export function Market({ me, roles, onMenu, onManage, stale }: { me: Member; roles: CardRole[]; onMenu: () => void; /** For the developer. */ onManage?: () => void; /** The settings are open: when they close, the list is read again. */ stale: boolean }) {
  const [state, setState] = useState<State | null>(null);
  const [bad, setBad] = useState(false);
  const [tab, setTab] = useState<ItemKind | "set" | "all" | "mine">("all");
  const [open, setOpen] = useState<Thing | null>(null);
  const [rules, setRules] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const look = useLooks()[me.key];
  const load = useCallback(async () => {
    const next = await createClient()
      .rpc("dock_market")
      .then(({ data, error }) => (error ? null : readMarket(data)), () => null);
    setBad(!next);
    if (next) setState(next);
  }, []);
  useEffect(() => {
    if (!stale) void load();
  }, [load, stale]);

  const has = (i: Thing) => state?.owned.includes(i.id) ?? false;
  const wears = (i: Thing) => partsOf(i).every((p) => look?.[p.kind]?.id === p.id);
  const shown = [...(state?.sets ?? []), ...(state?.items ?? [])].filter((i) => (tab === "mine" ? has(i) : (i.on_sale || has(i)) && (tab === "all" || i.kind === tab)));
  const groups = [SET, ...KINDS].map((k) => ({ ...k, items: shown.filter((i) => i.kind === k.id) })).filter((g) => g.items.length);
  const full = state ? state.today >= state.cap : false;

  async function buy(i: Thing) {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    const { data, error } = await createClient()
      .rpc("dock_buy", { p_item: i.id, p_price: i.price })
      .then((r) => r, () => ({ data: null, error: { message: "" } }));
    setBusy(false);
    if (error) {
      setProblem(marketError(error.message));
      if (/price|sale/.test(error.message)) void load().then(() => setOpen(null));
      return;
    }
    setState((s) => s && { ...s, mimos: Number(data), owned: [...s.owned, i.id, ...partsOf(i).map((p) => p.id)] });
  }
  async function wear(i: Thing, on: boolean) {
    if (busy) return;
    const parts = partsOf(i);
    const before = Object.fromEntries(parts.map((p) => [p.kind, look?.[p.kind]]));
    setBusy(true);
    setProblem(null);
    setLook(me.key, Object.fromEntries(parts.map((p) => [p.kind, on ? p : undefined])));
    const { error } = await createClient()
      .rpc("dock_wear", { p_kind: i.kind, p_item: on ? i.id : null })
      .then((r) => r, () => ({ error: { message: "" } }));
    setBusy(false);
    if (error) {
      setLook(me.key, before);
      setProblem(marketError(error.message));
    }
  }
  const missing = open && state ? open.price - state.mimos : 0;

  return (
    <section aria-label="Market" className="flex min-h-0 min-w-0 flex-1 flex-col bg-paper">
      <header className="relative z-[1] flex h-14 shrink-0 items-center gap-1 bg-paper/95 px-2 pt-[env(safe-area-inset-top)] shadow-[0_1px_0_rgb(var(--ink)/0.06),0_2px_6px_rgb(var(--ink)/0.03)] md:h-[64px] md:gap-2 md:px-6 md:pt-0">
        <button type="button" onClick={onMenu} aria-label="Channels" className="tap grid h-11 w-11 place-items-center rounded-full hover:bg-soft md:hidden">
          <Icon name="menu" />
        </button>
        <Icon name="store" size={21} className="shrink-0 text-co" />
        <h1 className="min-w-0 truncate text-[16px] font-bold">Market</h1>
        <span className="ml-auto" />
        {onManage && (
          <button type="button" onClick={onManage} aria-label="Market settings" title="Market settings" className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-soft">
            <Icon name="settings" size={20} />
          </button>
        )}
        {state && (
          <p className="mr-1 flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full bg-soft pl-2.5 pr-3.5 text-[15px] font-bold tabular-nums md:mr-0" aria-label={`You have ${mimos(state.mimos)}`}>
            <Coin size={18} />
            {state.mimos.toLocaleString("en-GB")}
          </p>
        )}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-[1080px] px-3 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-3 md:px-6 md:pt-6">
          <div className="relative overflow-hidden rounded-[22px]">
            <div className="relative h-[142px] md:h-[184px]">
              <DockPicture id="market" still />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0b1650] via-[#0b1650]/75 to-transparent" aria-hidden="true" />
            </div>
            <div className="absolute inset-0 flex max-w-[212px] flex-col justify-center pl-5 pr-2 md:max-w-[500px] text-white md:px-7">
              <h2 className="headword !text-white text-[23px] leading-[1.1] md:text-[30px]">Dress up your profile</h2>
              <p className="mt-1.5 text-[14px] leading-snug text-white/90 md:text-[15.5px]">Write in The Dock, earn mimos and get something nice.</p>
              <div className="mt-3.5 hidden gap-2 md:flex">
                <button type="button" onClick={() => setRules(true)} className="press tap inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-xl bg-hl px-4 text-[14.5px] font-bold text-[#15171e]">
                  <Coin size={17} /> How to earn mimos
                </button>
                <Link href="/design" className="press tap inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-xl bg-white/15 px-4 text-[14.5px] font-bold hover:bg-white/25">
                  <Icon name="palette" size={18} /> Make your own
                </Link>
              </div>
            </div>
          </div>
          {/* On a phone they stand under the picture, so it stays free. */}
          <div className="mt-2.5 grid grid-cols-2 gap-2 md:hidden">
            <button type="button" onClick={() => setRules(true)} className="press tap flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-hl px-2 text-[14px] font-bold text-[#15171e]">
              <Coin size={17} /> Earn mimos
            </button>
            <Link href="/design" className="press tap flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-soft px-2 text-[14px] font-bold">
              <Icon name="palette" size={18} /> Make your own
            </Link>
          </div>

          {state && (
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 px-1">
              <p className="text-[15px]">
                <strong className="tabular-nums">
                  {Math.min(state.today, state.cap)} of {state.cap}
                </strong>{" "}
                mimos today
              </p>
              <span role="progressbar" aria-label="Mimos today" aria-valuenow={Math.min(state.today, state.cap)} aria-valuemin={0} aria-valuemax={state.cap} className="h-2 min-w-[120px] flex-1 overflow-hidden rounded-full bg-ink/[0.08] sm:max-w-[260px]">
                <span className="block h-full rounded-full bg-[#f5bd34]" style={{ width: `${state.cap ? Math.min(100, (state.today / state.cap) * 100) : 0}%` }} />
              </span>
              {full && <p className="text-[14px] text-mute">That’s all for today. More tomorrow!</p>}
            </div>
          )}

          <div role="tablist" aria-label="Market" className="-mx-3 mt-5 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] md:mx-0 md:px-0">
            {([{ id: "all", many: "All" }, SET, ...KINDS, { id: "mine", many: "My things" }] as const).map((k) => (
              <button
                key={k.id}
                type="button"
                role="tab"
                aria-selected={tab === k.id}
                onClick={() => setTab(k.id)}
                className={`tap min-h-[40px] shrink-0 rounded-full px-4 text-[14.5px] font-semibold ${tab === k.id ? "bg-ink text-paper" : "bg-soft text-ink hover:bg-line"}`}
              >
                {k.many}
              </button>
            ))}
          </div>

          {!state ? (
            <div role="status" className="flex flex-col items-center gap-3 py-14 text-center text-[15px] text-mute">
              {bad ? (
                <>
                  The Market can’t be opened right now.
                  <button type="button" onClick={() => void load()} className="btn btn-ghost min-h-[44px] px-5">
                    Try again
                  </button>
                </>
              ) : (
                "Loading…"
              )}
            </div>
          ) : groups.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-14 text-center">
              <PixelFriend who="snail" scale={4} />
              <p className="text-[15px] text-mute">{tab === "mine" ? "You don’t have anything yet. What you get stands here." : "Nothing here yet. Come back soon!"}</p>
            </div>
          ) : (
            groups.map((g) => (
              <section key={g.id} aria-label={g.many} className="mt-6">
                <h3 className="font-show text-[19px] font-bold leading-tight">{g.many}</h3>
                <p className="text-[14px] text-mute">{g.note}</p>
                <ul className={`mt-3 grid gap-3 ${g.id === "banner" || g.id === "set" ? "grid-cols-1 min-[480px]:grid-cols-2 xl:grid-cols-3" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"}`}>
                  {g.items.map((i) => (
                    <li key={i.id} className="min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          setProblem(null);
                          setOpen(i);
                        }}
                        className="press tap group block w-full overflow-hidden rounded-[18px] bg-rail text-left ring-1 ring-line hover:ring-2 hover:ring-co"
                      >
                        <span className={`block ${i.kind === "set" ? "h-[248px]" : "h-[136px]"}`}>{i.kind === "set" ? <SetArt set={i} me={me} /> : <ItemArt item={i} me={me} />}</span>
                        <span className="block px-3.5 pb-3 pt-2.5">
                          <span className="block truncate text-[15px] font-semibold leading-tight">{i.name}</span>
                          <span className="mt-1 flex min-h-[20px] items-center gap-1.5 text-[14px] font-semibold">
                            {wears(i) ? (
                              <span className="inline-flex items-center gap-1 text-ok">
                                <Icon name="check" size={15} /> On now
                              </span>
                            ) : has(i) ? (
                              <span className="text-mute">Yours</span>
                            ) : (
                              <>
                                <Coin size={16} />
                                <span className="tabular-nums">{i.price ? i.price.toLocaleString("en-GB") : "Free"}</span>
                              </>
                            )}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
          <p className="mt-9 px-1 text-[13.5px] leading-relaxed text-mute">Mimos are only for The Dock. You can’t buy them with money, and you can’t sell or send them.</p>
        </div>
      </div>

      {rules && (
        <Modal onClose={() => setRules(false)} labelledBy="earn-title" width={440}>
          <ModalHead id="earn-title" title="How to earn mimos" onClose={() => setRules(false)} />
          {state && (
            <p className="flex items-center gap-3 rounded-2xl bg-soft p-4 text-[16px] leading-snug">
              <Coin size={34} />
              <span>
                <strong>{mimos(state.per)}</strong> for each message, up to <strong>{state.cap}</strong> a day.
              </span>
            </p>
          )}
          <h3 className="mt-5 text-[15px] font-bold">These messages count</h3>
          <ul className="mt-1.5 list-disc space-y-1.5 pl-5 text-[15px] leading-snug marker:text-ok">
            <li>Messages in the channels and in threads.</li>
            <li>Messages with real words.</li>
          </ul>
          <h3 className="mt-5 text-[15px] font-bold">These give nothing</h3>
          <ul className="mt-1.5 list-disc space-y-1.5 pl-5 text-[15px] leading-snug marker:text-bad">
            <li>Only emoji, only a link, or fewer than 3 letters.</li>
            <li>The same message two times.</li>
            <li>A new message less than 20 seconds after the last one.</li>
            <li>Private messages.</li>
          </ul>
          <p className="mt-5 text-[14px] leading-snug text-mute">A new day begins at midnight in Türkiye. If you delete a message, you keep your mimos.</p>
        </Modal>
      )}

      {open && state && (
        <Modal onClose={() => setOpen(null)} labelledBy="item-title" width={400}>
          <ModalHead id="item-title" title={open.name} onClose={() => setOpen(null)} note={[SET, ...KINDS].find((k) => k.id === open.kind)!.note} />
          <div className="mx-auto max-w-[320px] overflow-hidden rounded-[22px] bg-paper ring-1 ring-line" aria-label="How your card looks with it">
            <ProfileFace m={me} roles={roles.slice(0, 3)} look={{ ...look, ...Object.fromEntries(partsOf(open).map((p) => [p.kind, p])) }} />
          </div>
          <div className="sticky -bottom-5 -mx-5 -mb-5 mt-3 bg-paper px-5 pb-5 pt-2 sm:-bottom-6 sm:-mx-6 sm:-mb-6 sm:px-6 sm:pb-6">
            <p role="status" className={problem ? "mb-2.5 rounded-xl bg-badbg px-3.5 py-2.5 text-[14.5px] text-bad" : "sr-only"}>
              {problem}
            </p>
            {has(open) ? (
              wears(open) ? (
                <button type="button" disabled={busy} onClick={() => void wear(open, false)} className="btn btn-ghost press min-h-[48px] w-full">
                  {open.kind === "set" ? "Take it all off" : "Take it off"}
                </button>
              ) : (
                <button type="button" disabled={busy} onClick={() => void wear(open, true)} className="btn btn-primary press min-h-[48px] w-full">
                  {open.kind === "set" ? "Put it all on" : "Put it on"}
                </button>
              )
            ) : missing > 0 ? (
              <p className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-soft px-4 text-center text-[15px] font-semibold">
                <Coin size={17} /> You need {missing.toLocaleString("en-GB")} more {missing === 1 ? "mimo" : "mimos"}
              </p>
            ) : (
              <button type="button" disabled={busy} onClick={() => void buy(open)} className="btn btn-primary press min-h-[48px] w-full gap-2">
                {busy ? "One moment…" : open.price ? <>Get it for {open.price.toLocaleString("en-GB")} <Coin size={18} /></> : "Get it for free"}
              </button>
            )}
          </div>
        </Modal>
      )}
    </section>
  );
}
