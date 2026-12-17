"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { senseLevel } from "@/lib/engine/facets";
import { useLearner } from "@/lib/store/LearnerProvider";
import { Icon } from "../../ui/Icon";
import { LockMark } from "../../ui/LockMark";
import { Loading } from "../../ui/Loading";
import { quickReviewHref } from "../../drill/source";
import { LOCK_LABEL, LOCK_TEXT, lockReason } from "@/lib/locks";

const LEVEL = {
  new: { label: "new", cls: "bg-line" },
  learning: { label: "learning", cls: "bg-co/50" },
  mastered: { label: "learned", cls: "bg-co" },
} as const;

export default function PackPage({ params }: { params: { id: string } }) {
  const id = decodeURIComponent(params.id);
  const router = useRouter();
  const { ready, packs, cards, removePack, lockedPacks } = useLearner();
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
        <p className="text-mute">This pack isn&apos;t on your device.</p>
        <Link href="/packs" className="btn btn-ghost self-start">Back to Packs</Link>
      </div>
    );

  const ox = /^ox3000-(a1|a2|b1|b2)-(\d+)$/.exec(pack.id);
  const level = ox ? { a1: "A1 · Beginner", a2: "A2 · Elementary", b1: "B1 · Intermediate", b2: "B2 · Upper intermediate" }[ox[1]] : null;
  const words = new Set(rows.map((r) => r.e.lemma)).size;
  const counts = { new: 0, learning: 0, mastered: 0 };
  for (const r of rows) counts[senseLevel(cards, r.s.id, r.s.hasRecall)]++;

  return (
    <div className="flex flex-col gap-6 pop">
      <Link href="/packs" className="tap inline-flex min-h-[40px] items-center gap-1 self-start text-[15px] text-mute hover:text-ink">
        <Icon name="back" size={18} /> Packs
      </Link>

      <header className="rounded-2xl p-5 text-white" style={{ background: pack.color }}>
        <p className="text-[14px] opacity-90">{ox ? `Oxford 3000 · ${level}` : "Pack on your device"}</p>
        <h1 className="mt-1 font-serif text-[32px] font-bold leading-tight">{ox ? `Part ${ox[2]}` : pack.name}</h1>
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

      {lockedPacks.get(pack.id) && (
        <p className="lock-note flex items-start gap-3 rounded-xl bg-warnbg px-4 py-3 text-[14px] leading-relaxed text-warn">
          <LockMark size={16} box="mt-0.5 h-7 w-7 rounded-lg" ring={false} delay={80} />
          <span><b>{LOCK_LABEL[lockReason(lockedPacks.get(pack.id)!.reason)]}.</b> {lockedPacks.get(pack.id)!.note ?? LOCK_TEXT[lockReason(lockedPacks.get(pack.id)!.reason)]} No new words come from it until it opens again; reviews go on.</span>
        </p>
      )}

      {rows.length > 0 && (
        <Link href={quickReviewHref(pack.id)} className="btn btn-primary w-full">
          <Icon name="bolt" size={20} /> Quick review this pack
        </Link>
      )}

      <section>
        <h2 className="label mb-2">
          {words} words · {rows.length} meanings
        </h2>
        <ul className="divide-y divide-line rounded-2xl border border-line">
          {rows.map(({ e, s }) => {
            const lv = senseLevel(cards, s.id, s.hasRecall);
            return (
              <li key={s.id}>
                <Link href={`/w/${encodeURIComponent(e.lemma)}`} className="tap flex items-center gap-3 px-4 py-3 hover:bg-soft">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${LEVEL[lv].cls}`} aria-label={LEVEL[lv].label} />
                  <span className="min-w-0 flex-1 truncate">
                    <b>{e.lemma}</b> <span lang="tr" className="text-mute">· {s.tr}</span>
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
            <p>Remove this pack from this device? Your progress stays.</p>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn bg-bad text-white"
                onClick={async () => {
                  await removePack(pack.id);
                  router.push("/packs");
                }}
              >
                Remove
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setConfirm(false)}>Cancel</button>
            </div>
          </div>
        ) : (
          <button type="button" className="tap inline-flex min-h-[44px] items-center gap-2 text-bad" onClick={() => setConfirm(true)}>
            <Icon name="trash" size={18} /> Remove pack
          </button>
        )}
      </section>
    </div>
  );
}
