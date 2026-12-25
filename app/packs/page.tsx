"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Pack, PackMeta } from "@/lib/content/types";
import { senseLevel } from "@/lib/engine/facets";
import { MY_WORDS, useLearner } from "@/lib/store/LearnerProvider";
import * as remote from "@/lib/store/remote";
import { Icon } from "../ui/Icon";
import { Loading } from "../ui/Loading";
import { LockMark } from "../ui/LockMark";
import { LOCK_LABEL, LOCK_TEXT, lockReason } from "@/lib/locks";
import { Art } from "@/app/ui/pond/bits";
import { PondPage, POND_H2 } from "@/app/ui/pond/PondPage";
import { drawFlower, drawPad } from "@/lib/pond";

const LEVELS = [
  { id: "a1", name: "A1", label: "Beginner" },
  { id: "a2", name: "A2", label: "Elementary" },
  { id: "b1", name: "B1", label: "Intermediate" },
  { id: "b2", name: "B2", label: "Upper intermediate" },
] as const;
type LevelId = (typeof LEVELS)[number]["id"];

/** On the pads of levels with no pack yet. */
const BUD = `<path d="M6-4C2-16 4-26 6-30 8-26 10-16 6-4Z" fill="#c4db3b"/>`;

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
function Bar({ p, label }: { p: Progress; label: string }) {
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <div className="mt-2 flex h-2 max-w-[180px] overflow-hidden rounded-full bg-line" role="img" aria-label={label}>
      <span className="pk-grow h-full bg-co" style={{ width: grown ? `${pct(p.mastered, p.total)}%` : 0 }} />
      <span className="pk-grow h-full bg-co/40" style={{ width: grown ? `${pct(p.learning, p.total)}%` : 0 }} />
    </div>
  );
}

/** The number of a pack on a lily leaf; a pack that is all learned has a flower on it. */
function Leaf({ part, have, done }: { part: number; have: boolean; done: boolean }) {
  return (
    <span className="relative grid h-[52px] w-[62px] shrink-0 place-items-center" aria-hidden="true">
      <svg viewBox="-34 -28 68 56" className="absolute inset-0 h-full w-full">
        <path d="M0 0L30-9A31 25 0 1 1 18-21Z" fill={done ? "#a5bc2a" : have ? "#c4db3b" : "#e3e9d2"} />
      </svg>
      <b className={`relative font-show text-[22px] ${have ? "text-[#15171e]" : "text-mute"}`}>{part}</b>
      {done && <svg viewBox="-50 -62 100 66" className="absolute -right-2 -top-2 h-7 w-9" dangerouslySetInnerHTML={{ __html: drawFlower("pink") }} />}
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
      className={`press tap inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-[15px] font-semibold transition-colors ${
        on ? "bg-co text-paper" : "bg-soft text-ink hover:bg-line"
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
  const items = byLevel.get(shown)!;
  const mine = all.filter((i) => i.pack);
  const total = mine.reduce((p, i) => add(p, i.progress), EMPTY);
  const activeCount = mine.filter((i) => active(i.meta.id)).length;
  const words = (i: Item) => i.meta.words || i.pack?.entries.length || 0;
  const levelInfo = LEVELS.find((l) => l.id === shown)!;
  const levelMine = items.filter((i) => i.pack);
  const next = items.find((i) => !i.pack && !lockOf(i));

  function toggle(id: string) {
    void updateSettings({ activePackIds: active(id) ? settings.activePackIds.filter((x) => x !== id) : [...settings.activePackIds, id] });
  }

  const status = catalog === null && all.length === 0 ? "Loading packs…" : all.length === 0 ? "The packs aren’t ready yet. They will show up here." : null;

  return (
    <PondPage
      title="Packs"
      note="Add a pack to get its words."
      line={(wide) => (wide ? 178 : 206)}
      height={(wide) => (wide ? 418 : 548)}
      scene={({ x, wide, room }) => (
        <div data-tour="pk-levels" role="tablist" aria-label="Level" className="absolute" style={wide ? { left: x(3), right: x(100) - x(97), top: 180, height: 200 } : { left: x(4), right: x(4) - x(0), top: 226, height: 286 }}>
          {LEVELS.map((l, i) => {
            const list = byLevel.get(l.id)!;
            const have = list.filter((k) => k.pack);
            const p = have.reduce((sum, k) => add(sum, k.progress), EMPTY);
            const share = pct(p.mastered, p.total);
            const on = shown === l.id;
            const flower = !have.length ? undefined : share >= 60 ? "pink" : "coral";
            const s = wide ? Math.min(1.45, room / 700) : 1.02;
            const top = (wide ? [106, 88, 112, 92] : [78, 78, 228, 228])[i] - 62 * s;
            const left = wide ? [11.7, 37.2, 62.8, 88.3][i] : [25, 75][i % 2];
            return (
              <button
                key={l.id}
                type="button"
                role="tab"
                aria-selected={on}
                disabled={!list.length}
                onClick={() => setLevel(l.id)}
                className="tap absolute flex -translate-x-1/2 flex-col items-center rounded-2xl outline-offset-4 focus-visible:outline-hl disabled:opacity-60"
                style={{ left: `${left}%`, top }}
              >
                <span className="pond-float block" style={{ animationDelay: `-${i}s` }}>
                  <Art art={on ? `<ellipse cx="0" cy="3" rx="70" ry="22" fill="none" stroke="#e9ff5e" stroke-width="3"/>${drawPad(flower, true)}` : `${drawPad(flower)}${flower ? "" : BUD}`} box={[-72, -62, 144, 90]} s={s} />
                </span>
                <span className="mt-1 flex items-baseline gap-2 whitespace-nowrap text-white">
                  <b className="font-show text-[28px] font-extrabold leading-none tracking-[-0.03em]">{l.name}</b>
                  <span className="text-[15px]">{!list.length ? (catalog === null ? "…" : "soon") : have.length ? `${share}%` : plural(list.length, "pack")}</span>
                </span>
                {on && <span data-perch="pad" className="absolute block h-px" style={{ right: wide ? 0 : -4, width: 78, top: 62 * s + 2 }} />}
              </button>
            );
          })}
        </div>
      )}
    >
      {status ? (
        <p className="text-[17px] text-mute">{status}</p>
      ) : (
        <section aria-label={`${levelInfo.name} packs`}>
          <div key={`head-${shown}`} className="pk-swap flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
            <div>
              <h2 className={POND_H2}>
                {levelInfo.name} <span className="font-medium text-mute">{levelInfo.label}</span>
              </h2>
              <p className="mt-1 text-[16px] text-mute">
                {plural(items.length, "pack")}, {items.reduce((n, i) => n + words(i), 0)} words.
                {levelMine.length ? ` You have ${plural(levelMine.length, "pack")}.` : ""}
              </p>
            </div>
            {next && (
              <Link href={`/packs/add?id=${encodeURIComponent(next.meta.id)}`} className="press flex min-h-[62px] items-center gap-3 rounded-2xl bg-hl py-2 pl-5 pr-6 text-[#15171e] transition-colors hover:bg-[#dcf53f] max-md:w-full">
                <Icon name="plus" size={22} />
                <span>
                  <b className="block font-show text-[19px] leading-tight">Add Part {next.part}</b>
                  <span className="text-[15px]">{words(next)} new words</span>
                </span>
              </Link>
            )}
          </div>

          <div className="relative mt-6 h-0" aria-hidden="true">
            {/* Mimo stands between the level's name and the button, not in front of them. */}
            <span data-perch className="absolute left-[34%] top-0 hidden h-px w-[20%] md:block" />
          </div>
          <ul key={`list-${shown}`} className="grid gap-x-12 lg:grid-cols-2">
            {items.map((i, n) => {
              const on = Boolean(i.pack) && active(i.meta.id);
              const title = `${levelInfo.name} · Part ${i.part}`;
              const lock = lockOf(i);
              const done = Boolean(i.pack) && i.progress.total > 0 && i.progress.mastered === i.progress.total;
              const href = i.pack ? `/packs/${encodeURIComponent(i.meta.id)}` : `/packs/add?id=${encodeURIComponent(i.meta.id)}`;
              const delay = Math.min(n, 10) * 45;
              return (
                <li key={i.meta.id} data-tour={n === 0 ? "pk-card" : undefined} className="pk-in border-t border-line py-2" style={{ animationDelay: `${delay}ms` }}>
                  <div className="flex min-h-[68px] items-center gap-3">
                    <Link href={href} className="tap group flex min-w-0 flex-1 items-center gap-4 rounded-xl">
                      <Leaf part={i.part} have={Boolean(i.pack)} done={done} />
                      <span className="min-w-0 flex-1">
                        <b className="block font-show text-[19px] leading-snug group-hover:underline">
                          <span className="sr-only">{levelInfo.name} · </span>Part {i.part}
                        </b>
                        <span className="block text-[15px] leading-snug text-mute">
                          {!i.pack ? `${words(i)} words` : done ? "All learned" : `${pct(i.progress.mastered, i.progress.total)}% learned`}
                        </span>
                        {i.pack && !done && <Bar p={i.progress} label={`${i.progress.mastered} learned, ${i.progress.learning} learning, ${i.progress.total} in total`} />}
                      </span>
                    </Link>
                    {lock && !i.pack ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-warnbg py-1 pl-1 pr-3 text-[15px] font-semibold text-warn">
                        <LockMark size={16} box="h-8 w-8 rounded-full" ring={false} delay={delay} /> Locked
                      </span>
                    ) : i.pack ? (
                      <StudyToggle on={on} title={title} onClick={() => toggle(i.meta.id)} />
                    ) : (
                      <Link href={href} className="press tap inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-[15px] font-semibold text-co hover:bg-co/10" aria-label={`Add ${title}`}>
                        <Icon name="plus" size={16} /> Add
                      </Link>
                    )}
                  </div>
                  {lock && <LockNote lock={lock} installed={Boolean(i.pack)} delay={delay + 120} />}
                </li>
              );
            })}
          </ul>
          <p className="mt-4 border-t border-line pt-4 text-[15px] text-mute">Turn a pack off to stop its new words. Its reviews go on.</p>
        </section>
      )}

      {mine.length > 0 && (
        <section data-tour="pk-summary" className="mt-10" aria-labelledby="pk-all">
          <h2 id="pk-all" className={POND_H2}>
            All your packs
          </h2>
          <p className="mt-1 text-[16px] text-mute">{plural(activeCount, "pack")} in your study. A word can have more than one meaning.</p>
          <dl data-perch className="mt-5 grid max-w-[620px] grid-cols-3 gap-4">
            {[
              { n: total.mastered, t: "meanings learned" },
              { n: total.learning, t: "learning now" },
              { n: total.total - total.mastered - total.learning, t: "still new" },
            ].map((d) => (
              <div key={d.t} className="flex flex-col-reverse justify-end">
                <dt className="mt-1 text-[15px] leading-snug text-mute">{d.t}</dt>
                <dd className="font-show text-[clamp(30px,8vw,40px)] font-extrabold leading-none tracking-[-0.03em] tabular-nums">{d.n}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {others.length > 0 && (
        <section className="mt-10">
          <h2 className={POND_H2}>{others.every((p) => p.id === MY_WORDS) ? "Your own list" : "Other packs on this device"}</h2>
          <ul className="mt-3 grid gap-x-12 lg:grid-cols-2">
            {others.map((p) => (
              <li key={p.id} className="flex min-h-[72px] items-center gap-3 border-t border-line py-2">
                <Link href={`/packs/${encodeURIComponent(p.id)}`} className="tap group min-w-0 flex-1 rounded-xl py-1">
                  <b className="block truncate font-show text-[19px] leading-snug group-hover:underline">{p.name}</b>
                  <span className="text-[15px] text-mute">{plural(p.entries.length, "word")}</span>
                </Link>
                <StudyToggle on={active(p.id)} title={p.name} onClick={() => toggle(p.id)} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </PondPage>
  );
}
