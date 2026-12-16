"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Pack, PackMeta } from "@/lib/content/types";
import { useLearner } from "@/lib/store/LearnerProvider";
import * as remote from "@/lib/store/remote";
import { LEVELS, oxford, type LevelId } from "../drill/source";
import { Mark } from "./Mark";
import { PackAdd, type AddStage } from "./scan/PackAdd";
import { Placement, type PlacementResult } from "./scan/Placement";

type Step = "welcome" | "placement" | "level" | "packs" | "add";
const DAILY = [5, 10, 20];
const STEPS = ["Seviye", "Paket", "Tarama", "Başla"];

function stepIndex(step: Step, stage: AddStage) {
  if (step === "placement" || step === "level") return 0;
  if (step === "packs" || (step === "add" && stage === "preview")) return 1;
  return stage === "scan" ? 2 : 3;
}

function Stepper({ at }: { at: number }) {
  return (
    <ol className="grid grid-cols-4 gap-1.5" aria-label={`Adım ${at + 1} / ${STEPS.length}: ${STEPS[at]}`}>
      {STEPS.map((s, i) => (
        <li key={s} className="flex flex-col gap-1" aria-hidden="true">
          <span className={`h-1.5 rounded-full transition-colors duration-300 ${i <= at ? "bg-co" : "bg-line"}`} />
          <span className={`text-[12px] ${i === at ? "font-semibold text-ink" : i < at ? "text-ink/70" : "text-mute"}`}>{s}</span>
        </li>
      ))}
    </ol>
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="tap -ml-2 inline-flex min-h-[44px] items-center gap-1 px-2 text-[15px] text-mute hover:text-ink">
      <span aria-hidden="true">←</span> Geri
    </button>
  );
}

export function Onboarding() {
  const { updateSettings, user } = useLearner();
  const [step, setStep] = useState<Step>("welcome");
  const [stage, setStage] = useState<AddStage>("preview");
  const [catalog, setCatalog] = useState<PackMeta[] | null>(null);
  const [catalogErr, setCatalogErr] = useState(false);
  const [retry, setRetry] = useState(0);
  const [placement, setPlacement] = useState<PlacementResult | null>(null);
  const [level, setLevel] = useState<LevelId | null>(null);
  const [pack, setPack] = useState<Pack | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [daily, setDaily] = useState(10);

  useEffect(() => {
    let live = true;
    setCatalogErr(false);
    remote
      .officialPacks()
      .then((list) => live && setCatalog(list))
      .catch(() => live && setCatalogErr(true));
    return () => {
      live = false;
    };
  }, [retry]);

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
      setErr("Paket açılamadı. Bağlantını kontrol edip tekrar dene.");
    } finally {
      setOpening(null);
    }
  }

  // Before the Oxford packs exist the server offers one sample pack; skip the level steps then.
  function start(test: boolean) {
    if (catalog && !hasOxford && catalog[0]) return void open(catalog[0]);
    go(test ? "placement" : "level");
  }

  const ready = catalog !== null;

  return (
    <div className="mx-auto max-w-[560px]">
      {step !== "welcome" && (
        <div className="mb-6 flex flex-col gap-2">
          <Stepper at={stepIndex(step, stage)} />
        </div>
      )}

      {step === "welcome" && (
        <section className="rise flex flex-col items-center text-center">
          <Mark size={56} className="hop" />
          <h1 className="headword mt-4 text-[32px] leading-tight">Oxford 3000&apos;i adım adım öğren</h1>
          <p className="mt-2 max-w-[420px] text-[16px] text-mute">
            İngilizcede en çok kullanılan 3000 kelime, Türkçe anlamları ve örnekleriyle. Bildiklerini atlarız, bilmediklerini sırayla öğretiriz.
          </p>

          <ol className="stagger mt-6 grid w-full gap-2 text-left">
            {[
              ["1", "Seviyeni bul", "Kısa bir testle nereden başlayacağını görürsün."],
              ["2", "Paketini seç", "Kelimelerine göz atıp istediğin paketi seçersin."],
              ["3", "Bildiklerini ayır", "Bildiğin kelimeler öğretilmez, sadece kontrol edilir."],
            ].map(([n, t, d]) => (
              <li key={n} className="card flex items-center gap-3 px-4 py-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-soft font-bold text-co">{n}</span>
                <span>
                  <span className="block font-semibold">{t}</span>
                  <span className="block text-[14px] text-mute">{d}</span>
                </span>
              </li>
            ))}
          </ol>

          {catalogErr ? (
            <div className="mt-6 w-full rounded-2xl bg-badbg px-4 py-3 text-bad" role="alert">
              <p>Paket listesi yüklenemedi. Bağlantını kontrol et.</p>
              <button type="button" className="tap mt-1 min-h-[44px] font-semibold underline" onClick={() => setRetry((n) => n + 1)}>
                Yeniden dene
              </button>
            </div>
          ) : (
            <div className="mt-6 flex w-full flex-col gap-2">
              <button type="button" className="btn btn-primary w-full" disabled={!ready || !!opening} onClick={() => start(true)}>
                {ready ? "Seviyemi bul" : "Hazırlanıyor…"}
              </button>
              <button type="button" className="btn btn-ghost w-full" disabled={!ready || !!opening} onClick={() => start(false)}>
                Seviyemi biliyorum
              </button>
            </div>
          )}
          {err && <p className="mt-3 text-bad" role="alert">{err}</p>}

          {remote.hasBackend && !user && (
            <p className="mt-6 text-[15px] text-mute">
              Hesabın var mı?{" "}
              <Link href="/login?next=/" className="font-semibold text-co">
                Giriş yap
              </Link>
            </p>
          )}
          <p className="mt-6 text-[13px] text-mute">Arjen tarafından kodlandı.</p>
        </section>
      )}

      {step === "placement" && catalog && (
        <Placement
          catalog={catalog}
          onCancel={() => go("level")}
          onDone={(r) => {
            setPlacement(r);
            setLevel(r.suggested);
            go("level");
          }}
        />
      )}

      {step === "level" && (
        <section className="pop">
          <BackButton onClick={() => go("welcome")} />
          <h1 className="headword mt-2 text-[32px] leading-tight">Hangi seviyeden başlamak istersin?</h1>
          <p className="mt-2 text-mute">
            {placement
              ? `Teste göre ${LEVELS.find((l) => l.id === placement.suggested)!.name} senin için iyi bir başlangıç. İstersen başka bir seviye seç.`
              : "Sonra diğer seviyelerden de paket ekleyebilirsin."}
          </p>
          <div className="mt-6 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Seviye">
            {LEVELS.map((l) => {
              const list = byLevel.get(l.id)!;
              const score = placement?.scores[l.id];
              const suggested = placement?.suggested === l.id;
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
                  {suggested && <span className="chip absolute right-3 top-3 bg-hl text-ink">Önerilen</span>}
                  <span>
                    <span className="headword block text-[30px] leading-none">{l.name}</span>
                    <span className="mt-1 block text-[14px] text-mute">{l.label}</span>
                  </span>
                  <span className="text-[13px] text-mute">
                    {list.length ? `${list.length} paket` : "yakında"}
                    {score !== undefined ? ` · test ${score}/5` : ""}
                  </span>
                </button>
              );
            })}
          </div>
          <button type="button" className="btn btn-primary mt-6 w-full" disabled={!level} onClick={() => go("packs")}>
            {level ? `${LEVELS.find((l) => l.id === level)!.name} paketlerini göster` : "Bir seviye seç"}
          </button>
        </section>
      )}

      {step === "packs" && level && (
        <section className="pop">
          <BackButton onClick={() => go("level")} />
          <h1 className="headword mt-2 text-[32px] leading-tight">
            {LEVELS.find((l) => l.id === level)!.name} paketleri
          </h1>
          <p className="mt-2 text-mute">Bir pakete dokun, kelimelerine göz at. Baştan başlamak çoğu zaman en iyisidir.</p>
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
                    <span className="block font-semibold">Bölüm {part}</span>
                    <span className="block text-[14px] text-mute">
                      {meta.words || meta.count} kelime{i === 0 ? " · buradan başla" : ""}
                    </span>
                  </span>
                  <span className="text-[14px] font-semibold text-co">{opening === meta.id ? "Açılıyor…" : "Önizle"}</span>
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
            commitLabel="Başlayalım"
            extra={
              <div className="card p-4">
                <p className="font-semibold">Günde kaç yeni kelime?</p>
                <p className="text-[14px] text-mute">Emin değilsen 10 iyi bir başlangıç. Sonra ayarlardan değiştirebilirsin.</p>
                <div className="mt-3 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Günlük yeni kelime">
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
                      <span className="text-[12px] text-mute">≈ {Math.round(n * 1.2)} dk</span>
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
