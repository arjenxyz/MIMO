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
  new: { label: "New", dot: "bg-line" },
  learning: { label: "Learning", dot: "bg-co/50" },
  mastered: { label: "Learned", dot: "bg-co" },
} as const;
type Lv = keyof typeof LEVEL;
const ORDER: Lv[] = ["new", "learning", "mastered"];

export default function PackPage({ params }: { params: { id: string } }) {
  const id = decodeURIComponent(params.id);
  const router = useRouter();
  const { ready, packs, cards, removePack, lockedPacks, settings, updateSettings } = useLearner();
  const [confirm, setConfirm] = useState(false);
  const [filter, setFilter] = useState<Lv | "all">("all");
  const pack = packs.find((p) => p.id === id);

  const rows = useMemo(() => {
    if (!pack) return [];
    const byId = new Map(pack.entries.flatMap((e) => e.senses.map((s) => [s.id, { e, s }] as const)));
    return pack.senseIds
      .map((sid) => byId.get(sid))
      .filter(Boolean)
      .map((r) => ({ ...r!, lv: senseLevel(cards, r!.s.id, r!.s.hasRecall) as Lv }));
  }, [pack, cards]);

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
  const counts: Record<Lv, number> = { new: 0, learning: 0, mastered: 0 };
  for (const r of rows) counts[r.lv]++;
  const learned = rows.length ? Math.round((counts.mastered / rows.length) * 100) : 0;
  const on = settings.activePackIds.includes(pack.id);
  const lock = lockedPacks.get(pack.id);
  const shown = filter === "all" ? rows : rows.filter((r) => r.lv === filter);

  function toggle() {
    void updateSettings({ activePackIds: on ? settings.activePackIds.filter((x) => x !== id) : [...settings.activePackIds, id] });
  }

  return (
    <div className="flex flex-col gap-5">
      <Link href="/packs" className="tap inline-flex min-h-[40px] items-center gap-1 self-start text-[15px] text-mute hover:text-ink">
        <Icon name="back" size={18} /> Packs
      </Link>

      <header className="rise relative overflow-hidden rounded-2xl p-5 text-white" style={{ background: pack.color }}>
        <span className="drift pointer-events-none absolute -right-12 -top-14 h-44 w-44 rounded-full bg-white/10" aria-hidden="true" />
        <p className="relative text-[14px] opacity-90">{ox ? `Oxford 3000 · ${level}` : "Pack on your device"}</p>
        <div className="relative mt-1 flex items-end justify-between gap-3">
          <h1 className="font-serif text-[32px] font-bold leading-tight">{ox ? `Part ${ox[2]}` : pack.name}</h1>
          <p className="pb-1 text-[15px] font-semibold tabular-nums">{learned}% learned</p>
        </div>
        {!ox && pack.description && <p className="relative mt-1 opacity-90">{pack.description}</p>}
        <div className="relative mt-3 flex h-2 overflow-hidden rounded-full bg-white/20" role="img" aria-label={`${counts.mastered} learned, ${counts.learning} learning, ${counts.new} new`}>
          <span className="fill-x h-full bg-white" style={{ width: `${learned}%` }} />
          <span className="fill-x h-full bg-white/50" style={{ width: `${rows.length ? (counts.learning / rows.length) * 100 : 0}%` }} />
        </div>
        <p className="relative mt-3 text-[14px] opacity-90">
          {words} words · {rows.length} meanings
        </p>
      </header>

      {lock && (
        <p className="lock-note flex items-start gap-3 rounded-xl bg-warnbg px-4 py-3 text-[14px] leading-relaxed text-warn">
          <LockMark size={16} box="mt-0.5 h-7 w-7 rounded-lg" ring={false} delay={80} />
          <span><b>{LOCK_LABEL[lockReason(lock.reason)]}.</b> {lock.note ?? LOCK_TEXT[lockReason(lock.reason)]} You get no new words from it until it opens. Your reviews go on.</span>
        </p>
      )}

      <div className="rise grid grid-cols-1 gap-2 sm:grid-cols-2" style={{ animationDelay: "80ms" }}>
        {rows.length > 0 && (
          <Link href={quickReviewHref(pack.id)} className="btn btn-primary press w-full">
            <Icon name="bolt" size={20} /> Quick review
          </Link>
        )}
        <button
          type="button"
          aria-pressed={on}
          onClick={toggle}
          className={`btn press w-full border ${on ? "border-co/40 bg-co/10 text-co" : "btn-ghost"}`}
        >
          <span key={String(on)} className="pk-tick grid place-items-center" aria-hidden="true">
            <Icon name={on ? "check" : "plus"} size={20} />
          </span>
          {on ? "In your study" : "Add to your study"}
        </button>
      </div>
      <p className="-mt-3 text-[13px] text-mute">
        {on ? "New words from this pack come in your daily session." : "No new words come from this pack. Its reviews go on."}
      </p>

      <section className="rise flex flex-col gap-3" style={{ animationDelay: "140ms" }}>
        <div role="radiogroup" aria-label="Show words" className="grid grid-cols-4 gap-1 rounded-2xl bg-soft p-1">
          {(["all", ...ORDER] as const).map((k) => {
            const n = k === "all" ? rows.length : counts[k];
            const sel = filter === k;
            return (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={sel}
                onClick={() => setFilter(k)}
                className={`press tap flex min-h-[52px] flex-col items-center justify-center rounded-xl px-1 transition-colors ${
                  sel ? "bg-paper text-ink shadow-sm" : "text-mute hover:text-ink"
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold">
                  {k !== "all" && <span className={`h-2 w-2 rounded-full ${LEVEL[k].dot}`} aria-hidden="true" />}
                  {k === "all" ? "All" : LEVEL[k].label}
                </span>
                <span className="text-[12px] tabular-nums">{n}</span>
              </button>
            );
          })}
        </div>

        {shown.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-mute">No words here yet.</p>
        ) : (
          <ul key={filter} className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
            {shown.map(({ e, s, lv }, n) => (
              <li key={s.id} className={n < 14 ? "pk-in" : undefined} style={n < 14 ? { animationDelay: `${n * 25}ms` } : undefined}>
                <Link href={`/w/${encodeURIComponent(e.lemma)}`} className="tap group flex items-center gap-3 px-4 py-3 hover:bg-soft">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${LEVEL[lv].dot}`} role="img" aria-label={LEVEL[lv].label} />
                  <span className="min-w-0 flex-1 truncate">
                    <b>{e.lemma}</b> <span lang="tr" className="text-mute">· {s.tr}</span>
                  </span>
                  <span className="text-mute transition-transform group-hover:translate-x-0.5" aria-hidden="true">
                    <Icon name="arrow" size={16} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="border-t border-line pt-5">
        {confirm ? (
          <div className="pop flex flex-col gap-3 rounded-2xl bg-badbg p-4 text-bad">
            <p>Remove this pack from this device? Your progress stays.</p>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn press bg-bad text-white"
                onClick={async () => {
                  await removePack(pack.id);
                  router.push("/packs");
                }}
              >
                Remove
              </button>
              <button type="button" className="btn btn-ghost press" onClick={() => setConfirm(false)}>Cancel</button>
            </div>
          </div>
        ) : (
          <button type="button" className="tap press inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-bad hover:bg-badbg" onClick={() => setConfirm(true)}>
            <Icon name="trash" size={18} /> Remove pack
          </button>
        )}
      </section>
    </div>
  );
}
