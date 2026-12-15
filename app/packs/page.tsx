"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Pack, PackMeta } from "@/lib/content/types";
import { senseLevel } from "@/lib/engine/facets";
import { useLearner } from "@/lib/store/LearnerProvider";
import * as remote from "@/lib/store/remote";
import { Icon } from "../ui/Icon";
import { Loading } from "../ui/Loading";

const LEVELS = [
  { id: "a1", name: "A1", label: "Başlangıç" },
  { id: "a2", name: "A2", label: "Temel" },
  { id: "b1", name: "B1", label: "Orta" },
  { id: "b2", name: "B2", label: "Orta üstü" },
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
      className={`tap relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? "bg-co" : "bg-line"}`}
    >
      <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow-sm transition-all ${on ? "left-6" : "left-1"}`} />
    </button>
  );
}

export default function PacksPage() {
  const { ready, packs, settings, cards, addPack, updateSettings } = useLearner();
  const [catalog, setCatalog] = useState<PackMeta[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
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

  async function install(list: Item[]) {
    const todo = list.filter((i) => !i.pack);
    if (!todo.length) return;
    setMsg(null);
    setBusy(todo.length > 1 ? `level:${shown}` : todo[0].meta.id);
    try {
      for (const i of todo) await addPack({ ...(await remote.downloadPack(i.meta)), mine: false }, true);
      setMsg({ ok: true, text: todo.length > 1 ? `${todo.length} paket eklendi ve çalışmaya dahil edildi.` : "Paket eklendi ve çalışmaya dahil edildi." });
    } catch {
      setMsg({ ok: false, text: "Paket indirilemedi. Bağlantını kontrol edip tekrar dene." });
    } finally {
      setBusy(null);
    }
  }

  const levelInfo = LEVELS.find((l) => l.id === shown)!;
  const levelProgress = items.filter((i) => i.pack).reduce((p, i) => add(p, i.progress), EMPTY);
  const missing = items.filter((i) => !i.pack).length;

  return (
    <div className="flex flex-col gap-6 pop">
      <header className="flex flex-col gap-1">
        <h1 className="headword text-[34px]">Paketler</h1>
        <p className="text-mute">Oxford 3000: İngilizcenin en önemli 3000 kelimesi, A1&apos;den B2&apos;ye.</p>
      </header>

      {packs.length > 0 && (
        <Link href="/drill" className="tap card flex min-h-[64px] items-center gap-3 px-4 hover:border-co">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-co text-white dark:text-paper">
            <Icon name="bolt" size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Hızlı tekrar</span>
            <span className="block text-[14px] text-mute">Öğretmeden art arda soru · ödev için</span>
          </span>
          <Icon name="arrow" className="shrink-0 text-co" />
        </Link>
      )}

      {all.some((i) => i.pack) && (
        <section className="card flex flex-col gap-3 p-5">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-semibold">Toplam ilerleme</p>
            <p className="text-[15px] text-mute">{activeCount} paket çalışmada</p>
          </div>
          <Bar p={total} label={`${total.mastered} kalıcı, ${total.learning} öğreniliyor, toplam ${total.total}`} />
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[14px] text-mute">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-co" aria-hidden />{total.mastered} kalıcı</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-co/40" aria-hidden />{total.learning} öğreniliyor</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-line" aria-hidden />{Math.max(0, total.total - total.mastered - total.learning)} yeni anlam</span>
          </div>
        </section>
      )}

      {msg && <p className={`rounded-xl px-4 py-3 ${msg.ok ? "bg-okbg text-ok" : "bg-badbg text-bad"}`} role="status">{msg.text}</p>}

      {catalog === null && all.length === 0 ? (
        <p className="text-mute">Paketler yükleniyor…</p>
      ) : all.length === 0 ? (
        <p className="text-mute">Oxford paketleri henüz hazır değil. Kelimeler sözlüğe eklendikçe burada görünecek.</p>
      ) : (
        <section className="flex flex-col gap-4">
          <div role="tablist" aria-label="Düzey" className="grid grid-cols-4 gap-1 rounded-2xl bg-soft p-1">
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
                  <span className="text-[12px]">{!list.length ? "yakında" : mine.length ? `%${pct(p.mastered, p.total)}` : `${list.length} paket`}</span>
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
                {items.length} paket · {items.reduce((n, i) => n + words(i), 0)} kelime{levelProgress.total ? ` · %${pct(levelProgress.mastered, levelProgress.total)} kalıcı` : ""}
              </p>
            </div>
            {missing > 0 && (
              <button type="button" className="btn btn-ghost min-h-[44px] px-4 text-[15px]" disabled={busy !== null} onClick={() => void install(items)}>
                {busy === `level:${shown}` ? "Ekleniyor…" : missing === items.length ? `${levelInfo.name} paketlerini ekle` : `Kalan ${missing} paketi ekle`}
              </button>
            )}
          </div>

          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {items.map((i) => {
              const on = Boolean(i.pack) && active(i.meta.id);
              const title = `${levelInfo.name} · Bölüm ${i.part}`;
              const body = (
                <>
                  <p className="font-semibold">{title}</p>
                  <p className="text-[14px] text-mute">
                    {words(i)} kelime
                    {i.pack ? ` · %${pct(i.progress.mastered, i.progress.total)} kalıcı` : ""}
                  </p>
                </>
              );
              return (
                <li key={i.meta.id} className={`card flex flex-col gap-3 p-4 ${on ? "border-co/40" : ""}`}>
                  <div className="flex items-center gap-3">
                    {i.pack ? (
                      <Link href={`/packs/${encodeURIComponent(i.meta.id)}`} className="tap min-w-0 flex-1">
                        {body}
                      </Link>
                    ) : (
                      <div className="min-w-0 flex-1">{body}</div>
                    )}
                    {i.pack ? (
                      <Switch on={on} label={`${title} çalışmaya dahil`} onClick={() => toggle(i.meta.id)} />
                    ) : (
                      <button
                        type="button"
                        className="btn btn-ghost min-h-[40px] shrink-0 px-4 text-[15px]"
                        disabled={busy !== null}
                        onClick={() => void install([i])}
                      >
                        {busy === i.meta.id ? "Ekleniyor…" : "Ekle"}
                      </button>
                    )}
                  </div>
                  {i.pack && (
                    <Bar p={i.progress} label={`${i.progress.mastered} kalıcı, ${i.progress.learning} öğreniliyor, toplam ${i.progress.total}`} />
                  )}
                </li>
              );
            })}
          </ul>
          <p className="text-[13px] text-mute">Anahtarı kapalı paketlerden yeni kelime gelmez, tekrarları devam eder.</p>
        </section>
      )}

      {others.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="label">Cihazındaki diğer paketler</h2>
          <ul className="flex flex-col gap-2">
            {others.map((p) => (
              <li key={p.id} className="card flex items-center gap-3 px-4 py-3">
                <Link href={`/packs/${encodeURIComponent(p.id)}`} className="tap min-w-0 flex-1 py-1">
                  <p className="truncate font-semibold">{p.name}</p>
                  <p className="text-[14px] text-mute">{p.entries.length} kelime</p>
                </Link>
                <Switch on={active(p.id)} label={`${p.name} çalışmaya dahil`} onClick={() => toggle(p.id)} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
