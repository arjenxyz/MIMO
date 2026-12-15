"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Pack, PackMeta } from "@/lib/content/types";
import { knownReviews, useLearner } from "@/lib/store/LearnerProvider";
import * as remote from "@/lib/store/remote";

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

/** Made-up words: saying yes to them shows the learner is guessing. */
const PSEUDO = ["blorption", "fendrical", "trosive", "malstrate", "pendify", "corbulate", "spindrel", "vastric", "nolative", "drustle"];

const DAILY = [5, 10, 20];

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
  const [pack, setPack] = useState<Pack | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [index, setIndex] = useState(0);
  const [daily, setDaily] = useState(10);

  useEffect(() => {
    remote.officialPacks().then(setCatalog).catch(() => setCatalog([]));
  }, []);

  async function chooseLevel(l: LevelId) {
    setLevel(l);
    setErr(null);
    setLoading(true);
    try {
      const meta = firstPackOf(l, catalog) ?? catalog[0];
      if (!meta) throw new Error("Henüz yayında paket yok.");
      setPack(await remote.downloadPack(meta));
      setStep(2);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Paket indirilemedi. Bağlantını kontrol et.");
    } finally {
      setLoading(false);
    }
  }

  const scan = useMemo(() => {
    if (!pack) return [];
    const real = pack.entries.slice(0, 20).map((e) => ({ word: e.lemma, real: true, senseId: e.senses[0].id }));
    const fake = PSEUDO.slice(0, Math.max(4, Math.round(real.length / 2))).map((w) => ({ word: w, real: false, senseId: "" }));
    return shuffle([...real, ...fake], pack.entries.length + 7);
  }, [pack]);

  function answer(yes: boolean) {
    const item = scan[index];
    setAnswers((a) => ({ ...a, [item.word]: yes }));
    if (index + 1 >= scan.length) setStep(3);
    else setIndex(index + 1);
  }

  const knownIds = useMemo(() => {
    const fake = scan.filter((s) => !s.real);
    const falseAlarms = fake.filter((s) => answers[s.word]).length;
    // If the learner says yes to made-up words, we do not trust the yeses.
    if (!fake.length || falseAlarms / fake.length > 0.2) return [];
    return scan.filter((s) => s.real && answers[s.word]).map((s) => s.senseId);
  }, [answers, scan]);

  async function finish() {
    if (!pack || !level) return;
    setLoading(true);
    await addPack(pack, true);
    if (knownIds.length) {
      const hasRecall = (id: string) => pack.entries.find((e) => e.senses.some((s) => s.id === id))?.senses[0].hasRecall ?? true;
      await recordMany(knownReviews(knownIds, deviceId, hasRecall));
    }
    await updateSettings({ onboarded: true, dailyNew: daily, knownSenseIds: knownIds });
    setLoading(false);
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
                disabled={loading || (catalog.length > 0 && !firstPackOf(l.id, catalog))}
                className={`tap card flex min-h-[80px] flex-col items-center justify-center hover:border-co disabled:opacity-40 ${level === l.id ? "border-co" : ""}`}
              >
                <span className="headword text-[28px]">{l.name}</span>
                <span className="text-[14px] text-mute">{l.label}</span>
              </button>
            ))}
          </div>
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
          <h1 className="headword text-[30px] leading-tight">Bu kelimeyi biliyor musun?</h1>
          <p className="mt-2 text-mute">Bazıları uydurma kelime.</p>
          <div className="card mt-6 grid min-h-[180px] place-items-center px-4">
            <span className="headword text-[44px]">{scan[index].word}</span>
          </div>
          <p className="mt-3 text-center text-[14px] text-mute">
            {index + 1} / {scan.length}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button type="button" className="btn btn-ghost" onClick={() => answer(false)}>
              Bilmiyorum
            </button>
            <button type="button" className="btn btn-primary" onClick={() => answer(true)}>
              Biliyorum
            </button>
          </div>
          <button type="button" className="tap mt-4 w-full text-center text-[14px] text-mute underline" onClick={() => setStep(3)}>
            Taramayı atla
          </button>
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
          {knownIds.length > 0 && (
            <p className="mt-5 rounded-xl bg-soft px-4 py-3 text-[15px]">
              <b>{knownIds.length}</b> kelimeyi biliyorsun; {knownIds.length === 1 ? "onu" : "onları"} baştan öğretmeyeceğiz.
            </p>
          )}
          <button type="button" className="btn btn-primary mt-6 w-full" onClick={finish} disabled={loading}>
            Başlayalım
          </button>
        </section>
      )}
    </div>
  );
}
