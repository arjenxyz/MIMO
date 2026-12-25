"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { DetItem } from "@/lib/content/sample";
import { normalize } from "@/lib/engine/grade";
import { addDetAnswer } from "@/lib/store/local";
import { clearDraft, isInt, isObj, isStr, loadDraft, saveDraft } from "@/lib/store/draft";
import { useLearner } from "@/lib/store/LearnerProvider";
import * as remote from "@/lib/store/remote";
import { speak } from "@/lib/speak";
import { Loading } from "../../ui/Loading";
import { RunHead, RunWater } from "../../ui/RunHead";
import { SpeakButton } from "../../ui/SpeakButton";
import { usePracticeAccess } from "../access";
import { NO_FILL } from "@/lib/noFill";
import { PondEnd } from "@/app/ui/pond/PondScene";

function compare(input: string, target: string) {
  const want = normalize(target).split(" ");
  const got = normalize(input).split(" ");
  return want.map((w, i) => ({ word: target.split(/\s+/)[i] ?? w, ok: got[i] === w }));
}

// The set's place (sentence, what is typed, checked or not) is kept for this tab.
const DRAFT = "det-lt";
type Result = { word: string; ok: boolean }[];
type LtDraft = { i: number; input: string; result: Result | null; score: { correct: number; total: number } };

function isLtDraft(x: unknown): x is LtDraft {
  return (
    isObj(x) &&
    isInt(x.i) &&
    isStr(x.input) &&
    x.input.length <= 1000 &&
    (x.result === null || (Array.isArray(x.result) && x.result.every((w) => isObj(w) && isStr(w.word) && typeof w.ok === "boolean"))) &&
    isObj(x.score) &&
    isInt(x.score.correct) &&
    isInt(x.score.total)
  );
}

export default function ListenTypePage() {
  const router = useRouter();
  const { access } = usePracticeAccess();
  const allowed = access === "open" || access === "developer";
  const [items, setItems] = useState<DetItem[] | null>(null);
  const [i, setI] = useState(0);
  const [input, setInput] = useState("");
  const [result, setResult] = useState<{ word: string; ok: boolean }[] | null>(null);
  const [score, setScore] = useState({ correct: 0, total: 0 });
  const { deviceId } = useLearner();
  const [resumed, setResumed] = useState(false);
  const draftKey = items?.map((it) => it.id).join(",") ?? "";

  useEffect(() => {
    if (!items || !deviceId || resumed) return;
    const saved = loadDraft(DRAFT, draftKey, deviceId, isLtDraft)?.data;
    if (saved && saved.i <= items.length) {
      setI(saved.i);
      setInput(saved.input);
      setResult(saved.result);
      setScore(saved.score);
    }
    setResumed(true);
  }, [items, deviceId, resumed, draftKey]);

  useEffect(() => {
    if (!items || !resumed) return;
    if (i >= items.length) clearDraft(DRAFT);
    else saveDraft(DRAFT, draftKey, deviceId, { i, input, result, score } satisfies LtDraft);
  }, [items, resumed, i, input, result, score, draftKey, deviceId]);

  useEffect(() => {
    if (access === "locked") router.replace("/practice");
  }, [access, router]);

  useEffect(() => {
    if (!allowed) return;
    remote.detItems("listen_type").then((r) => setItems(r.slice(0, 10))).catch(() => setItems([]));
  }, [allowed]);

  if (!allowed || !items || !resumed) return <Loading />;
  const item = items[i];

  if (!item)
    return (
      <PondEnd
        title={score.total ? "Done!" : "No sentences right now"}
        note={score.total ? `You typed ${score.correct} of ${score.total} words right.` : "Come back a little later."}
        act={score.total ? "hop" : "stand"}
      >
        <Link href="/practice" className="btn btn-primary press min-h-[56px] text-[18px]">Back to Practice</Link>
      </PondEnd>
    );

  async function check() {
    if (result) return;
    const r = compare(input, item.body);
    setResult(r);
    const ok = r.filter((x) => x.ok).length;
    setScore((s) => ({ correct: s.correct + ok, total: s.total + r.length }));
    await addDetAnswer({ id: crypto.randomUUID(), itemId: item.id, kind: "listen_type", correct: ok, total: r.length, at: new Date().toISOString() });
  }

  return (
    <div className="isolate mx-auto flex min-h-[100dvh] max-w-[640px] flex-col px-4 pb-6 pt-3 md:pt-[max(2rem,7vh)]">
      <RunWater />
      <RunHead href="/practice" leave="Leave" share={(i + (result ? 1 : 0)) / items.length} count={`${Math.min(i + 1, items.length)} / ${items.length}`} title="Listen and Type" happy={!!result && result.every((w) => w.ok)} />
      <h1 className="sr-only">Type the sentence you hear</h1>
      <form autoComplete="off"
        key={item.id}
        className="mt-8 flex flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          if (result) { setI(i + 1); setInput(""); setResult(null); }
          else if (input.trim()) void check();
        }}
      >
        <div className="flex flex-col items-center gap-3">
          <SpeakButton text={item.body} big label="Listen to the sentence" />
          <button type="button" className="tap text-[14px] text-mute underline" onClick={() => void speak(item.body, 0.7)}>Listen slowly</button>
        </div>
        <label htmlFor="lt" className="label mt-8">The sentence you hear</label>
        <textarea {...NO_FILL} id="lt" rows={3} className="input mt-2 py-3 text-[18px]" value={input} onChange={(e) => setInput(e.target.value)} readOnly={!!result} autoCapitalize="sentences" autoCorrect="off" spellCheck={false} />
        {result && (
          <p className="mt-4 rounded-2xl bg-soft px-4 py-3 text-[18px] leading-relaxed pop">
            {result.map((w, k) => (
              <span key={k} className={w.ok ? "" : "mark"}>{w.word} </span>
            ))}
          </p>
        )}
        <div className="mt-auto pt-6 md:mt-0 md:pt-8">
          <button type="submit" className="btn btn-primary w-full" disabled={!result && !input.trim()}>{result ? "Next" : "Check"}</button>
        </div>
      </form>
    </div>
  );
}
