"use client";

import Link from "next/link";
import { useMemo } from "react";
import { senseLevel } from "@/lib/engine/facets";
import { FACETS } from "@/lib/engine/types";
import { useLearner } from "@/lib/store/LearnerProvider";
import { Loading } from "../ui/Loading";

const FACET_TR = { recognize: "Tanı", recall: "Hatırla", context: "Bağlamda kullan", listen: "Duy ve yaz" } as const;
const WD = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];

export default function ProgressPage() {
  const { ready, reviews, cards, queue, senses } = useLearner();

  const data = useMemo(() => {
    const now = Date.now();
    const month = reviews.filter((r) => now - Date.parse(r.reviewedAt) < 30 * 86400000);
    const seen = new Set<string>();
    const repeat = month.filter((r) => {
      const k = `${r.senseId}::${r.facet}`;
      const first = !seen.has(k);
      seen.add(k);
      return !first;
    });
    const retention = repeat.length ? Math.round((repeat.filter((r) => r.correct).length / repeat.length) * 100) : null;
    const byFacet = FACETS.map((f) => {
      const rows = month.filter((r) => r.facet === f);
      return { f, n: rows.length, pct: rows.length ? Math.round((rows.filter((r) => r.correct).length / rows.length) * 100) : null };
    });
    let mastered = 0;
    let learning = 0;
    const all = new Set([...queue.map((q) => q.senseId), ...[...cards.values()].map((c) => c.senseId)]);
    for (const id of all) {
      const lv = senseLevel(cards, id, senses.get(id)?.sense.hasRecall ?? true);
      if (lv === "mastered") mastered++;
      else if (lv === "learning") learning++;
    }
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setHours(23, 59, 59, 999);
      d.setDate(d.getDate() + i);
      return d;
    });
    const forecast = days.map((end, i) => {
      const start = i === 0 ? 0 : days[i - 1].getTime();
      let n = 0;
      for (const c of cards.values()) {
        const t = c.card.due.getTime();
        if (t <= end.getTime() && t > start) n++;
      }
      return { label: i === 0 ? "Bugün" : WD[end.getDay()], n };
    });
    const leeches = [...cards.values()].filter((c) => c.leech).map((c) => senses.get(c.senseId)).filter(Boolean);
    return { retention, byFacet, mastered, learning, forecast, leeches, monthCount: month.length };
  }, [reviews, cards, queue, senses]);

  if (!ready) return <Loading />;
  const max = Math.max(1, ...data.forecast.map((f) => f.n));

  return (
    <div className="flex flex-col gap-5 pop">
      <h1 className="headword text-[34px]">İlerleme</h1>

      <div className="grid grid-cols-2 gap-3">
        <div className="card p-4">
          <p className="headword text-[40px] leading-none">{data.mastered}</p>
          <p className="mt-1 text-[14px] text-mute">kalıcı kelime</p>
        </div>
        <div className="card p-4">
          <p className="headword text-[40px] leading-none">{data.retention === null ? "–" : `%${data.retention}`}</p>
          <p className="mt-1 text-[14px] text-mute">hatırlama, son 30 gün</p>
        </div>
      </div>
      <p className="-mt-2 text-[14px] text-mute">
        {data.learning} kelime öğreniliyor. Bir kelime dört yönde de en az 21 gün hatırlanınca kalıcı sayılır.
      </p>

      <section className="card p-5">
        <h2 className="font-semibold">Hangi yönde güçlüsün</h2>
        <div className="mt-3 flex flex-col gap-3">
          {data.byFacet.map((r) => (
            <div key={r.f}>
              <div className="flex justify-between text-[15px]">
                <span>{FACET_TR[r.f]}</span>
                <span className="tabular-nums text-mute">{r.pct === null ? "henüz yok" : `%${r.pct}`}</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-soft">
                <div className={`h-full rounded-full ${r.pct !== null && r.pct < 75 ? "bg-hl" : "bg-co"}`} style={{ width: `${r.pct ?? 0}%` }} />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card p-5">
        <h2 className="font-semibold">Önümüzdeki 7 gün</h2>
        <div className="mt-4 flex h-32 items-end gap-2" role="img" aria-label={data.forecast.map((f) => `${f.label} ${f.n}`).join(", ")}>
          {data.forecast.map((f) => (
            <div key={f.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              <span className="text-[12px] tabular-nums text-mute">{f.n || ""}</span>
              <div className={`w-full rounded-t-md ${f.label === "Bugün" ? "bg-hl" : "bg-co"}`} style={{ height: `${(f.n / max) * 100}%`, minHeight: f.n ? 4 : 0 }} />
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-2">
          {data.forecast.map((f) => (
            <span key={f.label} className="flex-1 text-center text-[12px] text-mute">{f.label}</span>
          ))}
        </div>
      </section>

      {data.leeches.length > 0 && (
        <section className="card p-5">
          <h2 className="font-semibold">İnatçı kelimeler</h2>
          <p className="mt-1 text-[14px] text-mute">Bunları birçok kez unuttun. Kelime sayfasına bakıp örnek cümleleri yüksek sesle okumak işe yarar.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {data.leeches.map((x) => (
              <Link key={x!.sense.id} href={`/w/${encodeURIComponent(x!.entry.lemma)}`} className="chip tap min-h-[36px] px-3">{x!.entry.lemma}</Link>
            ))}
          </div>
        </section>
      )}

      {data.monthCount === 0 && <p className="text-mute">İlk oturumundan sonra burada ilerlemeni göreceksin.</p>}
    </div>
  );
}
