"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ClozePassage } from "@/app/components/det/ClozePassage";
import type { DetItem } from "@/lib/content/sample";
import { extractGaps, isClozeAnswerCorrect, parseClozePassage } from "@/lib/detCloze";
import { cardKey } from "@/lib/engine/types";
import { useLearner } from "@/lib/store/LearnerProvider";
import { addDetAnswer } from "@/lib/store/local";
import { markReadingDone } from "@/lib/store/remote";
import { clearDraft, isInt, isObj, isStr, loadDraft, saveDraft } from "@/lib/store/draft";

type RunDraft = { i: number; values: Record<string, string>; checked: boolean; score: { correct: number; total: number } };

function isRunDraft(x: unknown): x is RunDraft {
  return (
    isObj(x) &&
    isInt(x.i) &&
    isObj(x.values) &&
    Object.values(x.values).every((v) => isStr(v) && v.length <= 100) &&
    typeof x.checked === "boolean" &&
    isObj(x.score) &&
    isInt(x.score.correct) &&
    isInt(x.score.total)
  );
}
import { Loading } from "../../ui/Loading";
import { RunHead, RunWater } from "../../ui/RunHead";
import { PondEnd } from "@/app/ui/pond/PondScene";

/**
 * One Read and Complete round. `practice` rounds count toward the learner's
 * cards and history; example rounds are only for trying the format.
 */
type Props = { items: DetItem[]; practice: boolean; title?: string };

export function ReadCompleteRun(props: Props) {
  // The saved place belongs to this device's data; wait until it is known.
  const { deviceId } = useLearner();
  return deviceId ? <Run {...props} deviceId={deviceId} /> : <Loading />;
}

function Run({ items, practice, title = "Read and Complete", deviceId }: Props & { deviceId: string }) {
  const { senses, cards, record } = useLearner();
  // The set's place (passage, letters typed, checked or not) is kept for this tab.
  const draftName = `det-rc:${practice ? "p" : "x"}`;
  const draftKey = items.map((it) => it.id).join(",");
  const [saved] = useState(() => loadDraft(draftName, draftKey, deviceId, isRunDraft)?.data ?? null);
  const [i, setI] = useState(saved && saved.i <= items.length ? saved.i : 0);
  const [values, setValues] = useState<Record<string, string>>(saved?.values ?? {});
  const [checked, setChecked] = useState(saved?.checked ?? false);
  const [score, setScore] = useState(saved?.score ?? { correct: 0, total: 0 });

  useEffect(() => {
    if (i >= items.length) clearDraft(draftName);
    else saveDraft(draftName, draftKey, deviceId, { i, values, checked, score } satisfies RunDraft);
  }, [i, values, checked, score, items.length, draftName, draftKey, deviceId]);

  // Words in the passage that the learner is studying, by form.
  const formIndex = useMemo(() => {
    const map = new Map<string, string>();
    for (const { entry, sense } of senses.values()) for (const f of [entry.lemma, ...sense.forms]) map.set(f.toLowerCase(), sense.id);
    return map;
  }, [senses]);

  const item = items[i];

  if (!item)
    return (
      <PondEnd
        title={score.total ? "Set done!" : "No passages right now"}
        note={score.total ? `You filled ${score.correct} of ${score.total} gaps right.` : "Come back a little later."}
        act={score.total ? "hop" : "stand"}
      >
        <Link href="/practice" className="btn btn-primary press min-h-[56px] text-[18px]">Back to Practice</Link>
      </PondEnd>
    );

  const gaps = extractGaps(parseClozePassage(item.body, item.answers.join("|")));

  async function check() {
    if (checked) return;
    let ok = 0;
    const saves: Promise<unknown>[] = [];
    for (const g of gaps) {
      const filled = (values[g.id] || "").replace(/·/g, "");
      const right = isClozeAnswerCorrect(filled, g.missing);
      if (right) ok++;
      if (!practice) continue;
      // A gap that is a word the learner studies counts for its context card, if open.
      const senseId = formIndex.get(g.answer.toLowerCase());
      if (senseId && cards.has(cardKey(senseId, "context"))) {
        saves.push(record({ senseId, facet: "context", grade: right ? 3 : 1, correct: right, answer: g.answer.slice(0, g.shown) + filled, ms: 0 }));
      }
    }
    if (practice) saves.push(addDetAnswer({ id: crypto.randomUUID(), itemId: item.id, kind: "read_complete", correct: ok, total: gaps.length, at: new Date().toISOString() }));
    // Signed in: the passage counts as finished on every device, so the reading flow skips it.
    if (practice) saves.push(markReadingDone(item.id, ok, gaps.length).catch(() => undefined));
    // The screen moves on at once, so a reload now cannot send the same passage twice;
    // the answers above are already on their way and a reload waits for them.
    setScore((s) => ({ correct: s.correct + ok, total: s.total + gaps.length }));
    setChecked(true);
    await Promise.allSettled(saves);
  }

  return (
    <div className="isolate mx-auto flex min-h-[100dvh] max-w-[720px] flex-col px-4 pb-6 pt-3 md:pt-[max(2rem,7vh)]">
      <RunWater />
      <RunHead href="/practice" leave="Leave" share={(i + (checked ? 1 : 0)) / items.length} count={`${Math.min(i + 1, items.length)} / ${items.length}`} title={title} />
      <div className="mt-6 flex-1 pop md:flex-none" key={item.id}>
        {item.cefr && <span className="chip mb-2 inline-block">{item.cefr}</span>}
        {item.title && <h1 className="headword mb-3 text-[24px]">{item.title}</h1>}
        <p className="mb-4 text-[15px] text-mute">Complete the passage by typing the missing letters.</p>
        <ClozePassage questionText={item.body} values={values} onChange={(id, v) => setValues((s) => ({ ...s, [id]: v }))} disabled={checked} showResults={checked} />
      </div>
      <div className="pt-6">
        {checked ? (
          <button type="button" className="btn btn-primary w-full" onClick={() => { setValues({}); setChecked(false); setI(i + 1); }}>Next</button>
        ) : (
          <button type="button" className="btn btn-primary w-full" onClick={() => void check()}>Check</button>
        )}
      </div>
    </div>
  );
}
