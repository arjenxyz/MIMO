"use client";

import { useEffect, useMemo, useState } from "react";
import type { Pack, PackMeta } from "@/lib/content/types";
import { knownReviews, useLearner } from "@/lib/store/LearnerProvider";
import type { Goal } from "@/lib/store/local";
import * as remote from "@/lib/store/remote";

const GOALS: { id: Goal; title: string; text: string; match: RegExp }[] = [
  { id: "academic", title: "Akademik okuma ve yazma", text: "Makale, ödev ve derslerde en sık geçen kelimeler.", match: /academic|akademik|awl/i },
  { id: "exam", title: "YDS'ye hazırlık", text: "Sınav metinlerinde sık çıkan genel ve akademik kelimeler.", match: /yds|sınav|exam/i },
  { id: "faculty", title: "Bölüm terimleri", text: "Sağlık, mühendislik, sosyal bilimler terimleri.", match: /sağlık|mühendis|bölüm|faculty|terim/i },
];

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
  const { addPack, updateSettings, recordMany, deviceId } = useLearner();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [goal, setGoal] = useState<Goal | null>(null);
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

  async function chooseGoal(g: Goal) {
    setGoal(g);
    setErr(null);
    setLoading(true);
    try {
      const rule = GOALS.find((x) => x.id === g)!.match;
      const meta = catalog.find((p) => rule.test(p.name)) ?? catalog[0];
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
    if (!pack || !goal) return;
    setLoading(true);
    await addPack(pack, true);
    if (knownIds.length) {
      const hasRecall = (id: string) => pack.entries.find((e) => e.senses.some((s) => s.id === id))?.senses[0].hasRecall ?? true;
      await recordMany(knownReviews(knownIds, deviceId, hasRecall));
    }
    await updateSettings({ onboarded: true, goal, dailyNew: daily, knownSenseIds: knownIds });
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
          <h1 className="headword text-[34px] leading-tight">Neye hazırlanıyorsun?</h1>
          <p className="mt-2 text-mute">Buna göre ilk paketini seçeceğiz. Sonradan istediğin paketi ekleyebilirsin.</p>
          <div className="mt-6 flex flex-col gap-3">
            {GOALS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => chooseGoal(g.id)}
                disabled={loading}
                className={`tap card flex min-h-[72px] flex-col items-start px-5 py-4 text-left hover:border-co ${goal === g.id ? "border-co" : ""}`}
              >
                <span className="text-[17px] font-semibold">{g.title}</span>
                <span className="text-[14px] text-mute">{g.text}</span>
              </button>
            ))}
          </div>
          {loading && <p className="mt-4 text-mute">Paket hazırlanıyor…</p>}
          {err && <p className="mt-4 text-bad">{err}</p>}
        </section>
      )}

      {step === 2 && scan[index] && (
        <section className="mt-8">
          <h1 className="headword text-[30px] leading-tight">Bu kelimeyi biliyor musun?</h1>
          <p className="mt-2 text-mute">
            Anlamını söyleyebiliyorsan “Biliyorum” de. Bazıları uydurma kelime; onları bilmediğini söylemen sonucu daha doğru yapar.
          </p>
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
          <p className="mt-2 text-mute">
            Her yeni kelime sonraki günlerde birkaç kısa tekrar getirir. Emin değilsen 10 iyi bir başlangıç.
          </p>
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
              Taramada <b>{knownIds.length}</b> kelimeyi bildiğini gördük. Onları baştan öğretmeyeceğiz, birkaç gün sonra kısa bir tekrarla yoklayacağız.
            </p>
          )}
          <button type="button" className="btn btn-primary mt-6 w-full" onClick={finish} disabled={loading}>
            Başlayalım
          </button>
          <p className="mt-3 text-center text-[13px] text-mute">Hesap gerekmez. İlerlemen bu cihazda saklanır.</p>
        </section>
      )}
    </div>
  );
}
