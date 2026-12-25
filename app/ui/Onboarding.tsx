"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { Pack, PackMeta } from "@/lib/content/types";
import { useLearner } from "@/lib/store/LearnerProvider";
import { BarColour } from "./pond/BarColour";
import { NameModal } from "./setup/NameModal";
import { WelcomePond } from "./setup/WelcomePond";
import { PondPage } from "./pond/PondPage";
import { Icon } from "./Icon";
import { CHEST_SPOT, SAIL } from "@/lib/pondSpots";
import { useLoginModal } from "./LoginModalProvider";
import * as remote from "@/lib/store/remote";
import { LEVELS, oxford, packTitle, type LevelId } from "../drill/source";
import { Signature } from "./Signature";
import { PackAdd, type AddStage } from "./scan/PackAdd";
import { LEVEL_NOTE, LEVEL_TINT, SetupSteps } from "./setup/SetupBits";

type Step = "welcome" | "level" | "packs" | "add";
const DAILY = [10, 15, 25];

/** Looking at a pack and the last screen have the pond on top; the word check in between stays plain, so the card has the room.
 * One frame for all three: another one would start the word check over. */
function AddFrame({ stage, name, onBack, children }: { stage: AddStage; name: string; onBack: () => void; children: ReactNode }) {
  return (
    <PondPage
      title={stage !== "summary" ? name : "Your pack is ready"}
      note={stage === "preview" ? "Look at the words first. Then we ask which ones you know." : "Here’s what happens next."}
      back={stage === "preview" ? { onClick: onBack, label: "Packs" } : undefined}
      spot={stage === "preview" ? CHEST_SPOT : SAIL}
      max={stage === "scan" ? 640 : 760}
      bare={stage === "scan"}
    >
      {children}
    </PondPage>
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

  const at = step === "level" ? 0 : step === "packs" || stage === "preview" ? 1 : stage === "scan" ? 2 : 3;
  const levelName = LEVELS.find((l) => l.id === level)?.name;

  return (
    <div>
      <BarColour colour={step === "welcome" ? "#1a45cf" : "#16329c"} />
      {step === "welcome" && (
        <WelcomePond
          showSignIn={authKnown && !user}
          onSignIn={() => openLogin("/")}
          title={
            <>
              Learn the Oxford 3000 <br className="hidden md:block" />
              step by step
            </>
          }
          note="Skip the words you know. Learn a few new words every day, and remember them."
        >
          <div className="flex w-full max-w-[340px] flex-col items-center gap-3">
            {catalogErr ? (
              <div className="w-full rounded-[22px] bg-white px-5 py-4 text-center text-[#15171e]" role="alert">
                <p>We can&apos;t load the packs. Check your internet.</p>
                <button type="button" className="tap mt-1 min-h-[44px] font-semibold text-co underline" onClick={() => setRetry((n) => n + 1)}>
                  Try again
                </button>
              </div>
            ) : (
              <button type="button" className="btn btn-hl press min-h-[62px] w-full gap-2 text-[21px]" disabled={!ready || !!opening} onClick={begin}>
                {ready ? "Start" : "Loading…"}
                {ready && <Icon name="arrow" size={22} />}
              </button>
            )}
            {err && (
              <p className="rounded-2xl bg-white px-4 py-2.5 text-bad" role="alert">
                {err}
              </p>
            )}
          </div>
          <Signature />
        </WelcomePond>
      )}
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

      {step === "level" && (
        <PondPage title="Pick your level" note="Where do you want to start? You can add other levels any time." back={{ onClick: () => go("welcome"), label: "Back" }} spot={SAIL} max={1240}>
          <SetupSteps at={at} />
          <div className="stagger grid grid-cols-2 gap-3 lg:grid-cols-4" role="radiogroup" aria-label="Level">
            {LEVELS.map((l) => {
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
                  className={`tap press relative flex min-h-[148px] flex-col items-start rounded-[24px] border-2 p-4 text-left transition-[transform,border-color,box-shadow] duration-300 disabled:opacity-40 ${
                    on
                      ? "border-co bg-paper"
                      : "border-transparent bg-soft hover:-translate-y-0.5 hover:border-co/40"
                  }`}
                >
                  <span
                    className={`absolute right-3.5 top-3.5 h-9 w-7 rounded-md border-2 border-transparent ${LEVEL_TINT[l.id]}`}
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
                  <span className="mt-0.5 text-[15px] first-letter:uppercase leading-tight text-mute">{LEVEL_NOTE[l.id]}</span>
                  <span className="mt-auto pt-2 text-[13px] tabular-nums text-mute">
                    {list.length ? `${list.length} ${list.length === 1 ? "pack" : "packs"}${words ? ` · ${words} words` : ""}` : "coming soon"}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="mt-5 flex items-start gap-2 text-[15px] first-letter:uppercase leading-snug text-mute">
            <span className="mt-0.5 text-co" aria-hidden="true">✎</span>
            <span>Not sure? A1 is a safe start. You&apos;ll skip the words you already know.</span>
          </p>

          <button type="button" className="btn btn-primary press mt-5 min-h-[56px] w-full gap-2 text-[18px] md:w-auto md:min-w-[320px]" disabled={!level} onClick={() => go("packs")}>
            {level ? (
              <>
                See the {LEVELS.find((l) => l.id === level)!.name} packs <span aria-hidden="true">→</span>
              </>
            ) : (
              "Pick a level"
            )}
          </button>
        </PondPage>
      )}

      {step === "packs" && level && (
        <PondPage title={`${levelName} packs`} note="Tap a pack to look at its words. Most people start with Part 1." back={{ onClick: () => go("level"), label: "Levels" }} spot={CHEST_SPOT} max={1240}>
          <SetupSteps at={at} />
          {err && (
            <p className="mb-6 rounded-2xl bg-badbg px-4 py-3 text-bad" role="alert">
              {err}
            </p>
          )}
          <ul className="stagger grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {byLevel.get(level)!.map(({ meta, part }, i) => (
              <li key={meta.id} className="relative">
                {i === 0 && (
                  <span className="pointer-events-none absolute -top-3 right-4 z-10 flex items-center gap-1 rounded-full border-2 border-transparent bg-hl px-2.5 py-0.5 text-[14px] first-letter:uppercase leading-tight text-ink">
                    Start here
                  </span>
                )}
                <button
                  type="button"
                  disabled={!!opening}
                  onClick={() => void open(meta)}
                  className={`tap press group flex min-h-[80px] w-full items-center gap-3.5 rounded-[20px] border-2 bg-paper px-3.5 py-3 text-left transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-co/50 disabled:opacity-60 ${
                    i === 0 ? "border-co" : "border-line"
                  }`}
                >
                  <span
                    className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl border-2 border-transparent ${LEVEL_TINT[level]} headword text-[22px] transition-transform duration-300`}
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
        </PondPage>
      )}

      {step === "add" && pack && (
        <AddFrame key={pack.id} stage={stage} name={packTitle(pack)} onBack={() => go(hasOxford ? "packs" : "welcome")}>
          <SetupSteps at={at} />
          <PackAdd
            pack={pack}
            onStage={setStage}
            commitLabel="Get started"
            extra={
              <div className="rounded-[22px] border-2 border-line p-4">
                <p className="font-semibold">How many new words a day?</p>
                <p className="text-[15px] first-letter:uppercase leading-tight text-mute">not sure? 15 is a good start. You can change it in Settings.</p>
                <div className="mt-3 grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="New words a day">
                  {DAILY.map((n) => {
                    const on = daily === n;
                    return (
                      <button
                        key={n}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setDaily(n)}
                        className={`tap press relative flex min-h-[92px] flex-col items-center justify-center rounded-2xl px-1 py-2 border-2 transition-[transform,border-color,background-color] duration-200 ${
                          on ? "border-transparent bg-hl" : "border-line hover:border-co/50"
                        }`}
                      >
                        <span className="headword text-[28px] leading-none">{n}</span>
                        <span className={`mt-1 text-[14px] first-letter:uppercase leading-none ${on ? "text-ink" : "text-mute"}`}>≈ {Math.round(n * 1.2)} min</span>
                        <span className={`mt-1 text-[12px] leading-tight ${on ? "text-ink/80" : "text-mute"}`}>later ≈ {n * 4} reviews a day</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            }
            onAdded={async () => {
              await updateSettings({ onboarded: true, dailyNew: daily });
              window.scrollTo({ top: 0 });
            }}
          />
        </AddFrame>
      )}
    </div>
  );
}
