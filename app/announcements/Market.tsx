"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { setLook, useLooks } from "@/lib/dockLooks";
import { studyDay } from "@/lib/engine/day";
import { KINDS, marketError, partsOf, readMarket, type Market as State, type MarketSet, type Thing } from "@/lib/market";
import { SORTS, THEMES, arrange, forSale, inWindow, shelf, themeOf, type Sort, type Theme } from "@/lib/marketShop";
import { createClient } from "@/lib/supabase/client";
import { Icon } from "../ui/Icon";
import { Modal, ModalHead } from "../ui/Modal";
import { PixelFriend } from "../ui/pond/PixelFriend";
import { DockPicture } from "./DockPicture";
import { Awning, Coin, Sign, ThingArt } from "./MarketArt";
import { DEPARTMENTS, PLACES, type Place, type Stock } from "./MarketNav";
import { ThingWindow, mimos } from "./MarketWindow";
import type { Member } from "./Members";
import type { CardRole } from "./ProfileCard";

/** Every shelf has the same places, so everything stands in line. */
const GRID = "grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-7 lg:grid-cols-4 lg:gap-x-5";
/** So many things stand in a department at first: whole rows with two, three and four places. */
const FIRST = 12;

/** One thing on a shelf. */
function Tile({ thing, has, wears, onOpen, label }: { thing: Thing; has: boolean; wears: boolean; onOpen: (t: Thing) => void; /** What it is, where things of every kind stand together. */ label?: string }) {
  return (
    <button type="button" onClick={() => onOpen(thing)} className="press tap group block w-full rounded-[18px] text-left">
      <span className="relative block aspect-[5/4] overflow-hidden rounded-[18px]">
        <ThingArt thing={thing} small={label !== undefined} />
        <span className="pointer-events-none absolute inset-0 rounded-[18px] ring-1 ring-inset ring-ink/[0.07] group-hover:ring-[3px] group-hover:ring-co" />
        {wears && (
          <span className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-ok text-white ring-2 ring-white">
            <Icon name="check" size={16} />
          </span>
        )}
      </span>
      <span className="mt-2.5 block truncate px-0.5 text-[15.5px] font-semibold leading-tight">{label ?? thing.name}</span>
      <span className="mt-1.5 flex min-h-[20px] items-center gap-1.5 truncate px-0.5 text-[14.5px]">
        {label ? (
          <span className="truncate text-mute">{thing.name.replace(/ (frame|card|banner)$/, "")}</span>
        ) : wears ? (
          <span className="font-semibold text-ok">On now</span>
        ) : has ? (
          <span className="text-mute">Yours</span>
        ) : (
          <>
            <Coin size={16} />
            <span className="font-semibold tabular-nums">{thing.price ? thing.price.toLocaleString("en-GB") : "Free"}</span>
          </>
        )}
      </span>
    </button>
  );
}

/** The Market of The Dock: things for your profile, paid with the mimos you earn by writing. */
export function Market({ me, roles, place, onPlace: go, rules, onRules: setRules, onBack, onStock, onManage, stale }: { me: Member; roles: CardRole[]; /** Where they are in it. On a big screen the menu for it stands in the place of the channels (MarketNav). */ place: Place; onPlace: (p: Place) => void; /** The window about earning mimos is open. */ rules: boolean; onRules: (open: boolean) => void; onBack: () => void; /** How much there is, for the menu. */ onStock: (s: Stock) => void; /** For the developer. */ onManage?: () => void; /** The settings are open: when they close, the list is read again. */ stale: boolean }) {
  const [state, setState] = useState<State | null>(null);
  const [bad, setBad] = useState(false);
  const [theme, setTheme] = useState<Theme | null>(null);
  const [sort, setSort] = useState<Sort>("low");
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<Thing | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const page = useRef<HTMLDivElement>(null);
  const look = useLooks()[me.key];
  const load = useCallback(async () => {
    const next = await createClient()
      .rpc("dock_market")
      .then(({ data, error }) => (error ? null : readMarket(data)), () => null);
    setBad(!next);
    if (next) setState(next);
    return next;
  }, []);
  useEffect(() => {
    if (!stale) void load();
  }, [load, stale]);

  // The menu beside it says how much there is.
  useEffect(() => {
    if (!state) return;
    const many = (kind: Thing["kind"]) => forSale(state.items.filter((i) => i.kind === kind)).length;
    onStock({ set: forSale(state.sets).length, frame: many("frame"), card: many("card"), banner: many("banner"), mine: state.owned.filter((id) => [...state.items, ...state.sets].some((i) => i.id === id)).length, today: Math.min(state.today, state.cap), cap: state.cap });
  }, [state, onStock]);

  // Another place begins at its top, with everything in it.
  useLayoutEffect(() => {
    setTheme(null);
    setAll(false);
    page.current?.scrollTo({ top: 0 });
  }, [place]);

  const day = Math.floor(Date.parse(studyDay(new Date())) / 86_400_000);
  const owned = state?.owned ?? [];
  const has = (i: Thing) => owned.includes(i.id);
  const wears = (i: Thing) => partsOf(i).every((p) => look?.[p.kind]?.id === p.id);
  const stock = (kind: Thing["kind"]): Thing[] => (state ? (kind === "set" ? state.sets : state.items.filter((i) => i.kind === kind)) : []);

  function openThing(i: Thing) {
    setProblem(null);
    setFresh(null);
    setOpen(i);
  }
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
      // The window stays open with the new price, so they see what happened.
      if (/price|sale/.test(error.message)) {
        const next = await load();
        setOpen((o) => (next && o?.id === i.id ? ([...next.sets, ...next.items].find((x) => x.id === i.id) ?? null) : o));
      }
      return;
    }
    setFresh(i.id);
    setState((s) => s && { ...s, mimos: Number(data), owned: [...s.owned, i.id, ...partsOf(i).map((p) => p.id)] });
  }
  async function wear(i: Thing, on: boolean) {
    if (busy) return;
    const parts = partsOf(i);
    const before = Object.fromEntries(parts.map((p) => [p.kind, look?.[p.kind]]));
    setBusy(true);
    setProblem(null);
    setFresh(null);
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
  /** `one`: a single row where there is room for it, never a row with one thing alone. */
  const row = (things: Thing[], one = false) => (
    <ul className={`${GRID} ${one ? "[&>:nth-child(4)]:sm:max-lg:hidden" : ""}`}>
      {things.map((t) => (
        <li key={t.id} className="min-w-0">
          <Tile thing={t} has={has(t)} wears={wears(t)} onOpen={openThing} />
        </li>
      ))}
    </ul>
  );

  const today = state ? Math.min(state.today, state.cap) : 0;
  const bar = state && (
    <span role="progressbar" aria-label="Mimos today" aria-valuenow={today} aria-valuemin={0} aria-valuemax={state.cap} className="block h-2 w-full overflow-hidden rounded-full bg-ink/[0.09]">
      <span className="block h-full rounded-full bg-[#f5bd34]" style={{ width: `${state.cap ? (today / state.cap) * 100 : 0}%` }} />
    </span>
  );

  let body: ReactNode;
  if (!state)
    body = bad ? (
      <div role="status" className="flex flex-col items-center gap-3 py-20 text-center text-[15.5px] text-mute">
        The Market can’t be opened right now.
        <button type="button" onClick={() => void load()} className="btn btn-ghost">
          Try again
        </button>
      </div>
    ) : (
      <div role="status">
        <span className="sr-only">Loading…</span>
        <span className="block h-[300px] animate-pulse rounded-[24px] bg-soft" />
        <span className={`${GRID} mt-10`}>
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="block aspect-[5/4] animate-pulse rounded-[18px] bg-soft" />
          ))}
        </span>
      </div>
    );
  else if (place === "front") {
    const star = inWindow(forSale(state.sets), owned, day);
    body = (
      <>
        {star && <ShopWindow set={star} has={has(star)} onOpen={() => openThing(star)} />}
        {DEPARTMENTS.map((d) => {
          const things = forSale(stock(d.id));
          if (!things.length) return null;
          return (
            <section key={d.id} aria-label={d.many} className="mt-11 md:mt-14">
              <div className="mb-4 flex items-end gap-3">
                <Sign name={d.id} />
                <h2 className="headword min-w-0 flex-1 truncate text-[22px] leading-none md:text-[24px]">{d.many}</h2>
                <button type="button" onClick={() => go(d.id)} aria-label={`See all ${things.length} ${d.many.toLowerCase()}`} className="tap -my-3 -mr-2 inline-flex min-h-[44px] items-center gap-1 rounded-xl px-2 text-[15px] font-semibold text-co hover:underline">
                  See all {things.length} <Icon name="chevron" size={15} />
                </button>
              </div>
              {row(shelf(things.filter((t) => t.id !== star?.id), owned, day), true)}
            </section>
          );
        })}
        <section aria-label="Mimos" className="mt-12 overflow-hidden rounded-[24px] bg-rail md:mt-16 md:grid md:grid-cols-2">
          <div className="relative h-[142px] md:h-auto md:min-h-[176px] md:bg-[#0b1650]">
            <DockPicture id="market" still />
          </div>
          <div className="px-5 md:px-7">
            <button type="button" onClick={() => setRules(true)} className="tap group flex w-full items-center gap-4 rounded-xl py-5 text-left">
              <span className="min-w-0 flex-1">
                <b className="block font-show text-[19px] leading-tight group-hover:underline">How to earn mimos</b>
                <span className="mt-1 block text-[15px] text-mute">
                  Today: {today} of {state.cap}
                </span>
                <span className="mt-2.5 block max-w-[240px]">{bar}</span>
              </span>
              <Icon name="chevron" size={18} className="shrink-0 text-mute" />
            </button>
            <hr className="border-line" />
            <Link href="/design" className="tap group flex items-center gap-4 rounded-xl py-5">
              <span className="min-w-0 flex-1">
                <b className="block font-show text-[19px] leading-tight group-hover:underline">Make your own</b>
                <span className="mt-1 block text-[15px] text-mute">Draw it, or make it with AI.</span>
              </span>
              <Icon name="chevron" size={18} className="shrink-0 text-mute" />
            </Link>
          </div>
        </section>
        <p className="mt-6 text-[14px] leading-relaxed text-mute">Mimos are only for The Dock. You can’t buy them with money, and you can’t sell or send them.</p>
      </>
    );
  } else if (place === "mine") {
    const mine = DEPARTMENTS.map((d) => ({ ...d, things: arrange(stock(d.id).filter(has), "name", []).sort((a, b) => Number(wears(b)) - Number(wears(a))) })).filter((d) => d.things.length);
    body = (
      <>
        <div className="flex items-center gap-4">
          <Sign name="mine" size={42} tile />
          <h2 className="headword text-[28px] leading-tight md:text-[34px]">My things</h2>
        </div>
        <section aria-label="On now" className="mt-6">
          <h3 className="font-show text-[19px] font-bold">You wear now</h3>
          <ul className="mt-3 grid max-w-[520px] grid-cols-3 gap-3 sm:gap-4">
            {KINDS.map((k) => {
              const on = look?.[k.id];
              return (
                <li key={k.id} className="min-w-0">
                  {on ? (
                    <Tile thing={on} has wears onOpen={openThing} label={k.one} />
                  ) : (
                    <button type="button" onClick={() => go(k.id)} className="press tap group block w-full rounded-[18px] text-left">
                      <span className="grid aspect-[5/4] place-items-center rounded-[18px] border-2 border-dashed border-line text-mute group-hover:border-co group-hover:text-co">
                        <Icon name="plus" size={24} />
                      </span>
                      <span className="mt-2.5 block truncate px-0.5 text-[15.5px] font-semibold leading-tight">{k.one}</span>
                      <span className="mt-1.5 block truncate px-0.5 text-[14.5px] text-mute">Nothing yet</span>
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
        {mine.length ? (
          mine.map((d) => (
            <section key={d.id} aria-label={d.many} className="mt-11">
              <h3 className="mb-3 font-show text-[19px] font-bold">
                {d.many} <span className="font-sans text-[15px] font-medium text-mute">{d.things.length}</span>
              </h3>
              {row(d.things)}
            </section>
          ))
        ) : (
          <div className="mt-12 flex flex-col items-center gap-4 text-center">
            <PixelFriend who="snail" scale={4} />
            <p className="max-w-[320px] text-[16px] text-mute">You don’t have anything yet. What you get in the shop comes here.</p>
            <button type="button" onClick={() => go("front")} className="btn btn-primary press">
              Go to the shop
            </button>
          </div>
        )}
      </>
    );
  } else {
    const d = DEPARTMENTS.find((x) => x.id === place)!;
    const stand = forSale(stock(place));
    const found = arrange(stand, sort, owned, theme);
    const themes = stand.length > FIRST ? THEMES.filter((t) => stand.some((i) => themeOf(i.id) === t.id)) : [];
    const chip = (on: boolean) => `tap min-h-[40px] shrink-0 rounded-full px-3.5 text-[15px] font-semibold ${on ? "bg-ink text-paper" : "bg-soft hover:bg-line"}`;
    body = (
      <>
        <div className="flex items-start gap-4">
          <Sign name={d.id} size={42} tile />
          <div className="min-w-0">
            <h2 className="headword text-[28px] leading-tight md:text-[34px]">{d.many}</h2>
            <p className="mt-0.5 max-w-[520px] text-[15.5px] leading-snug text-mute">{d.note}</p>
          </div>
        </div>
        <div className="mb-5 mt-6 flex flex-col gap-3 xl:flex-row xl:items-center">
          {themes.length > 1 && (
            <div key={place} role="group" aria-label="Themes" className="-mx-4 flex min-w-0 gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
              <button type="button" aria-pressed={!theme} onClick={() => setTheme(null)} className={chip(!theme)}>
                All
              </button>
              {themes.map((t) => (
                <button key={t.id} type="button" aria-pressed={theme === t.id} onClick={() => setTheme(t.id)} className={chip(theme === t.id)}>
                  {t.name}
                </button>
              ))}
            </div>
          )}
          <div className={`flex shrink-0 items-center gap-3 ${themes.length > 1 ? "xl:ml-auto" : "w-full"}`}>
            <p role="status" className="flex-1 whitespace-nowrap text-[15px] text-mute">
              {found.length} {(found.length === 1 ? d.one : d.many).toLowerCase()}
            </p>
            <label className="relative inline-flex min-h-[44px] items-center rounded-xl bg-soft pl-3.5 text-[15px] font-semibold focus-within:ring-2 focus-within:ring-co hover:bg-line">
              <span className="sr-only">Order</span>
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-11 cursor-pointer appearance-none bg-transparent pr-9 text-[16px] font-semibold outline-none">
                {SORTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <Icon name="chevron" size={15} className="pointer-events-none absolute right-3.5 rotate-90" />
            </label>
          </div>
        </div>
        {row(all ? found : found.slice(0, FIRST))}
        {!all && found.length > FIRST && (
          <button type="button" onClick={() => setAll(true)} className="btn btn-ghost press mx-auto mt-8 flex">
            Show all {found.length}
          </button>
        )}
        {found.length === 0 && <p className="py-14 text-center text-[16px] text-mute">Nothing here yet. Come back soon!</p>}
      </>
    );
  }

  return (
    <section aria-label="Market" className="flex min-h-0 min-w-0 flex-1 flex-col bg-paper">
      <header className="relative z-[1] shrink-0 bg-paper px-2 pt-[env(safe-area-inset-top)] shadow-[0_1px_0_rgb(var(--ink)/0.08)] md:px-6 md:pt-0">
        <div className="mx-auto flex max-w-[1032px] flex-wrap items-center gap-x-1">
          <button type="button" onClick={onBack} aria-label="Back to channels" className="tap grid h-14 w-11 place-items-center rounded-full md:hidden">
            <Icon name="back" />
          </button>
          <h1 className="mr-auto flex h-14 items-center gap-2 text-[17px] font-bold md:h-[64px]">
            <Icon name="store" size={22} className="shrink-0 text-co" /> Market
          </h1>
          <nav aria-label="Departments" className="order-last grid w-full grid-cols-5 md:hidden">
            {PLACES.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-current={place === p.id ? "page" : undefined}
                onClick={() => go(p.id)}
                className={`tap relative min-h-[46px] rounded-lg px-1 text-[15px] font-semibold ${place === p.id ? "text-ink after:absolute after:inset-x-2 after:bottom-0 after:h-[3px] after:rounded-full after:bg-co" : "text-mute"}`}
              >
                {p.name}
              </button>
            ))}
          </nav>
          {onManage && (
            <button type="button" onClick={onManage} aria-label="Market settings" title="Market settings" className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-soft">
              <Icon name="settings" size={20} />
            </button>
          )}
          <button type="button" onClick={() => go("mine")} aria-label="My things" aria-current={place === "mine" ? "page" : undefined} className={`tap grid h-10 w-10 shrink-0 place-items-center rounded-full md:hidden ${place === "mine" ? "bg-soft ring-2 ring-co" : ""}`}>
            <Sign name="mine" />
          </button>
          {state && (
            <button type="button" onClick={() => setRules(true)} aria-label={`You have ${mimos(state.mimos)}. How to earn mimos`} className="tap ml-1 mr-1 flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full bg-soft pl-2.5 pr-3.5 text-[15.5px] font-bold tabular-nums hover:bg-line md:mr-0">
              <Coin size={19} />
              {state.mimos.toLocaleString("en-GB")}
            </button>
          )}
        </div>
      </header>

      <div ref={page} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-[1080px] px-4 pb-[calc(2.5rem+env(safe-area-inset-bottom))] pt-4 md:px-6 md:pt-7">{body}</div>
      </div>

      {rules && (
        <Modal onClose={() => setRules(false)} labelledBy="earn-title" width={440}>
          <ModalHead id="earn-title" title="How to earn mimos" onClose={() => setRules(false)} />
          {state && (
            <div className="rounded-2xl bg-soft p-4">
              <p className="flex items-center gap-3 text-[16px] leading-snug">
                <Coin size={34} />
                <span>
                  <strong>{mimos(state.per)}</strong> for each message, up to <strong>{state.cap}</strong> a day.
                </span>
              </p>
              <p className="mb-2 mt-4 text-[15px]">
                {today >= state.cap ? (
                  "That’s all for today. More tomorrow!"
                ) : (
                  <>
                    Today:{" "}
                    <strong className="tabular-nums">
                      {today} of {state.cap}
                    </strong>
                  </>
                )}
              </p>
              {bar}
            </div>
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

      {open && state && <ThingWindow thing={open} state={state} me={me} roles={roles} look={look} has={has(open)} wears={wears(open)} fresh={fresh === open.id} busy={busy} problem={problem} onBuy={() => void buy(open)} onWear={(on) => void wear(open, on)} onEarn={() => setRules(true)} onClose={() => setOpen(null)} />}
    </section>
  );
}

/** The window of the shop: one set, another every day. */
function ShopWindow({ set, has, onOpen }: { set: MarketSet; has: boolean; onOpen: () => void }) {
  return (
    <section aria-label="In the window today" className="relative overflow-hidden rounded-[24px] bg-[#0f1f6b] text-white">
      <Awning px={2} className="md:hidden" />
      <Awning px={3} className="max-md:hidden" />
      <div className="flex flex-col gap-5 px-5 pb-6 pt-5 sm:flex-row-reverse sm:items-center sm:gap-6 md:px-6 md:pb-7 lg:gap-8 lg:px-9 lg:pb-8 lg:pt-6">
        <button type="button" onClick={onOpen} tabIndex={-1} aria-hidden="true" className="press block aspect-[4/3] w-full shrink-0 overflow-hidden rounded-[18px] border-[5px] border-white sm:w-[54%] md:max-lg:aspect-auto md:max-lg:min-h-[230px] md:max-lg:self-stretch lg:max-w-[372px]">
          <ThingArt thing={set} big />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[15.5px] text-white/85">In the window today</p>
          <h2 className="headword mt-1 !text-white text-[32px] leading-[1.05] md:text-[30px] lg:text-[42px]">{set.name}</h2>
          <p className="mt-2.5 max-w-[320px] text-[16px] leading-relaxed text-white/85">A frame, a card and a banner that make one big picture.</p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
            <button type="button" onClick={onOpen} className="btn btn-hl press">
              {has ? "Look at it" : "Try it on"}
            </button>
            <span className="flex items-center gap-2 font-show text-[21px] font-bold tabular-nums">
              {has ? (
                "Yours"
              ) : (
                <>
                  <Coin size={21} /> {set.price.toLocaleString("en-GB")}
                </>
              )}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
