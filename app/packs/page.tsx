"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Pack, PackMeta } from "@/lib/content/types";
import { senseLevel } from "@/lib/engine/facets";
import { useLearner } from "@/lib/store/LearnerProvider";
import * as remote from "@/lib/store/remote";
import { Icon } from "../ui/Icon";
import { Loading } from "../ui/Loading";
import { LockMark } from "../ui/LockMark";
import { LOCK_LABEL, LOCK_TEXT, lockReason } from "@/lib/locks";
import { Marker, Squiggle } from "@/app/ui/Scribble";
import { PageHero } from "@/app/ui/PageHero";
import { PacksArt } from "@/app/ui/art/Art";
import { PackArt } from "@/app/ui/art/PackArt";
import { PACK_SCENES } from "@/lib/content/packScenes";

const LEVELS = [
  { id: "a1", name: "A1", label: "Beginner" },
  { id: "a2", name: "A2", label: "Elementary" },
  { id: "b1", name: "B1", label: "Intermediate" },
  { id: "b2", name: "B2", label: "Upper intermediate" },
] as const;
type LevelId = (typeof LEVELS)[number]["id"];

/** The soft colour behind each level's pack pictures. */
const TINT: Record<LevelId, string> = { a1: "bg-co/10", a2: "bg-okbg", b1: "bg-warnbg", b2: "bg-badbg" };

/** ox3000-b1-4 → level b1, part 4. Other packs return null. */
function oxford(id: string): { level: LevelId; part: number } | null {
  const m = /^ox3000-(a1|a2|b1|b2)-(\d+)$/.exec(id);
  return m ? { level: m[1] as LevelId, part: Number(m[2]) } : null;
}

type Progress = { total: number; learning: number; mastered: number };
const EMPTY: Progress = { total: 0, learning: 0, mastered: 0 };
const add = (a: Progress, b: Progress): Progress => ({ total: a.total + b.total, learning: a.learning + b.learning, mastered: a.mastered + b.mastered });
const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** One row of the page: a pack from the server, with the device copy if it is installed. */
type Item = { meta: PackMeta; pack?: Pack; part: number; progress: Progress };
type Lock = { reason: string | null; note: string | null };

/** Grows from empty to its value once it is on screen. */
function useGrown() {
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return grown;
}

function Bar({ p, label }: { p: Progress; label: string }) {
  const grown = useGrown();
  return (
    <div className="flex h-2 overflow-hidden rounded-full bg-line" role="img" aria-label={label}>
      <span className="pk-grow h-full bg-co" style={{ width: grown ? `${pct(p.mastered, p.total)}%` : 0 }} />
      <span className="pk-grow h-full bg-co/40" style={{ width: grown ? `${pct(p.learning, p.total)}%` : 0 }} />
    </div>
  );
}

/** A circle that fills to the mastered share, with the learning share after it. */
function Ring({ p, size = 88, stroke = 9, children }: { p: Progress; size?: number; stroke?: number; children?: React.ReactNode }) {
  const grown = useGrown();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const m = grown ? (pct(p.mastered, p.total) / 100) * c : 0;
  const l = grown ? (pct(p.learning, p.total) / 100) * c : 0;
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-line" />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
          className="pk-arc stroke-co/40" strokeDasharray={`${m + l} ${c}`} strokeOpacity={m + l > 0 ? 1 : 0}
        />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
          className="pk-arc stroke-co" strokeDasharray={`${m} ${c}`} strokeOpacity={m > 0 ? 1 : 0}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center">{children}</span>
    </span>
  );
}

/** Turns a pack on or off for study. Reads as a button, says its state in words. */
function StudyToggle({ on, title, onClick }: { on: boolean; title: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`press tap inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[14px] font-semibold transition-colors ${
        on ? "border-co bg-co text-paper" : "border-line bg-paper text-ink hover:border-co/60"
      }`}
    >
      <span key={String(on)} className="pk-tick grid h-4 w-4 place-items-center" aria-hidden="true">
        <Icon name={on ? "check" : "plus"} size={16} />
      </span>
      {on ? "Studying" : "Study"}
      <span className="sr-only"> {title}</span>
    </button>
  );
}

function LockNote({ lock, installed, delay }: { lock: Lock; installed: boolean; delay: number }) {
  const r = lockReason(lock.reason);
  return (
    <p
      className="lock-note relative overflow-hidden rounded-xl bg-warnbg py-2 pl-4 pr-3 text-[14px] text-warn"
      style={{ ["--lock-delay" as string]: `${delay}ms` } as React.CSSProperties}
    >
      <span className="lock-note-bar absolute inset-y-0 left-0 w-1 bg-warn/60" aria-hidden="true" />
      <span className="font-semibold">{LOCK_LABEL[r]}.</span> {lock.note ?? LOCK_TEXT[r]}
      {installed ? " No new words come from it until it opens again." : ""}
    </p>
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
  const lockOf = (i: Item): Lock | undefined =>
    i.meta.locked ? { reason: i.meta.lockReason ?? null, note: i.meta.lockNote ?? null } : lockedPacks.get(i.meta.id);
  const firstActive = LEVELS.find((l) => byLevel.get(l.id)!.some((i) => i.pack && active(i.meta.id)))?.id;
  const shown: LevelId = level ?? firstActive ?? LEVELS.find((l) => byLevel.get(l.id)!.length)?.id ?? "a1";
  const shownIndex = LEVELS.findIndex((l) => l.id === shown);
  const items = byLevel.get(shown)!;
  const mine = all.filter((i) => i.pack);
  const total = mine.reduce((p, i) => add(p, i.progress), EMPTY);
  const activeCount = mine.filter((i) => active(i.meta.id)).length;
  const words = (i: Item) => i.meta.words || i.pack?.entries.length || 0;
  const levelInfo = LEVELS[shownIndex];
  const levelMine = items.filter((i) => i.pack);
  const levelProgress = levelMine.reduce((p, i) => add(p, i.progress), EMPTY);
  const next = items.find((i) => !i.pack && !lockOf(i));

  function toggle(id: string) {
    void updateSettings({ activePackIds: active(id) ? settings.activePackIds.filter((x) => x !== id) : [...settings.activePackIds, id] });
  }

  return (
    <div lang="en" className="flex flex-col gap-6">
      <PageHero label="Oxford 3000" title={<Squiggle>Packs</Squiggle>} art={<PacksArt className="w-full" />}>
        Add a pack to get its words. Turn a pack off to stop new words.
      </PageHero>

      {mine.length > 0 && (
        <section className="rise card flex items-center gap-5 p-5" style={{ animationDelay: "60ms" }}>
          <Ring p={total}>
            <span className="text-center leading-none">
              <span className="block font-serif text-[22px] font-bold tabular-nums">{pct(total.mastered, total.total)}%</span>
              <span className="text-[11px] text-mute">learned</span>
            </span>
          </Ring>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{plural(activeCount, "pack")} in your study</p>
            <ul className="mt-2 flex flex-col gap-1 text-[14px]">
              <li className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-co" aria-hidden="true" /><span className="tabular-nums font-semibold">{total.mastered}</span><span className="text-mute">learned</span></li>
              <li className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-co/40" aria-hidden="true" /><span className="tabular-nums font-semibold">{total.learning}</span><span className="text-mute">learning</span></li>
              <li className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-line" aria-hidden="true" /><span className="tabular-nums font-semibold">{total.total - total.mastered - total.learning}</span><span className="text-mute">new</span></li>
            </ul>
          </div>
        </section>
      )}

      {catalog === null && all.length === 0 ? (
        <p className="text-mute">Loading packs…</p>
      ) : all.length === 0 ? (
        <p className="text-mute">The Oxford packs aren’t ready yet. They’ll show up here as words are added to the dictionary.</p>
      ) : (
        <section className="flex flex-col gap-4">
          <div role="tablist" aria-label="Level" className="rise relative grid grid-cols-4 rounded-2xl bg-soft p-1" style={{ animationDelay: "120ms" }}>
            <span
              className="pk-ind absolute inset-y-1 left-1 rounded-xl bg-paper shadow-sm"
              style={{ width: "calc((100% - 0.5rem) / 4)", transform: `translateX(${shownIndex * 100}%)` }}
              aria-hidden="true"
            />
            {LEVELS.map((l) => {
              const list = byLevel.get(l.id)!;
              const have = list.filter((i) => i.pack);
              const p = have.reduce((a, i) => add(a, i.progress), EMPTY);
              return (
                <button
                  key={l.id}
                  type="button"
                  role="tab"
                  aria-selected={shown === l.id}
                  disabled={!list.length}
                  onClick={() => setLevel(l.id)}
                  className={`tap relative flex min-h-[56px] flex-col items-center justify-center rounded-xl px-1 transition-colors disabled:opacity-40 ${
                    shown === l.id ? "text-ink" : "text-mute hover:text-ink"
                  }`}
                >
                  <span className="text-[17px] font-bold">{l.name}</span>
                  <span className="text-[12px]">{!list.length ? "soon" : have.length ? `${pct(p.mastered, p.total)}%` : plural(list.length, "pack")}</span>
                </button>
              );
            })}
          </div>

          <div key={`head-${shown}`} className="pk-swap flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-[22px] font-bold">
                {levelInfo.name} <span className="font-normal text-mute">· {levelInfo.label}</span>
              </h2>
              <p className="text-[15px] text-mute">
                {plural(items.length, "pack")} · {items.reduce((n, i) => n + words(i), 0)} words
                {levelMine.length ? ` · ${levelMine.length} added` : ""}
              </p>
            </div>
            {levelProgress.total > 0 && (
              <p className="chip tabular-nums">{pct(levelProgress.mastered, levelProgress.total)}% learned</p>
            )}
          </div>

          {next && (
            <div key={`next-${shown}`} className="pk-swap relative overflow-hidden rounded-2xl bg-co p-5 text-paper">
              <span className="pk-glow pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-paper/15" aria-hidden="true" />
              {PACK_SCENES[next.meta.id] && (
                <span className="absolute right-4 top-4 hidden rounded-2xl bg-paper p-1 sm:block" aria-hidden="true">
                  <PackArt word={PACK_SCENES[next.meta.id].word} className="h-[84px] w-[112px]" />
                </span>
              )}
              <p className="text-[13px] font-medium">{levelMine.length ? "Next pack" : "Start here"}</p>
              <p className="mt-0.5 font-serif text-[26px] font-bold leading-tight">{levelInfo.name} · Part {next.part}</p>
              <p className="mt-1 text-[14px]">{words(next)} words. First you say which ones you already know.</p>
              <Link
                href={`/packs/add?id=${encodeURIComponent(next.meta.id)}`}
                className="press sheen mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-paper px-5 font-semibold text-co"
              >
                <Icon name="plus" size={18} /> Add this pack
              </Link>
            </div>
          )}

          <ul key={`list-${shown}`} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {items.map((i, n) => {
              const on = Boolean(i.pack) && active(i.meta.id);
              const title = `${levelInfo.name} · Part ${i.part}`;
              const lock = lockOf(i);
              const done = Boolean(i.pack) && i.progress.total > 0 && i.progress.mastered === i.progress.total;
              const href = i.pack ? `/packs/${encodeURIComponent(i.meta.id)}` : `/packs/add?id=${encodeURIComponent(i.meta.id)}`;
              const delay = Math.min(n, 10) * 45;
              const scene = PACK_SCENES[i.meta.id];
              return (
                <li
                  key={i.meta.id}
                  className={`pk-in pk-card card flex flex-col gap-3 p-4 ${lock ? "border-warn/40" : on ? "border-co/50" : ""}`}
                  style={{ animationDelay: `${delay}ms` }}
                >
                  {scene && (
                    <Link
                      href={href}
                      tabIndex={-1}
                      aria-hidden="true"
                      className={`pk-art relative flex h-[104px] items-center overflow-hidden rounded-xl px-4 ${TINT[shown]}`}
                    >
                      <span className="relative z-10 min-w-0 flex-1">
                        <span className="block truncate text-[12px] font-medium text-mute">{scene.from} → {scene.to}</span>
                        <span className="mt-0.5 inline-block font-serif text-[22px] font-bold leading-tight">
                          <Marker>{scene.word}</Marker>
                        </span>
                      </span>
                      <PackArt word={scene.word} className={`h-[96px] w-[128px] shrink-0 ${lock && !i.pack ? "opacity-50 grayscale" : ""}`} />
                    </Link>
                  )}
                  <div className="flex items-center gap-3">
                    <Link href={href} className="tap group flex min-w-0 flex-1 items-center gap-3">
                      <span
                        className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl font-serif text-[22px] font-bold transition-colors ${
                          done ? "bg-okbg text-ok" : on ? "bg-co text-paper" : i.pack ? "bg-co/10 text-co" : "bg-soft text-mute"
                        }`}
                        aria-hidden="true"
                      >
                        {done ? <Icon name="check" size={22} /> : i.part}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-semibold group-hover:underline"><span className="sr-only">{levelInfo.name} · </span>Part {i.part}</span>
                        <span className="block text-[14px] text-mute">
                          {words(i)} words
                          {i.pack ? ` · ${done ? "all learned" : `${pct(i.progress.mastered, i.progress.total)}% learned`}` : ""}
                        </span>
                      </span>
                    </Link>
                    {lock && !i.pack ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-warnbg py-1 pl-1 pr-3 text-[14px] font-semibold text-warn">
                        <LockMark size={16} box="h-8 w-8 rounded-full" ring={false} delay={delay} /> Locked
                      </span>
                    ) : i.pack ? (
                      <StudyToggle on={on} title={title} onClick={() => toggle(i.meta.id)} />
                    ) : (
                      <Link
                        href={href}
                        className="press tap inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border border-co/40 px-3.5 text-[14px] font-semibold text-co hover:bg-co/10"
                        aria-label={`Add ${title}`}
                      >
                        <Icon name="plus" size={16} /> Add
                      </Link>
                    )}
                  </div>
                  {i.pack && <Bar p={i.progress} label={`${i.progress.mastered} learned, ${i.progress.learning} learning, ${i.progress.total} in total`} />}
                  {lock && <LockNote lock={lock} installed={Boolean(i.pack)} delay={delay + 120} />}
                </li>
              );
            })}
          </ul>
          <p className="text-[13px] text-mute">A pack you turn off brings no new words, but its reviews go on.</p>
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
                <StudyToggle on={active(p.id)} title={p.name} onClick={() => toggle(p.id)} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
