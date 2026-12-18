"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Pack, PackMeta } from "@/lib/content/types";
import { useLearner } from "@/lib/store/LearnerProvider";
import * as remote from "@/lib/store/remote";
import { LEVELS, oxford, type LevelId } from "../drill/source";
import { Mark } from "./Mark";
import { WordCycle } from "./WordCycle";
import { Signature } from "./Signature";
import { PackAdd, type AddStage } from "./scan/PackAdd";
import { useLoginModal } from "./LoginModalProvider";

type Step = "welcome" | "level" | "packs" | "add";
const DAILY = [20, 50, 100];
/** The welcome screen is shown once per device; after that setup opens at the level step. */
const WELCOME_SEEN = "mimo.welcome.seen";

function welcomeSeen() {
  try {
    return localStorage.getItem(WELCOME_SEEN) === "1";
  } catch {
    return false;
  }
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="tap -ml-2 inline-flex min-h-[44px] items-center gap-1 px-2 text-[15px] text-mute hover:text-ink">
      <span aria-hidden="true">←</span> Back
    </button>
  );
}

export function Onboarding() {
  const { updateSettings, user } = useLearner();
  const { openLogin } = useLoginModal();
  const [step, setStep] = useState<Step>(() => (welcomeSeen() ? "level" : "welcome"));
  const [stage, setStage] = useState<AddStage>("preview");
  const [catalog, setCatalog] = useState<PackMeta[] | null>(null);
  const [catalogErr, setCatalogErr] = useState(false);
  const [retry, setRetry] = useState(0);
  const [level, setLevel] = useState<LevelId | null>(null);
  const [pack, setPack] = useState<Pack | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [daily, setDaily] = useState(50);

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

  // The welcome screen stands alone, without the top bar.
  useEffect(() => {
    if (step !== "welcome") return;
    document.documentElement.dataset.bare = "1";
    return () => {
      delete document.documentElement.dataset.bare;
    };
  }, [step]);

  useEffect(() => {
    if (step !== "welcome") return;
    try {
      localStorage.setItem(WELCOME_SEEN, "1");
    } catch {
      // Private mode: the welcome simply shows again next time.
    }
  }, [step]);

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

  // Before the Oxford packs exist the server offers one sample pack; skip the level steps then.
  function start() {
    if (catalog && !hasOxford && catalog[0]) return void open(catalog[0]);
    go("level");
  }

  const ready = catalog !== null;

  return (
    <div className="mx-auto max-w-[560px]">
      {step === "welcome" && (
        <section className="relative flex min-h-[calc(100dvh-8.5rem)] flex-col items-center justify-center py-6 text-center md:min-h-[calc(100dvh-8rem)]">
          <div className="stagger flex w-full flex-col items-center">
            <div className="relative grid place-items-center">
              <span className="halo absolute h-[72px] w-[72px] rounded-[20px] bg-co/25" aria-hidden="true" />
              <span className="halo-late absolute h-[72px] w-[72px] rounded-[20px] bg-co/20" aria-hidden="true" />
              <Mark size={72} className="hop relative" />
            </div>

            <div className="mt-7">
              <h1 className="headword text-[34px] leading-[1.1] md:text-[40px]">
                Learn the Oxford 3000
                <br />
                step by step
              </h1>
              <p className="mx-auto mt-3 max-w-[340px] text-[16px] text-mute">
                Skip the words you know. Learn the new words a little every day, and remember them.
              </p>
            </div>

            <div className="mt-7 flex w-full justify-center">
              <WordCycle />
            </div>

            <div className="mt-8 flex w-full max-w-[360px] flex-col items-center gap-3">
              {catalogErr ? (
                <div className="w-full rounded-2xl bg-badbg px-4 py-3 text-bad" role="alert">
                  <p>We can&apos;t load the packs. Check your internet.</p>
                  <button type="button" className="tap mt-1 min-h-[44px] font-semibold underline" onClick={() => setRetry((n) => n + 1)}>
                    Try again
                  </button>
                </div>
              ) : (
                <button type="button" className="btn btn-primary cta-sheen press w-full gap-2" disabled={!ready || !!opening} onClick={start}>
                  {ready ? "Start" : "Loading…"}
                  {ready && <span className="cta-arrow" aria-hidden="true">→</span>}
                </button>
              )}
              {err && <p className="text-bad" role="alert">{err}</p>}
              <p className="flex flex-wrap items-center justify-center gap-x-4 text-[15px]">
                {remote.hasBackend && !user && (
                  <button type="button" onClick={() => openLogin("/")} className="tap inline-flex min-h-[44px] items-center font-semibold text-co">
                    Sign in
                  </button>
                )}
                <Link href="/rehber" className="tap inline-flex min-h-[44px] items-center text-mute hover:text-ink">
                  How it works
                </Link>
              </p>
            </div>
          </div>

          <div className="mt-6">
            <Signature />
          </div>
        </section>
      )}

      {step === "level" && (
        <section className="pop">
          <BackButton onClick={() => go("welcome")} />
          <h1 className="headword mt-2 text-[32px] leading-tight">Which level do you want to start with?</h1>
          <p className="mt-2 text-mute">
            You can add packs from other levels later.
          </p>
          <div className="mt-6 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Level">
            {LEVELS.map((l) => {
              const list = byLevel.get(l.id)!;
              return (
                <button
                  key={l.id}
                  type="button"
                  role="radio"
                  aria-checked={level === l.id}
                  disabled={!list.length}
                  onClick={() => setLevel(l.id)}
                  className={`tap card relative flex min-h-[112px] flex-col items-start justify-between p-4 text-left transition-colors hover:border-co disabled:opacity-40 ${
                    level === l.id ? "border-co bg-soft" : ""
                  }`}
                >
                  <span>
                    <span className="headword block text-[30px] leading-none">{l.name}</span>
                    <span className="mt-1 block text-[14px] text-mute">{l.label}</span>
                  </span>
                  <span className="text-[13px] text-mute">
                    {list.length ? `${list.length} ${list.length === 1 ? "pack" : "packs"}` : "coming soon"}
                  </span>
                </button>
              );
            })}
          </div>
          <button type="button" className="btn btn-primary mt-6 w-full" disabled={!level} onClick={() => go("packs")}>
            {level ? `${LEVELS.find((l) => l.id === level)!.name} packs` : "Choose a level"}
          </button>
        </section>
      )}

      {step === "packs" && level && (
        <section className="pop">
          <BackButton onClick={() => go("level")} />
          <h1 className="headword mt-2 text-[32px] leading-tight">
            {LEVELS.find((l) => l.id === level)!.name} packs
          </h1>
          <p className="mt-2 text-mute">Tap a pack to look at its words. Starting from the first one is usually best.</p>
          {err && <p className="mt-3 text-bad" role="alert">{err}</p>}
          <ul className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {byLevel.get(level)!.map(({ meta, part }, i) => (
              <li key={meta.id}>
                <button
                  type="button"
                  disabled={!!opening}
                  onClick={() => void open(meta)}
                  className="tap card press flex min-h-[72px] w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:border-co disabled:opacity-60"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-soft font-bold text-co">{part}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">Part {part}</span>
                    <span className="block text-[14px] text-mute">
                      {meta.words || meta.count} words{i === 0 ? " · start here" : ""}
                    </span>
                  </span>
                  <span className="text-[14px] font-semibold text-co">{opening === meta.id ? "Opening…" : "Look inside"}</span>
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
              <div className="card p-4">
                <p className="font-semibold">How many new words a day?</p>
                <p className="text-[14px] text-mute">If you&apos;re not sure, start with 50. You can change it in Settings later.</p>
                <div className="mt-3 grid grid-cols-3 gap-2" role="radiogroup" aria-label="New words a day">
                  {DAILY.map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={daily === n}
                      onClick={() => setDaily(n)}
                      className={`tap flex min-h-[72px] flex-col items-center justify-center rounded-2xl border transition-colors ${
                        daily === n ? "border-co bg-soft" : "border-line hover:border-co"
                      }`}
                    >
                      <span className="headword text-[26px]">{n}</span>
                      <span className="text-[12px] text-mute">≈ {Math.round(n * 1.2)} min</span>
                    </button>
                  ))}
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
