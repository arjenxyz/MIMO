"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { senseLevel } from "@/lib/engine/facets";
import { useLearner } from "@/lib/store/LearnerProvider";
import { Icon } from "../../ui/Icon";
import { Loading } from "../../ui/Loading";

const LEVEL = {
  new: { label: "yeni", cls: "bg-line" },
  learning: { label: "öğreniliyor", cls: "bg-co/50" },
  mastered: { label: "kalıcı", cls: "bg-co" },
} as const;

export default function PackPage({ params }: { params: { id: string } }) {
  const id = decodeURIComponent(params.id);
  const router = useRouter();
  const { ready, packs, cards, removePack } = useLearner();
  const [confirm, setConfirm] = useState(false);
  const pack = packs.find((p) => p.id === id);

  const rows = useMemo(() => {
    if (!pack) return [];
    const byId = new Map(pack.entries.flatMap((e) => e.senses.map((s) => [s.id, { e, s }] as const)));
    return pack.senseIds.map((sid) => byId.get(sid)).filter(Boolean) as { e: (typeof pack.entries)[number]; s: (typeof pack.entries)[number]["senses"][number] }[];
  }, [pack]);

  if (!ready) return <Loading />;
  if (!pack)
    return (
      <div className="flex flex-col gap-4">
        <p className="text-mute">Bu paket cihazında yok.</p>
        <Link href="/packs" className="btn btn-ghost self-start">Paketlere dön</Link>
      </div>
    );

  const ox = /^ox3000-(a1|a2|b1|b2)-(\d+)$/.exec(pack.id);
  const level = ox ? { a1: "A1 · Başlangıç", a2: "A2 · Temel", b1: "B1 · Orta", b2: "B2 · Orta üstü" }[ox[1]] : null;
  const words = new Set(rows.map((r) => r.e.lemma)).size;
  const counts = { new: 0, learning: 0, mastered: 0 };
  for (const r of rows) counts[senseLevel(cards, r.s.id, r.s.hasRecall)]++;

  return (
    <div className="flex flex-col gap-6 pop">
      <Link href="/packs" className="tap inline-flex items-center gap-1 self-start text-[15px] text-mute hover:text-ink">
        <Icon name="back" size={18} /> Paketler
      </Link>

      <header className="rounded-2xl p-5 text-white" style={{ background: pack.color }}>
        <p className="text-[14px] opacity-90">{ox ? `Oxford 3000 · ${level}` : "Cihazındaki paket"}</p>
        <h1 className="mt-1 font-serif text-[32px] font-bold leading-tight">{ox ? `Bölüm ${ox[2]}` : pack.name}</h1>
        {!ox && pack.description && <p className="mt-1 opacity-90">{pack.description}</p>}
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          {(Object.keys(counts) as (keyof typeof counts)[]).map((k) => (
            <div key={k} className="rounded-xl bg-white/15 py-2">
              <p className="font-serif text-[24px] font-bold">{counts[k]}</p>
              <p className="text-[13px]">{LEVEL[k].label}</p>
            </div>
          ))}
        </div>
      </header>

      {rows.length > 0 && (
        <Link href={`/drill?pack=${encodeURIComponent(pack.id)}`} className="btn btn-primary w-full">
          <Icon name="bolt" size={20} /> Bu paketi hızlı tekrar et
        </Link>
      )}

      <section>
        <h2 className="label mb-2">
          {words} kelime · {rows.length} anlam
        </h2>
        <ul className="divide-y divide-line rounded-2xl border border-line">
          {rows.map(({ e, s }) => {
            const lv = senseLevel(cards, s.id, s.hasRecall);
            return (
              <li key={s.id}>
                <Link href={`/w/${encodeURIComponent(e.lemma)}`} className="tap flex items-center gap-3 px-4 py-3 hover:bg-soft">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${LEVEL[lv].cls}`} aria-label={LEVEL[lv].label} />
                  <span className="min-w-0 flex-1 truncate">
                    <b>{e.lemma}</b> <span className="text-mute">· {s.tr}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="border-t border-line pt-5">
        {confirm ? (
          <div className="flex flex-col gap-3 rounded-2xl bg-badbg p-4 text-bad">
            <p>Paket bu cihazdan silinsin mi? Kelimelerdeki ilerlemen kaybolmaz; paketi tekrar eklersen kaldığın yerden devam edersin.</p>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn bg-bad text-white"
                onClick={async () => {
                  await removePack(pack.id);
                  router.push("/packs");
                }}
              >
                Sil
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setConfirm(false)}>Vazgeç</button>
            </div>
          </div>
        ) : (
          <button type="button" className="tap inline-flex min-h-[44px] items-center gap-2 text-bad" onClick={() => setConfirm(true)}>
            <Icon name="trash" size={18} /> Paketi sil
          </button>
        )}
      </section>
    </div>
  );
}
