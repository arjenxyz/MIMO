"use client";

import { useEffect, useMemo, useState } from "react";
import type { Pack, PackMeta } from "@/lib/content/types";
import { useLearner } from "@/lib/store/LearnerProvider";
import { NameModal } from "./setup/NameModal";
import { WelcomeAside, WelcomeTop } from "./setup/WelcomeAside";
import { useLoginModal } from "./LoginModalProvider";
import * as remote from "@/lib/store/remote";
import { LEVELS, oxford, type LevelId } from "../drill/source";
import { Signature } from "./Signature";
import { PackAdd, type AddStage } from "./scan/PackAdd";
import { PacksArt, WelcomeArt } from "./art/Art";
import { Marker, Squiggle } from "./Scribble";
import { IntroFilm, introSeen } from "./IntroFilm";
import { LEVEL_NOTE, LEVEL_TINT, SetupSteps, StepHead } from "./setup/SetupBits";

type Step = "welcome" | "level" | "packs" | "add";
const DAILY = [10, 15, 25];

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="tap -ml-2 inline-flex min-h-[44px] items-center gap-1 px-2 text-[15px] text-mute hover:text-ink">
      <span aria-hidden="true">←</span> Back
    </button>
  );
}

export function Onboarding() {
  const { updateSettings, user, settings, authKnown, saveName } = useLearner();
  const { openLogin } = useLoginModal();
  const [asking, setAsking] = useState(false);
  const [step, setStep] = useState<Step>("welcome");
  const [stage, setStage] = useState<AddStage>("preview");
  const [catalog, setCatalog] = useState<PackMeta[] | null>(null);
  const [catalogErr, setCatalogErr] = useState(false);
  const [retry, setRetry] = useState(0);
  const [level, setLevel] = useState<LevelId | null>(null);
  const [pack, setPack] = useState<Pack | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [daily, setDaily] = useState(15);
  // The short film plays once per device, before the welcome screen.
  const [film, setFilm] = useState(false);
  useEffect(() => setFilm(!introSeen()), []);

  useEffect(() => {
    let live = true;
    setCatalogErr(false);
    remote
      .officialPacks()
      .then((list) => live && setCatalog(list.filter((m) => !m.locked)))
      .catch(() => live && setCatalogErr(true));
    return () => {
      live = false;
    };
  }, [retry]);

  // Setup stands alone, without the phone top bar, until the home page opens.
  useEffect(() => {
    document.documentElement.dataset.bare = "1";
    return () => {
      delete document.documentElement.dataset.bare;
    };
  }, []);

  const byLevel = useMemo(() => {
    const map = new Map<LevelId, { meta: PackMeta; part: number }[]>(LEVELS.map((l) => [l.id, []]));
    for (const meta of catalog ?? []) {
      const ox = oxford(meta.id);
      if (ox) map.get(ox.level)!.push({ meta, part: ox.part });
    }
    for (const list of map.values()) list.sort((a, b) => a.part - b.part);
    return map;
  }, [catalog]);
  const hasOxford = [...byLevel.values()].some((l) => l.length);

  function go(s: Step) {
    setErr(null);
    setStep(s);
    window.scrollTo({ top: 0 });
  }

  async function open(meta: PackMeta) {
    setErr(null);
    setOpening(meta.id);
    try {
      setPack(await remote.downloadPack(meta));
      setStage("preview");
      go("add");
    } catch {
      setErr("The pack couldn't be opened. Check your connection and try again.");
    } finally {
      setOpening(null);
    }
  }

  // The name comes first, once. A signed-in account's name is already filled in by now.
  const needsName = !settings.name;
  function begin() {
    if (needsName) setAsking(true);
    else start();
  }

  // Before the Oxford packs exist the server offers one sample pack; skip the level steps then.
  function start() {
    if (catalog && !hasOxford && catalog[0]) return void open(catalog[0]);
    go("level");
  }

  const ready = catalog !== null;

  return (
    <div className="mx-auto max-w-[560px]">
      {film && <IntroFilm onDone={() => setFilm(false)} />}
      {step === "welcome" && (
        <section className="relative z-10 flex min-h-[calc(100dvh-8.5rem)] flex-col items-center justify-center pb-6 pt-14 text-center sm:pt-16 md:min-h-[calc(100dvh-8rem)]">
          <WelcomeTop showSignIn={authKnown && !user} onSignIn={() => openLogin("/")} />
          <WelcomeAside />
          <div className="stagger relative z-10 flex w-full flex-col items-center">
            <WelcomeArt className="w-[260px] md:w-[300px] 2xl:w-[360px]" />

            <div className="mt-4">
              <h1 className="headword text-[34px] leading-[1.1] md:text-[40px] 2xl:text-[50px]">
                Learn the Oxford 3000
                <br />
                <Squiggle delay={700}>step by step</Squiggle>
              </h1>
              <p className="mx-auto mt-3 max-w-[340px] text-[16px] text-mute 2xl:max-w-[400px] 2xl:text-[18px]">
                Skip the words you know. Learn the new words a little every day, and remember them.
              </p>
            </div>

            <div className="mt-9 flex w-full max-w-[360px] flex-col items-center gap-3">
              {catalogErr ? (
                <div className="w-full rounded-2xl bg-badbg px-4 py-3 text-bad" role="alert">
                  <p>We can&apos;t load the packs. Check your internet.</p>
                  <button type="button" className="tap mt-1 min-h-[44px] font-semibold underline" onClick={() => setRetry((n) => n + 1)}>
                    Try again
                  </button>
                </div>
              ) : (
                <button type="button" className="btn btn-primary cta-sheen press w-full gap-2" disabled={!ready || !!opening} onClick={begin}>
                  {ready ? "Start" : "Loading…"}
                  {ready && <span className="cta-arrow" aria-hidden="true">→</span>}
                </button>
              )}
              {err && <p className="text-bad" role="alert">{err}</p>}
            </div>
          </div>

          <div className="mt-8">
            <Signature />
          </div>
          {asking && (
            <NameModal
              onClose={() => setAsking(false)}
              onSave={async (name) => {
                await saveName(name);
                setAsking(false);
                start();
              }}
            />
          )}
        </section>
      )}

      {step !== "welcome" && <SetupSteps at={step === "level" ? 0 : step === "packs" || stage === "preview" ? 1 : stage === "scan" ? 2 : 3} />}

      {step === "level" && (
        <section>
          <BackButton onClick={() => go("welcome")} />
          <StepHead
            kicker="first, a level"
            title={
              <>
                Where do you want to <Squiggle delay={500}>start</Squiggle>?
              </>
            }
            art={<PacksArt className="w-full" />}
          >
            You can add packs from other levels any time.
          </StepHead>

          <div className="stagger mt-6 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Level">
            {LEVELS.map((l, i) => {
              const list = byLevel.get(l.id)!;
              const words = list.reduce((n, x) => n + (x.meta.words || x.meta.count || 0), 0);
              const on = level === l.id;
              return (
                <button
                  key={l.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={!list.length}
                  onClick={() => setLevel(l.id)}
                  className={`tap press relative flex min-h-[148px] flex-col items-start rounded-[22px] border-2 bg-paper p-4 text-left transition-[transform,border-color,box-shadow] duration-300 disabled:opacity-40 ${
                    on
                      ? `border-ink shadow-[4px_5px_0_0_rgb(var(--ink)/0.9)] ${i % 2 ? "rotate-1" : "-rotate-1"}`
                      : "border-line hover:-translate-y-0.5 hover:border-ink/40"
                  }`}
                >
                  <span
                    className={`absolute right-3.5 top-3.5 h-9 w-7 rounded-md border-2 border-ink ${LEVEL_TINT[l.id]} ${i % 2 ? "rotate-6" : "-rotate-6"}`}
                    aria-hidden="true"
                  >
                    <span className="absolute left-1 right-1.5 top-2 h-[2px] rounded bg-ink/40" />
                    <span className="absolute left-1 right-3 top-3.5 h-[2px] rounded bg-ink/40" />
                  </span>
                  {on && (
                    <span className="mm-pop absolute -left-2 -top-2 grid h-7 w-7 place-items-center rounded-full bg-co text-[14px] font-bold text-white" aria-hidden="true">
                      ✓
                    </span>
                  )}
                  <span className="headword text-[34px] leading-none">{l.name}</span>
                  <span className="mt-1 text-[14px] font-semibold">{l.label}</span>
                  <span className="mt-0.5 font-hand text-[19px] leading-tight text-mute">{LEVEL_NOTE[l.id]}</span>
                  <span className="mt-auto pt-2 text-[13px] tabular-nums text-mute">
                    {list.length ? `${list.length} ${list.length === 1 ? "pack" : "packs"}${words ? ` · ${words} words` : ""}` : "coming soon"}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="mt-5 flex items-start gap-2 font-hand text-[19px] leading-snug text-mute">
            <span className="mt-0.5 text-co" aria-hidden="true">✎</span>
            <span>Not sure? A1 is a safe start. You&apos;ll skip the words you already know.</span>
          </p>

          <button type="button" className="btn btn-primary press mt-5 w-full gap-2" disabled={!level} onClick={() => go("packs")}>
            {level ? (
              <>
                See the {LEVELS.find((l) => l.id === level)!.name} packs <span aria-hidden="true">→</span>
              </>
            ) : (
              "Pick a level"
            )}
          </button>
        </section>
      )}

      {step === "packs" && level && (
        <section>
          <BackButton onClick={() => go("level")} />
          <StepHead
            kicker="now, a pack"
            title={
              <>
                <Marker delay={400}>{LEVELS.find((l) => l.id === level)!.name}</Marker> packs
              </>
            }
          >
            Tap a pack to look at its words. Most people start with Part 1.
          </StepHead>
          {err && (
            <p className="mt-3 text-bad" role="alert">
              {err}
            </p>
          )}
          <ul className="stagger mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {byLevel.get(level)!.map(({ meta, part }, i) => (
              <li key={meta.id} className="relative">
                {i === 0 && (
                  <span className="pointer-events-none absolute -top-3 right-4 z-10 flex rotate-2 items-center gap-1 rounded-full border-2 border-ink bg-hl px-2.5 py-0.5 font-hand text-[17px] leading-tight text-ink">
                    start here
                  </span>
                )}
                <button
                  type="button"
                  disabled={!!opening}
                  onClick={() => void open(meta)}
                  className={`tap press group flex min-h-[80px] w-full items-center gap-3.5 rounded-[20px] border-2 bg-paper px-3.5 py-3 text-left transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-ink/50 disabled:opacity-60 ${
                    i === 0 ? "border-ink/70" : "border-line"
                  }`}
                >
                  <span
                    className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl border-2 border-ink ${LEVEL_TINT[level]} headword text-[22px] transition-transform duration-300 group-hover:rotate-0 ${
                      i % 2 ? "rotate-3" : "-rotate-3"
                    }`}
                  >
                    {part}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">Part {part}</span>
                    <span className="block text-[14px] text-mute">{meta.words || meta.count} words</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1 text-[14px] font-semibold text-co">
                    {opening === meta.id ? "Opening…" : "Look inside"}
                    <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">
                      →
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {step === "add" && pack && (
        <div key={pack.id}>
          {stage === "preview" && <BackButton onClick={() => go(hasOxford ? "packs" : "welcome")} />}
          <PackAdd
            pack={pack}
            onStage={setStage}
            commitLabel="Get started"
            extra={
              <div className="rounded-[22px] border-2 border-line p-4">
                <p className="font-semibold">How many new words a day?</p>
                <p className="font-hand text-[19px] leading-tight text-mute">not sure? 15 is a good start. You can change it in Settings.</p>
                <div className="mt-3 grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="New words a day">
                  {DAILY.map((n, i) => {
                    const on = daily === n;
                    return (
                      <button
                        key={n}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setDaily(n)}
                        className={`tap press relative flex min-h-[78px] flex-col items-center justify-center rounded-2xl border-2 transition-[transform,border-color,background-color] duration-200 ${
                          on ? `border-ink bg-hl ${i % 2 ? "rotate-1" : "-rotate-1"}` : "border-line hover:border-ink/40"
                        }`}
                      >
                        <span className="headword text-[28px] leading-none">{n}</span>
                        <span className={`mt-1 font-hand text-[17px] leading-none ${on ? "text-ink" : "text-mute"}`}>≈ {Math.round(n * 1.2)} min</span>
                        <span className={`mt-1 text-[12px] leading-tight ${on ? "text-ink/80" : "text-mute"}`}>later ≈ {n * 4} reviews a day</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            }
            onAdded={() => updateSettings({ onboarded: true, dailyNew: daily })}
          />
        </div>
      )}
    </div>
  );
}
