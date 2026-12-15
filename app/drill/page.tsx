"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { useLearner } from "@/lib/store/LearnerProvider";
import { Icon } from "../ui/Icon";
import { Loading } from "../ui/Loading";
import { oxford, packTitle, quickReviewHref, ROUND, seenSenses, sourcePacks, sourceSenses } from "./source";

export default function DrillPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Start />
    </Suspense>
  );
}

/** Fast review: one button. The pack row is there only for someone who wants one pack. */
function Start() {
  const params = useSearchParams();
  const router = useRouter();
  const { ready, packs, cards, settings } = useLearner();
  const [pack, setPack] = useState(params.get("pack") ?? "");

  const seen = useMemo(() => seenSenses(cards), [cards]);
  const choices = useMemo(() => {
    if (!ready) return [];
    return sourcePacks("active", packs, settings.activePackIds)
      .map((p) => ({ id: p.id, title: packTitle(p), n: sourceSenses([p], seen).length }))
      .filter((p) => p.n > 0 || p.id === pack)
      .sort((a, b) => {
        const x = oxford(a.id), y = oxford(b.id);
        return x && y ? x.level.localeCompare(y.level) || x.part - y.part : a.title.localeCompare(b.title, "tr");
      });
  }, [ready, packs, settings.activePackIds, seen, pack]);

  if (!ready) return <Loading />;

  const count = pack
    ? sourceSenses(sourcePacks(`pack:${pack}`, packs, settings.activePackIds), seen).length
    : sourceSenses(sourcePacks("active", packs, settings.activePackIds), seen).length;
  const questions = Math.min(ROUND, count);

  return (
    <div className="flex flex-col gap-6 pop">
      <h1 className="headword text-[34px]">Hızlı tekrar</h1>

      {count === 0 && !pack ? (
        <section className="card flex flex-col gap-3 p-5">
          <p className="font-semibold">Henüz tekrar edecek kelimen yok.</p>
          <p className="text-[15px] text-mute">Paketlerinden birkaç kelime öğrendiğinde burada hızlıca tekrar edebilirsin.</p>
          <Link href="/study" className="btn btn-primary self-start">Kelime öğren</Link>
        </section>
      ) : (
        <>
          <section className="rounded-2xl bg-co p-5 text-white dark:text-paper">
            <p className="text-[15px] opacity-90">Gördüğün {count} kelimeden, en zorlandıkların önce.</p>
            <button
              type="button"
              className="btn btn-hl mt-4 w-full text-[17px]"
              disabled={questions === 0}
              onClick={() => router.push(quickReviewHref(pack || undefined))}
            >
              <Icon name="bolt" size={20} /> {questions === 0 ? "Bu pakette gördüğün kelime yok" : `Başla · ${questions} soru`}
            </button>
          </section>

          {choices.length > 1 || pack ? (
            <label className="flex items-center justify-between gap-3 px-1">
              <span className="text-[15px] text-mute">Paket</span>
              <select className="input w-auto max-w-[60%] min-h-[44px]" value={pack} onChange={(e) => setPack(e.target.value)}>
                <option value="">Hepsi</option>
                {choices.map((c) => (
                  <option key={c.id} value={c.id}>{c.title} · {c.n}</option>
                ))}
              </select>
            </label>
          ) : null}
        </>
      )}
    </div>
  );
}
