"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ClozePassage } from "@/app/components/det/ClozePassage";
import type { DetItem } from "@/lib/content/sample";
import { extractGaps, isClozeAnswerCorrect, parseClozePassage } from "@/lib/detCloze";
import { cardKey } from "@/lib/engine/types";
import { useLearner } from "@/lib/store/LearnerProvider";
import { addDetAnswer } from "@/lib/store/local";
import { RunHeader } from "../../ui/RunHeader";

/**
 * One Read and Complete round. `practice` rounds count toward the learner's
 * cards and history; example rounds are only for trying the format.
 */
export function ReadCompleteRun({ items, practice, title = "Read and Complete" }: { items: DetItem[]; practice: boolean; title?: string }) {
  const { senses, cards, record } = useLearner();
  const [i, setI] = useState(0);
  const [values, setValues] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState({ correct: 0, total: 0 });

  // Words in the passage that the learner is studying, by form.
  const formIndex = useMemo(() => {
    const map = new Map<string, string>();
    for (const { entry, sense } of senses.values()) for (const f of [entry.lemma, ...sense.forms]) map.set(f.toLowerCase(), sense.id);
    return map;
  }, [senses]);

  const item = items[i];

  if (!item)
    return (
      <div className="mx-auto flex min-h-[100dvh] max-w-[560px] flex-col justify-center gap-4 px-5 pop">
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
      const right = isClozeAnswerCorrect(filled, g.missing);
      if (right) ok++;
      if (!practice) continue;
      // A gap that is a word the learner studies counts for its context card, if open.
      const senseId = formIndex.get(g.answer.toLowerCase());
      if (senseId && cards.has(cardKey(senseId, "context"))) {
        await record({ senseId, facet: "context", grade: right ? 3 : 1, correct: right, answer: g.answer.slice(0, g.shown) + filled, ms: 0 });
      }
    }
    if (practice) await addDetAnswer({ id: crypto.randomUUID(), itemId: item.id, kind: "read_complete", correct: ok, total: gaps.length, at: new Date().toISOString() });
    setScore((s) => ({ correct: s.correct + ok, total: s.total + gaps.length }));
    setChecked(true);
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-[720px] flex-col px-4 pb-6 pt-3 md:pt-8">
      <RunHeader index={i} total={items.length} title={title} />
      <div className="mt-6 flex-1 pop" key={item.id}>
        {item.cefr && <span className="chip mb-2 inline-block">{item.cefr}</span>}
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
