"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Pack, PackMeta } from "@/lib/content/types";
import { senseLevel } from "@/lib/engine/facets";
import { useLearner } from "@/lib/store/LearnerProvider";
import * as remote from "@/lib/store/remote";
import { Loading } from "../ui/Loading";
import { LockMark } from "../ui/LockMark";
import { LOCK_LABEL, LOCK_TEXT, lockReason } from "@/lib/locks";

const LEVELS = [
  { id: "a1", name: "A1", label: "Beginner" },
  { id: "a2", name: "A2", label: "Elementary" },
  { id: "b1", name: "B1", label: "Intermediate" },
  { id: "b2", name: "B2", label: "Upper intermediate" },
] as const;
type LevelId = (typeof LEVELS)[number]["id"];

/** ox3000-b1-4 → level b1, part 4. Other packs return null. */
function oxford(id: string): { level: LevelId; part: number } | null {
  const m = /^ox3000-(a1|a2|b1|b2)-(\d+)$/.exec(id);
  return m ? { level: m[1] as LevelId, part: Number(m[2]) } : null;
}

type Progress = { total: number; learning: number; mastered: number };
const EMPTY: Progress = { total: 0, learning: 0, mastered: 0 };
const add = (a: Progress, b: Progress): Progress => ({ total: a.total + b.total, learning: a.learning + b.learning, mastered: a.mastered + b.mastered });
const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);

/** One row of the page: a pack from the server, with the device copy if it is installed. */
type Item = { meta: PackMeta; pack?: Pack; part: number; progress: Progress };

function Bar({ p, label }: { p: Progress; label: string }) {
  return (
    <div className="flex h-2 overflow-hidden rounded-full bg-line" role="img" aria-label={label}>
      <span className="h-full bg-co" style={{ width: `${pct(p.mastered, p.total)}%` }} />
      <span className="h-full bg-co/40" style={{ width: `${pct(p.learning, p.total)}%` }} />
    </div>
  );
}

function Switch({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      className={`tap relative h-7 w-12 shrink-0 rounded-full transition-colors before:absolute before:-inset-2 before:content-[""] ${on ? "bg-co" : "bg-line"}`}
    >
      <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow-sm transition-all ${on ? "left-6" : "left-1"}`} />
    </button>
  );
}

export default function PacksPage() {
  const { ready, packs, settings, cards, updateSettings, lockedPacks } = useLearner();
  const [catalog, setCatalog] = useState<PackMeta[] | null>(null);
  const [level, setLevel] = useState<LevelId | null>(null);

  useEffect(() => {
    remote.officialPacks().then(setCatalog).catch(() => setCatalog([]));
  }, []);

  const progressOf = useMemo(() => {
    return (pack: Pack): Progress => {
      const recall = new Map(pack.entries.flatMap((e) => e.senses.map((s) => [s.id, s.hasRecall] as const)));
      const p = { ...EMPTY };
      for (const id of pack.senseIds) {
        const lv = senseLevel(cards, id, recall.get(id) ?? true);
        p.total++;
        if (lv === "mastered") p.mastered++;
        else if (lv === "learning") p.learning++;
      }
      return p;
    };
  }, [cards]);

  // Oxford packs by level: everything the server offers, plus any installed copy.
  const byLevel = useMemo(() => {
    const map = new Map<LevelId, Item[]>(LEVELS.map((l) => [l.id, []]));
    const metas = new Map<string, PackMeta>();
    for (const m of catalog ?? []) metas.set(m.id, m);
    for (const p of packs) if (p.kind === "official" && !metas.has(p.id)) metas.set(p.id, p);
    for (const meta of metas.values()) {
      const ox = oxford(meta.id);
      if (!ox) continue;
      const pack = packs.find((p) => p.id === meta.id);
      const progress = pack ? progressOf(pack) : { ...EMPTY, total: meta.count };
      map.get(ox.level)!.push({ meta, pack, part: ox.part, progress });
    }
    for (const list of map.values()) list.sort((a, b) => a.part - b.part);
    return map;
  }, [catalog, packs, progressOf]);

  if (!ready) return <Loading />;

  const all = [...byLevel.values()].flat();
  const others = packs.filter((p) => !oxford(p.id));
  const active = (id: string) => settings.activePackIds.includes(id);
  const firstActive = LEVELS.find((l) => byLevel.get(l.id)!.some((i) => i.pack && active(i.meta.id)))?.id;
  const shown: LevelId = level ?? firstActive ?? LEVELS.find((l) => byLevel.get(l.id)!.length)?.id ?? "a1";
  const items = byLevel.get(shown)!;
  const total = all.filter((i) => i.pack).reduce((p, i) => add(p, i.progress), EMPTY);
  const activeCount = all.filter((i) => i.pack && active(i.meta.id)).length;
  const words = (i: Item) => i.meta.words || i.pack?.entries.length || 0;

  function toggle(id: string) {
    void updateSettings({ activePackIds: active(id) ? settings.activePackIds.filter((x) => x !== id) : [...settings.activePackIds, id] });
  }

  const levelInfo = LEVELS.find((l) => l.id === shown)!;
  const levelProgress = items.filter((i) => i.pack).reduce((p, i) => add(p, i.progress), EMPTY);

  return (
    <div lang="en" className="flex flex-col gap-6 pop">
      <h1 className="headword text-[34px]">Packs</h1>

      {all.some((i) => i.pack) && (
        <section className="card flex flex-col gap-3 p-5">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-semibold">{activeCount} {activeCount === 1 ? "pack" : "packs"} in your study</p>
            <p className="text-[15px] tabular-nums text-mute">{total.mastered} mastered · {total.learning} learning</p>
          </div>
          <Bar p={total} label={`${total.mastered} mastered, ${total.learning} learning, ${total.total} in total`} />
        </section>
      )}

      {catalog === null && all.length === 0 ? (
        <p className="text-mute">Loading packs…</p>
      ) : all.length === 0 ? (
        <p className="text-mute">The Oxford packs aren’t ready yet. They’ll show up here as words are added to the dictionary.</p>
      ) : (
        <section className="flex flex-col gap-4">
          <div role="tablist" aria-label="Level" className="grid grid-cols-4 gap-1 rounded-2xl bg-soft p-1">
            {LEVELS.map((l) => {
              const list = byLevel.get(l.id)!;
              const mine = list.filter((i) => i.pack);
              const p = mine.reduce((a, i) => add(a, i.progress), EMPTY);
              return (
                <button
                  key={l.id}
                  type="button"
                  role="tab"
                  aria-selected={shown === l.id}
                  disabled={!list.length}
                  onClick={() => setLevel(l.id)}
                  className={`tap flex min-h-[56px] flex-col items-center justify-center rounded-xl px-1 transition-colors disabled:opacity-40 ${
                    shown === l.id ? "bg-paper text-ink shadow-sm" : "text-mute hover:text-ink"
                  }`}
                >
                  <span className="text-[17px] font-bold">{l.name}</span>
                  <span className="text-[12px]">{!list.length ? "soon" : mine.length ? `${pct(p.mastered, p.total)}%` : `${list.length} ${list.length === 1 ? "pack" : "packs"}`}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-[22px] font-bold">
                {levelInfo.name} <span className="font-normal text-mute">· {levelInfo.label}</span>
              </h2>
              <p className="text-[15px] text-mute">
                {items.length} {items.length === 1 ? "pack" : "packs"} · {items.reduce((n, i) => n + words(i), 0)} words{levelProgress.total ? ` · ${pct(levelProgress.mastered, levelProgress.total)}% mastered` : ""}
              </p>
            </div>
          </div>

          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {items.map((i, n) => {
              const on = Boolean(i.pack) && active(i.meta.id);
              const title = `${levelInfo.name} · Part ${i.part}`;
              const lock = i.meta.locked ? { reason: i.meta.lockReason ?? null, note: i.meta.lockNote ?? null } : lockedPacks.get(i.meta.id);
              const body = (
                <>
                  <p className="font-semibold">{title}</p>
                  <p className="text-[14px] text-mute">
                    {words(i)} words
                    {i.pack ? ` · ${pct(i.progress.mastered, i.progress.total)}% mastered` : ""}
                  </p>
                </>
              );
              return (
                <li key={i.meta.id} className={`card flex flex-col gap-3 p-4 ${lock ? "border-warn/40" : on ? "border-co/40" : ""}`}>
                  <div className="flex items-center gap-3">
                    {i.pack ? (
                      <Link href={`/packs/${encodeURIComponent(i.meta.id)}`} className="tap min-w-0 flex-1">
                        {body}
                      </Link>
                    ) : (
                      <Link href={`/packs/add?id=${encodeURIComponent(i.meta.id)}`} className="tap min-w-0 flex-1" tabIndex={-1}>
                        {body}
                      </Link>
                    )}
                    {lock && !i.pack ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-warnbg py-1 pl-1 pr-3 text-[14px] font-semibold text-warn">
                        <LockMark size={16} box="h-8 w-8 rounded-md" ring={false} delay={Math.min(n, 8) * 60} /> Locked
                      </span>
                    ) : i.pack ? (
                      <Switch on={on} label={`Study ${title}`} onClick={() => toggle(i.meta.id)} />
                    ) : (
                      <Link
                        href={`/packs/add?id=${encodeURIComponent(i.meta.id)}`}
                        className="btn btn-ghost min-h-[40px] shrink-0 px-4 text-[15px]"
                        aria-label={`Look inside ${title}`}
                      >
                        Look inside
                      </Link>
                    )}
                  </div>
                  {i.pack && (
                    <Bar p={i.progress} label={`${i.progress.mastered} mastered, ${i.progress.learning} learning, ${i.progress.total} in total`} />
                  )}
                  {lock && (
                    <p
                      className="lock-note relative overflow-hidden rounded-xl bg-warnbg py-2 pl-4 pr-3 text-[14px] text-warn"
                      style={{ ["--lock-delay" as string]: `${Math.min(n, 8) * 60 + 120}ms` } as React.CSSProperties}
                    >
                      <span className="lock-note-bar absolute inset-y-0 left-0 w-1 bg-warn/60" aria-hidden="true" />
                      <span className="font-semibold">{LOCK_LABEL[lockReason(lock.reason)]}.</span> {lock.note ?? LOCK_TEXT[lockReason(lock.reason)]}
                      {i.pack ? " No new words come from it until it opens again." : ""}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="text-[13px] text-mute">When you add a pack, you first go through its words and say which ones you know. A pack you switch off brings no new words, but its reviews go on.</p>
        </section>
      )}

      {others.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="label">Other packs on this device</h2>
          <ul className="flex flex-col gap-2">
            {others.map((p) => (
              <li key={p.id} className="card flex items-center gap-3 px-4 py-3">
                <Link href={`/packs/${encodeURIComponent(p.id)}`} className="tap min-w-0 flex-1 py-1">
                  <p className="truncate font-semibold">{p.name}</p>
                  <p className="text-[14px] text-mute">{p.entries.length} words</p>
                </Link>
                <Switch on={active(p.id)} label={`Study ${p.name}`} onClick={() => toggle(p.id)} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
