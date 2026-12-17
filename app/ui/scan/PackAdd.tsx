"use client";

import { useMemo, useState, type ReactNode } from "react";
import type { Pack } from "@/lib/content/types";
import { makeAssessmentReview, screeningAnswer } from "@/lib/engine/assessment";
import { useLearner } from "@/lib/store/LearnerProvider";
import { packTitle } from "@/app/drill/source";
import { PackPreview } from "./PackPreview";
import { PackScan } from "./PackScan";
import { ScanSummary } from "./ScanSummary";
import { wordsToScan, type ScanAnswers } from "./shared";

export type AddStage = "preview" | "scan" | "summary";

/**
 * Every new pack goes the same way: look at its words, say which you know,
 * then add it. Words you know are checked later instead of taught.
 */
export function PackAdd({
  pack,
  onStage,
  extra,
  commitLabel = "Add pack",
  onAdded,
}: {
  pack: Pack;
  onStage?: (s: AddStage) => void;
  /** Shown on the last screen above the button, e.g. the daily count. */
  extra?: ReactNode;
  commitLabel?: string;
  onAdded: () => Promise<void> | void;
}) {
  const { cards, assessment, addPack, recordMany, deviceId } = useLearner();
  const [stage, setStageRaw] = useState<AddStage>("preview");
  const [answers, setAnswers] = useState<ScanAnswers>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // Fixed when the pack is opened, so answering does not shrink the list.
  const words = useMemo(() => wordsToScan(pack, cards, assessment), [pack]); // eslint-disable-line react-hooks/exhaustive-deps

  function setStage(s: AddStage) {
    setStageRaw(s);
    onStage?.(s);
    window.scrollTo({ top: 0 });
  }

  async function commit() {
    setBusy(true);
    setErr(null);
    try {
      await addPack({ ...pack, mine: false }, true);
      const events = Object.entries(answers).map(([senseId, choice]) =>
        makeAssessmentReview(senseId, "recognize", screeningAnswer(choice), deviceId)
      );
      if (events.length) await recordMany(events);
      await onAdded();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "The pack couldn't be added. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (stage === "preview")
    return (
      <PackPreview
        pack={pack}
        action={words.length ? "Choose this pack" : commitLabel}
        note={
          words.length
            ? `Next, we'll ask about its ${words.length} words one by one.`
            : "You're already studying the words in this pack, so there's nothing to check."
        }
        busy={busy}
        onAction={() => (words.length ? setStage("scan") : void commit())}
      />
    );

  if (stage === "scan")
    return (
      <PackScan
        title={packTitle(pack)}
        words={words}
        initial={answers}
        onDone={(a) => {
          setAnswers(a);
          setStage("summary");
        }}
      />
    );

  return (
    <section className="flex flex-col gap-5">
      <div>
        <p className="label">{packTitle(pack)}</p>
        <h1 className="headword mt-1 text-[30px] leading-tight">All words checked</h1>
        <p className="mt-1 text-mute">Here&apos;s how your words go from here.</p>
      </div>
      <ScanSummary answers={answers} total={words.length} />
      {extra}
      {err && <p className="text-bad" role="alert">{err}</p>}
      <div className="flex flex-col gap-2">
        <button type="button" className="btn btn-primary w-full" disabled={busy} onClick={() => void commit()}>
          {busy ? "Adding…" : commitLabel}
        </button>
        <button type="button" className="tap min-h-[44px] text-[15px] text-mute underline" disabled={busy} onClick={() => setStage("scan")}>
          Change my answers
        </button>
      </div>
    </section>
  );
}
