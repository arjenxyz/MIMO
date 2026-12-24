"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DOCK_RULES } from "@/lib/dockRules";
import { firstFilm } from "@/lib/dockFilm";
import { acceptDockRules, checkDockGate, type Gate } from "@/lib/dockGate";
import type { Lang } from "@/lib/legal/types";
import { Icon } from "../ui/Icon";
import { useLoginModal } from "../ui/LoginModalProvider";
import { PixelFriend } from "../ui/pond/PixelFriend";
import { BotAvatar } from "./BotAvatar";
import { DockHill } from "./DockHill";
import { DockPicture } from "./DockPicture";
import { FilmRow } from "./Film";
import { useDockPicture } from "@/lib/dockThemePref";

export const RULES_CHANNEL = { id: "rules", name: "rules", kind: "news", topic: "JUSTO’s rules. They are the same for everyone.", icon: "lock" } as const;

/** JUSTO’s rules, one after the other. Without `onIn` they are only to read. */
export function DockRulesText({ name, onIn }: { name: string; onIn?: boolean }) {
  const [lang, setLang] = useState<Lang>("en");
  const [tick, setTick] = useState(false);
  const [no, setNo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (navigator.language.toLowerCase().startsWith("tr")) setLang("tr");
  }, []);
  const x = DOCK_RULES[lang];
  async function accept() {
    // Someone comes in for the first time: the film about The Dock opens by itself.
    const film = firstFilm();
    setBusy(true);
    setNo(false);
    const bad = await acceptDockRules().catch(() => "That didn’t work. Check your connection and try again.");
    setErr(bad);
    setBusy(false);
    if (!bad) film();
  }
  return (
    <div lang={lang} className="mx-auto max-w-[760px] pb-6 pt-5 md:pt-8">
      <div className="flex items-end gap-4">
        <PixelFriend who="badger" scale={5} act="hop" />
        <div className="relative min-w-0 flex-1 rounded-[22px] rounded-bl-md bg-mist px-4 py-3.5 md:px-5">
          <h2 className="headword text-[21px] leading-tight md:text-[26px]">{x.hello(name)}</h2>
          <p className="mt-1.5 text-[15px] leading-relaxed">{x.lead}</p>
        </div>
      </div>
      <div role="group" aria-label="Language" className="mt-5 inline-grid grid-cols-2 gap-1 rounded-2xl bg-soft p-1">
        {(["en", "tr"] as const).map((l) => (
          <button key={l} type="button" lang={l} aria-pressed={lang === l} onClick={() => setLang(l)} className={`tap min-h-[40px] rounded-xl px-4 text-[14.5px] font-semibold ${lang === l ? "bg-paper text-ink shadow-[0_1px_3px_rgb(var(--ink)/0.12)]" : "text-mute"}`}>
            {l === "tr" ? "Türkçe" : "English"}
          </button>
        ))}
      </div>
      <ol className="mt-3">
        {x.rules.map((r, i) => (
          <li key={i} className="flex gap-3.5 border-b border-line py-5 last:border-0 md:gap-5">
            <span className="headword w-7 shrink-0 text-right text-[22px] leading-[1.25] tabular-nums text-co md:text-[24px]" aria-hidden="true">
              {i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-[18px] font-bold leading-snug md:text-[19px]">{r.t}</h3>
              <p className="mt-0.5 text-[15px] leading-relaxed text-mute">{r.why}</p>
              {[
                { list: r.do, icon: "check" as const, tone: "text-ok", label: x.doTitle },
                { list: r.dont, icon: "close" as const, tone: "text-bad", label: x.dontTitle },
              ].map(
                (g) =>
                  g.list && (
                    <ul key={g.icon} aria-label={g.label} className="mt-2.5 grid gap-1.5">
                      {g.list.map((t) => (
                        <li key={t} className="flex gap-2.5 text-[15.5px] leading-snug">
                          <Icon name={g.icon} size={17} className={`mt-[2px] shrink-0 ${g.tone}`} />
                          <span>{t}</span>
                        </li>
                      ))}
                    </ul>
                  ),
              )}
            </div>
          </li>
        ))}
      </ol>
      {onIn && (
        <section aria-label={x.end} className="mt-3 rounded-[22px] bg-mist p-4 md:p-6">
          <p className="flex items-center gap-3 text-[17px] font-bold">
            <BotAvatar name="JUSTO" />
            {x.end}
          </p>
          <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl bg-paper p-4 text-[15.5px] font-medium leading-snug">
            <input type="checkbox" checked={tick} onChange={(e) => setTick(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[rgb(var(--co))]" />
            {x.tick}
          </label>
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button type="button" disabled={!tick || busy} onClick={() => void accept()} className="btn btn-primary press min-h-[52px] px-6 disabled:opacity-50 max-sm:w-full">
              {busy ? x.saving : x.accept}
            </button>
            <button type="button" onClick={() => setNo(true)} className="tap min-h-[48px] rounded-xl px-4 text-[15px] font-semibold text-mute hover:text-ink max-sm:w-full">
              {x.no}
            </button>
          </div>
          <div role="status">
            {err && <p className="mt-3 rounded-xl bg-badbg px-3.5 py-2.5 text-[14.5px] text-bad">{err}</p>}
            {no && (
              <p className="mt-3 rounded-xl bg-paper px-3.5 py-3 text-[15px] leading-relaxed">
                {x.noNote}{" "}
                <Link href="/" className="font-semibold text-co underline underline-offset-2">
                  {x.back}
                </Link>
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

const Bar = ({ w, h = 14 }: { w: number | string; h?: number }) => <span className="block rounded-full bg-ink/[0.08]" style={{ width: w, height: h }} />;

/** The Dock while it is not known yet who is here: its own shape, without words. The rules only show when they are needed. */
export function DockWaiting() {
  const picture = useDockPicture();
  return (
    <div aria-busy="true" className="-mx-4 -mb-[calc(2.5rem+env(safe-area-inset-bottom))] -mt-5 flex h-[100dvh] md:m-0">
      <p role="status" className="sr-only">
        The Dock is opening…
      </p>
      <aside className="hidden w-[264px] shrink-0 flex-col bg-rail md:flex" aria-hidden="true">
        <div className="relative h-[142px] shrink-0 overflow-hidden text-white">
          <DockPicture id={picture} />
          <p className="relative pl-[58px] pt-[17px] font-show text-[22px] font-extrabold leading-none tracking-[-0.03em]">The Dock</p>
        </div>
        <div className="grid gap-[30px] px-7 pt-8 motion-safe:animate-pulse">
          {[74, 46, 58, 118, 70, 126, 96].map((w, i) => (
            <Bar key={i} w={w} />
          ))}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col bg-paper" aria-hidden="true">
        <div className="flex h-14 shrink-0 items-center px-6 shadow-[0_1px_0_rgb(var(--ink)/0.06)] md:h-[64px]">
          <Bar w={130} h={16} />
        </div>
        <div className="flex flex-1 flex-col justify-end gap-7 overflow-hidden px-6 pb-28 motion-safe:animate-pulse">
          {["62%", "38%", "74%", "50%"].map((w) => (
            <div key={w} className="flex gap-3">
              <span className="h-10 w-10 shrink-0 rounded-full bg-ink/[0.08]" />
              <span className="grid flex-1 content-center gap-2.5">
                <Bar w={96} />
                <Bar w={w} />
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="hidden w-[280px] shrink-0 bg-rail lg:block" aria-hidden="true" />
    </div>
  );
}

/** What stands in the place of The Dock until somebody is signed in and has accepted the rules. */
export function DockGate({ name, gate }: { name: string | null; gate: Exclude<Gate, "loading" | "in"> | "guest" }) {
  const { openLogin } = useLoginModal();
  const signIn = () => openLogin(window.location.pathname + window.location.search);
  return (
    <div lang="en" className="-mx-4 -mb-[calc(2.5rem+env(safe-area-inset-bottom))] -mt-5 flex h-[100dvh] flex-col md:m-0 md:flex-row">
      <aside className="hidden w-[264px] shrink-0 flex-col bg-rail md:flex">
        <div className="relative h-[142px] shrink-0 overflow-hidden text-white">
          <DockHill />
          <div className="relative flex items-center gap-1 px-2 pt-2">
            <Link href="/" aria-label="Back to MIMO" title="Back to MIMO" className="tap grid h-10 w-10 place-items-center rounded-full hover:bg-white/20">
              <Icon name="back" size={20} />
            </Link>
            <p className="font-show text-[22px] font-extrabold leading-none tracking-[-0.03em]">The Dock</p>
          </div>
        </div>
        <div className="flex-1 px-4 pt-4">
          <FilmRow />
          <p aria-current="page" className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-ink/[0.07] px-3 text-[15px] font-semibold">
            <Icon name="lock" size={17} /> rules
          </p>
          <p className="px-3 pt-3 text-[13.5px] leading-snug text-mute">The other channels open when you accept the rules.</p>
        </div>
      </aside>
      <section aria-label="The way into The Dock" className="flex min-h-0 min-w-0 flex-1 flex-col bg-paper">
        <header className="relative z-[1] flex h-14 shrink-0 items-center gap-2 bg-paper px-3 pt-[env(safe-area-inset-top)] shadow-[0_1px_0_rgb(var(--ink)/0.06)] md:h-[64px] md:px-6 md:pt-0">
          <Link href="/" aria-label="Back to MIMO" className="tap grid h-11 w-11 place-items-center rounded-full hover:bg-soft md:hidden">
            <Icon name="back" />
          </Link>
          <Icon name="lock" size={18} className="text-co" />
          <h1 className="text-[16px] font-bold">{gate === "guest" ? "The Dock" : "rules"}</h1>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 md:px-6">
          {gate === "out" ? (
            <DockRulesText name={name ?? "there"} onIn />
          ) : gate === "guest" ? (
            <div className="grid min-h-full place-items-center py-8">
              <div className="flex max-w-[380px] flex-col items-center gap-3 text-center">
                <PixelFriend who="badger" scale={7} act="hop" />
                <h2 className="headword mt-1 text-[28px] leading-tight">Sign in to come in</h2>
                <p className="text-[16px] leading-relaxed text-mute">The Dock is for members. After you sign in, Justo shows you the rules.</p>
                <button type="button" onClick={signIn} className="btn btn-primary press mt-2 min-h-[52px] px-8">
                  Sign in
                </button>
              </div>
            </div>
          ) : (
            <div role="alert" className="grid min-h-full place-items-center text-center">
              <div>
                <p className="text-[16px]">The Dock can’t be reached right now.</p>
                <button type="button" onClick={() => void checkDockGate()} className="btn btn-ghost mt-3 min-h-[46px] px-5">
                  Try again
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
