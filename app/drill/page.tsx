"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import type { DrillDirMode } from "@/lib/engine/drill";
import { useLearner } from "@/lib/store/LearnerProvider";
import { Icon } from "../ui/Icon";
import { Loading } from "../ui/Loading";
import { LEVELS, oxford, packTitle, seenSenses, sourcePacks, sourceSenses, type Source } from "./source";

const SIZES = [
  { n: 10, label: "10" },
  { n: 20, label: "20" },
  { n: 40, label: "40" },
  { n: 0, label: "Hepsi" },
] as const;

const DIRS: { id: DrillDirMode; label: string }[] = [
  { id: "mix", label: "Karışık" },
  { id: "en-tr", label: "EN → TR" },
  { id: "tr-en", label: "TR → EN" },
];

export default function DrillPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Setup />
    </Suspense>
  );
}

function Segment<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { id: T; label: string; disabled?: boolean }[];
  onChange: (v: T) => void;
}) {
  return (
    <div>
      <p className="label mb-2">{label}</p>
      <div role="radiogroup" aria-label={label} className="grid gap-1 rounded-2xl bg-soft p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((o) => (
          <button
            key={String(o.id)}
            type="button"
            role="radio"
            aria-checked={value === o.id}
            disabled={o.disabled}
            onClick={() => onChange(o.id)}
            className={`tap min-h-[44px] rounded-xl px-1 text-[15px] font-semibold transition-colors disabled:opacity-40 ${
              value === o.id ? "bg-paper text-ink shadow-sm" : "text-mute hover:text-ink"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Setup() {
  const params = useSearchParams();
  const router = useRouter();
  const { ready, packs, cards, settings } = useLearner();
  const initial = params.get("pack") ? `pack:${params.get("pack")}` : params.get("level") ? `level:${params.get("level")}` : "active";
  const [src, setSrc] = useState<Source>(initial);
  const [onlySeen, setOnlySeen] = useState(false);
  const [size, setSize] = useState<number>(20);
  const [dir, setDir] = useState<DrillDirMode>("mix");

  const seen = useMemo(() => seenSenses(cards), [cards]);
  const countFor = (s: Source, only: boolean) => sourceSenses(sourcePacks(s, packs, settings.activePackIds), only ? seen : null).length;
  const available = useMemo(
    () => (ready ? countFor(src, onlySeen) : 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, src, onlySeen, packs, seen, settings.activePackIds]
  );

  if (!ready) return <Loading />;

  const levelsOnDevice = LEVELS.map((l) => ({ ...l, packs: packs.filter((p) => oxford(p.id)?.level === l.id) }));
  const picked = src.startsWith("pack:") ? packs.find((p) => p.id === src.slice(5)) : undefined;
  const otherPacks = packs.filter((p) => !oxford(p.id));
  const questions = size === 0 ? available : Math.min(size, available);

  function start() {
    const q = new URLSearchParams({ src, dir, n: String(size), seen: onlySeen ? "1" : "0" });
    router.push(`/drill/run?${q.toString()}`);
  }

  return (
    <div className="flex flex-col gap-6 pop">
      <div>
        <Link href="/packs" className="tap inline-flex items-center gap-1 text-[15px] text-mute hover:text-ink">
          <Icon name="back" size={18} /> Paketler
        </Link>
        <h1 className="headword mt-3 text-[34px]">Hızlı tekrar</h1>
        <p className="mt-1 text-mute">Kelime öğretmeden, art arda soru. Ödev ve sınav öncesi tekrar için.</p>
      </div>

      {packs.length === 0 ? (
        <section className="card flex flex-col gap-3 p-5">
          <p>Tekrar için önce bir paket eklemelisin.</p>
          <Link href="/packs" className="btn btn-primary self-start">Paketlere git</Link>
        </section>
      ) : (
        <>
          <section className="flex flex-col gap-3">
            <p className="label">Hangi kelimeler?</p>
            <button
              type="button"
              onClick={() => setSrc("active")}
              aria-pressed={src === "active"}
              className={`tap card flex min-h-[56px] items-center justify-between gap-3 px-4 text-left ${src === "active" ? "border-co bg-co/5" : "hover:border-co"}`}
            >
              <span>
                <span className="block font-semibold">Çalıştığım paketler</span>
                <span className="text-[14px] text-mute">{settings.activePackIds.filter((id) => packs.some((p) => p.id === id)).length} paket · {countFor("active", false)} anlam</span>
              </span>
              {src === "active" && <Icon name="check" className="text-co" />}
            </button>

            <div className="grid grid-cols-4 gap-2">
              {levelsOnDevice.map((l) => {
                const on = src === `level:${l.id}`;
                return (
                  <button
                    key={l.id}
                    type="button"
                    disabled={!l.packs.length}
                    onClick={() => setSrc(`level:${l.id}`)}
                    aria-pressed={on}
                    className={`tap card flex min-h-[64px] flex-col items-center justify-center px-1 disabled:opacity-40 ${on ? "border-co bg-co/5" : "hover:border-co"}`}
                  >
                    <span className="text-[17px] font-bold">{l.name}</span>
                    <span className="text-[12px] text-mute">{l.packs.length ? `${countFor(`level:${l.id}`, false)} anlam` : "paket yok"}</span>
                  </button>
                );
              })}
            </div>

            <label className="flex flex-col gap-1">
              <span className="label">Ya da tek bir paket</span>
              <select
                className="input"
                value={picked ? picked.id : ""}
                onChange={(e) => setSrc(e.target.value ? `pack:${e.target.value}` : "active")}
              >
                <option value="">Paket seç</option>
                {LEVELS.map((l) => {
                  const list = packs.filter((p) => oxford(p.id)?.level === l.id).sort((a, b) => oxford(a.id)!.part - oxford(b.id)!.part);
                  return list.length ? (
                    <optgroup key={l.id} label={`${l.name} · ${l.label}`}>
                      {list.map((p) => (
                        <option key={p.id} value={p.id}>{packTitle(p)}</option>
                      ))}
                    </optgroup>
                  ) : null;
                })}
                {otherPacks.length > 0 && (
                  <optgroup label="Cihazındaki diğer paketler">
                    {otherPacks.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </optgroup>
                )}
              </select>
            </label>
          </section>

          <Segment
            label="Kelimeler"
            value={onlySeen ? "seen" : "all"}
            options={[
              { id: "all", label: "Hepsi" },
              { id: "seen", label: "Gördüklerim" },
            ]}
            onChange={(v) => setOnlySeen(v === "seen")}
          />
          <Segment label="Yön" value={dir} options={DIRS} onChange={setDir} />
          <Segment label="Soru sayısı" value={size} options={SIZES.map((s) => ({ id: s.n as number, label: s.label }))} onChange={setSize} />

          <div className="flex flex-col gap-2">
            <button type="button" className="btn btn-primary w-full text-[17px]" disabled={questions === 0} onClick={start}>
              <Icon name="bolt" size={20} /> {questions === 0 ? "Bu seçimde kelime yok" : `Başla · ${questions} soru`}
            </button>
            <p className="text-[14px] text-mute">
              {onlySeen && available === 0
                ? "Bu pakette henüz gördüğün bir kelime yok. “Hepsi”ni seçebilirsin."
                : "Bu tekrar, günlük tekrar planını değiştirmez. Yanlışların aynı turda yeniden sorulur."}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
