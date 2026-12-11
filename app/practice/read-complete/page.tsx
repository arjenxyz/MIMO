"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { ClozePassage } from "@/app/components/det/ClozePassage";
import type { DetItem } from "@/lib/content/sample";
import { extractGaps, parseClozePassage } from "@/lib/detCloze";
import { cardKey } from "@/lib/engine/types";
import { useLearner } from "@/lib/store/LearnerProvider";
import { addDetAnswer } from "@/lib/store/local";
import * as remote from "@/lib/store/remote";
import { Loading } from "../../ui/Loading";
import { RunHeader } from "../../ui/RunHeader";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <ReadComplete />
    </Suspense>
  );
}

function ReadComplete() {
  const params = useSearchParams();
  const { senses, cards, record } = useLearner();
  const [items, setItems] = useState<DetItem[] | null>(null);
  const [i, setI] = useState(0);
  const [values, setValues] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState({ correct: 0, total: 0 });

  useEffect(() => {
    remote
      .detItems("read_complete")
      .then((rows) => {
        const latest = rows[0]?.setDate ?? null;
        setItems(params.get("set") === "today" ? rows.filter((r) => r.setDate === latest).slice(0, 4) : rows.slice(0, 10));
      })
      .catch(() => setItems([]));
  }, [params]);

  // Words in the passage that the learner is studying, by form.
  const formIndex = useMemo(() => {
    const map = new Map<string, string>();
    for (const { entry, sense } of senses.values()) for (const f of [entry.lemma, ...sense.forms]) map.set(f.toLowerCase(), sense.id);
    return map;
  }, [senses]);

  if (!items) return <Loading />;
  const item = items[i];

  if (!item)
    return (
      <div className="mx-auto flex min-h-[100dvh] max-w-[560px] flex-col justify-center gap-4 px-5">
        <h1 className="headword text-[34px]">{score.total ? "Set bitti." : "Şu an pasaj yok."}</h1>
        {score.total > 0 && <p className="text-[18px]">{score.total} boşluğun {score.correct} tanesini doğru doldurdun.</p>}
        <Link href="/practice" className="btn btn-primary">Pratiğe dön</Link>
      </div>
    );

  const gaps = extractGaps(parseClozePassage(item.body, item.answers.join("|")));

  async function check() {
    let ok = 0;
    for (const g of gaps) {
      const filled = (values[g.id] || "").replace(/·/g, "");
      const right = filled.toLowerCase() === g.missing.toLowerCase();
      if (right) ok++;
      // A gap that is a word the learner studies counts for its context card, if open.
      const senseId = formIndex.get(g.answer.toLowerCase());
      if (senseId && cards.has(cardKey(senseId, "context"))) {
        await record({ senseId, facet: "context", grade: right ? 3 : 1, correct: right, answer: g.answer.slice(0, g.shown) + filled, ms: 0 });
      }
    }
    await addDetAnswer({ id: crypto.randomUUID(), itemId: item.id, kind: "read_complete", correct: ok, total: gaps.length, at: new Date().toISOString() });
    setScore((s) => ({ correct: s.correct + ok, total: s.total + gaps.length }));
    setChecked(true);
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-[720px] flex-col px-4 pb-6 pt-3 md:pt-8">
      <RunHeader index={i} total={items.length} title="Read and Complete" />
      <div className="mt-6 flex-1" key={item.id}>
        {item.title && <h1 className="headword mb-3 text-[24px]">{item.title}</h1>}
        <p className="mb-4 text-[15px] text-mute">Eksik harfleri yazarak pasajı tamamla.</p>
        <ClozePassage questionText={item.body} values={values} onChange={(id, v) => setValues((s) => ({ ...s, [id]: v }))} disabled={checked} showResults={checked} />
      </div>
      <div className="pt-6">
        {checked ? (
          <button type="button" className="btn btn-primary w-full" onClick={() => { setValues({}); setChecked(false); setI(i + 1); }}>Devam</button>
        ) : (
          <button type="button" className="btn btn-primary w-full" onClick={() => void check()}>Kontrol et</button>
        )}
      </div>
    </div>
  );
}
