"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { POS_TR, type Pack, type PackMeta } from "@/lib/content/types";
import { makeAssessmentReview, screeningAnswer, type ScreeningChoice } from "@/lib/engine/assessment";
import { useLearner } from "@/lib/store/LearnerProvider";
import * as remote from "@/lib/store/remote";
import { packTitle } from "../drill/source";

/** Where to start: the first Oxford 3000 pack of a level. */
const LEVELS = [
  { id: "a1", name: "A1", label: "Başlangıç" },
  { id: "a2", name: "A2", label: "Temel" },
  { id: "b1", name: "B1", label: "Orta" },
  { id: "b2", name: "B2", label: "Orta üstü" },
] as const;
type LevelId = (typeof LEVELS)[number]["id"];

function firstPackOf(level: LevelId, catalog: PackMeta[]): PackMeta | undefined {
  const parts = catalog
    .map((m) => ({ m, x: new RegExp(`^ox3000-${level}-(\\d+)$`).exec(m.id) }))
    .filter((p) => p.x)
    .sort((a, b) => Number(a.x![1]) - Number(b.x![1]));
  return parts[0]?.m;
}

const DAILY = [5, 10, 20];
const SCAN_SIZE = 100;

const SCAN_CHOICES: { id: ScreeningChoice; title: string; hint: string }[] = [
  { id: "know", title: "Biliyorum", hint: "Anlamını biliyorum, gerektiğinde kullanabilirim." },
  { id: "unsure", title: "Emin değilim", hint: "Görmüş olabilirim ama anlamından emin değilim." },
  { id: "unknown", title: "Bilmiyorum", hint: "Bu kelimeyi öğrenmem gerekiyor." },
];

function shuffle<T>(list: T[], seed: number): T[] {
  const a = [...list];
  let s = seed || 1;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function Onboarding() {
  const { addPack, updateSettings, recordMany, deviceId, user } = useLearner();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [level, setLevel] = useState<LevelId | null>(null);
  const [catalog, setCatalog] = useState<PackMeta[]>([]);
  const [catalogRetry, setCatalogRetry] = useState(0);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [scanPacks, setScanPacks] = useState<Pack[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, ScreeningChoice>>({});
  const [index, setIndex] = useState(0);
  const [daily, setDaily] = useState(10);
  const finishEvents = useRef<ReturnType<typeof makeAssessmentReview>[] | null>(null);

  useEffect(() => {
    let active = true;
    setCatalogLoading(true);
    setCatalogError(null);
    remote.officialPacks()
      .then((packs) => {
        if (active) setCatalog(packs);
      })
      .catch((e) => {
        if (active) {
          setCatalog([]);
          setCatalogError(e instanceof Error ? e.message : "Paket listesi yüklenemedi.");
        }
      })
      .finally(() => {
        if (active) setCatalogLoading(false);
      });
    return () => {
      active = false;
    };
  }, [catalogRetry]);

  async function chooseLevel(l: LevelId) {
    if (catalogLoading || catalogError) return;
    setLevel(l);
    setErr(null);
    setLoading(true);
    try {
      const candidates = catalog
        .map((meta) => ({ meta, part: new RegExp(`^ox3000-${l}-(\\d+)$`).exec(meta.id) }))
        .filter((x) => x.part)
        .sort((a, b) => Number(a.part![1]) - Number(b.part![1]))
        .map((x) => x.meta);
      if (!candidates.length) {
        const fallback = firstPackOf(l, catalog) ?? catalog[0];
        if (fallback) candidates.push(fallback);
      }
      if (!candidates.length) throw new Error("Henüz yayında paket yok.");
      const downloaded: Pack[] = [];
      const seen = new Set<string>();
      let wordCount = 0;
      for (const meta of candidates) {
        const next = await remote.downloadPack(meta);
        downloaded.push(next);
        for (const entry of next.entries) {
          if (seen.has(entry.lemma) || !entry.senses.length) continue;
          seen.add(entry.lemma);
          wordCount++;
        }
        if (wordCount >= SCAN_SIZE) break;
      }
      if (wordCount === 0) throw new Error("Bu düzeyde tarama için kullanılabilir kelime bulunamadı.");
      setAnswers({});
      setIndex(0);
      setScanPacks(downloaded);
      setStep(2);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Paket indirilemedi. Bağlantını kontrol et.");
    } finally {
      setLoading(false);
    }
  }

  const scan = useMemo(() => {
    const words = new Map<string, { entry: Pack["entries"][number]; senseId: string; pack: Pack }>();
    for (const pack of scanPacks) {
      for (const entry of pack.entries) {
        if (!entry.senses.length || words.has(entry.lemma)) continue;
        words.set(entry.lemma, { entry, senseId: entry.senses[0].id, pack });
      }
    }
    return shuffle([...words.values()].slice(0, SCAN_SIZE), scanPacks.reduce((n, p) => n + p.entries.length, 7));
  }, [scanPacks]);

  function answer(choice: ScreeningChoice) {
    const item = scan[index];
    setAnswers((a) => ({ ...a, [item.senseId]: choice }));
    if (index + 1 >= scan.length) setStep(3);
    else setIndex(index + 1);
  }

  const knownCount = Object.values(answers).filter((choice) => choice === "know").length;

  async function finish() {
    if (!scanPacks.length || !level) return;
    setErr(null);
    setLoading(true);
    try {
      for (const next of scanPacks) await addPack(next, true);
      finishEvents.current ??= scan.flatMap((item) => {
        const choice = answers[item.senseId];
        return choice
          ? [makeAssessmentReview(item.senseId, "recognize", screeningAnswer(choice), deviceId)]
          : [];
      });
      if (finishEvents.current.length) await recordMany(finishEvents.current);
      await updateSettings({ onboarded: true, dailyNew: daily });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Kurulum tamamlanamadı. Lütfen yeniden dene.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-[560px] pop">
      <p className="label">Adım {step} / 3</p>
      <div className="mt-2 grid grid-cols-3 gap-1.5" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <span key={n} className={`h-1.5 rounded-full ${n <= step ? "bg-co" : "bg-line"}`} />
        ))}
      </div>

      {step === 1 && (
        <section className="mt-8">
          <h1 className="headword text-[34px] leading-tight">Hangi düzeyden başlayalım?</h1>
          <p className="mt-2 text-mute">Oxford 3000 kelimeleri. Diğer paketleri sonra ekleyebilirsin.</p>
          <div className="mt-6 grid grid-cols-2 gap-3">
            {LEVELS.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => chooseLevel(l.id)}
                disabled={catalogLoading || !!catalogError || loading || (catalog.length > 0 && !firstPackOf(l.id, catalog))}
                className={`tap card flex min-h-[80px] flex-col items-center justify-center hover:border-co disabled:opacity-40 ${level === l.id ? "border-co" : ""}`}
              >
                <span className="headword text-[28px]">{l.name}</span>
                <span className="text-[14px] text-mute">{l.label}</span>
              </button>
            ))}
          </div>
          {catalogLoading && <p className="mt-4 text-mute">Paketler yükleniyor…</p>}
          {catalogError && (
            <div className="mt-4 text-bad">
              <p>{catalogError}</p>
              <button type="button" className="tap mt-2 underline" onClick={() => setCatalogRetry((retry) => retry + 1)}>
                Yeniden dene
              </button>
            </div>
          )}
          {loading && <p className="mt-4 text-mute">Paket hazırlanıyor…</p>}
          {remote.hasBackend && !user && (
            <p className="mt-6 text-center text-[15px] text-mute">
              Hesabın var mı?{" "}
              <Link href="/login?next=/" className="font-semibold text-co">Giriş yap</Link>
            </p>
          )}
          {err && <p className="mt-4 text-bad">{err}</p>}
        </section>
      )}

      {step === 2 && scan[index] && (
        <section className="mt-8">
          <div className="flex items-baseline justify-between gap-3 text-[14px] text-mute">
            <span className="label">
              {packTitle(scan[index].pack)}
              {scan[index].entry.cefr && scan[index].entry.cefr !== level?.toUpperCase() ? ` · ${scan[index].entry.cefr}` : ""}
            </span>
            <span className="tabular-nums" aria-label={`${scan.length} kelimeden ${index + 1}.`}>
              {index + 1} / {scan.length}
            </span>
          </div>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
            <span className="block h-full bg-co transition-[width]" style={{ width: `${((index + 1) / scan.length) * 100}%` }} />
          </div>
          <div className="card mt-5 grid min-h-[170px] place-items-center px-4 py-6 text-center">
            <div>
              <h1 className="headword text-[44px] leading-tight">
                {scan[index].entry.lemma.charAt(0).toUpperCase() + scan[index].entry.lemma.slice(1)}
              </h1>
              <p className="mt-1 text-[15px] text-mute">
                {scan[index].entry.pos.charAt(0).toUpperCase() + scan[index].entry.pos.slice(1)}
                {POS_TR[scan[index].entry.pos] ? ` · ${POS_TR[scan[index].entry.pos]}` : ""}
              </p>
            </div>
          </div>
          <p className="mt-5 text-center text-[17px] font-semibold">Bu kelimeyi biliyor musun?</p>
          <div className="mt-3 flex flex-col gap-2">
            {SCAN_CHOICES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => answer(c.id)}
                className={`tap press flex min-h-[64px] w-full flex-col items-start justify-center rounded-2xl border px-4 py-3 text-left ${
                  c.id === "know" ? "border-co bg-co text-white dark:text-paper" : "border-line bg-paper hover:border-co"
                }`}
              >
                <span className="font-semibold">{c.title}</span>
                <span className={`text-[14px] ${c.id === "know" ? "opacity-90" : "text-mute"}`}>{c.hint}</span>
              </button>
            ))}
          </div>
          <p className="mt-4 text-center text-[13px] leading-relaxed text-mute">
            &ldquo;Biliyorum&rdquo; dediklerin hemen bilinen sayılmaz; birkaç gün içinde kısa anlam sorularıyla doğrulanır.
          </p>
          <div className="mt-3 flex justify-between text-[14px]">
            <button
              type="button"
              className="tap min-h-[44px] px-2 text-mute underline disabled:opacity-40"
              disabled={index === 0}
              onClick={() => setIndex(index - 1)}
            >
              Geri
            </button>
            <button type="button" className="tap min-h-[44px] px-2 text-mute underline" onClick={() => setStep(3)}>
              Taramayı bitir
            </button>
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="mt-8">
          <h1 className="headword text-[30px] leading-tight">Günde kaç yeni kelime?</h1>
          <p className="mt-2 text-mute">Emin değilsen 10 iyi bir başlangıç.</p>
          <div className="mt-6 grid grid-cols-3 gap-3" role="radiogroup" aria-label="Günlük yeni kelime">
            {DAILY.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={daily === n}
                onClick={() => setDaily(n)}
                className={`tap card flex min-h-[88px] flex-col items-center justify-center ${daily === n ? "border-co bg-soft" : ""}`}
              >
                <span className="headword text-[30px]">{n}</span>
                <span className="text-[13px] text-mute">≈ {Math.round(n * 1.2)} dk</span>
              </button>
            ))}
          </div>
          {knownCount > 0 && (
            <p className="mt-5 rounded-xl bg-soft px-4 py-3 text-[15px]">
              <b>{knownCount}</b> kelime daha sonra kısa anlam sorularıyla doğrulanacak; şimdilik biliniyor sayılmayacak.
            </p>
          )}
          {err && <p className="mt-4 text-bad">{err}</p>}
          <button type="button" className="btn btn-primary mt-6 w-full" onClick={finish} disabled={loading}>
            Başlayalım
          </button>
        </section>
      )}
    </div>
  );
}
