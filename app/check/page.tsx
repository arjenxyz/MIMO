"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { POS_LABEL } from "@/lib/content/types";
import { gradeTyped, type GradeResult } from "@/lib/engine/grade";
import { createScheduler } from "@/lib/engine/scheduler";
import { cardKey } from "@/lib/engine/types";
import { useLearner } from "@/lib/store/LearnerProvider";
import { CHECK_MIN_WORDS, CHECK_SIZE, saveCheck, type CheckResult } from "@/lib/store/checks";
import { NO_FILL } from "@/lib/noFill";
import { Icon } from "../ui/Icon";
import { Loading } from "../ui/Loading";
import { Marker } from "../ui/Scribble";

const PROMPT = "mt-3 rounded-[24px] border-2 border-ink bg-paper p-5 shadow-[4px_5px_0_0_rgb(var(--ink)/0.9)]";

type Item = { senseId: string; lemma: string; tr: string; pos: string; predicted: number };

/**
 * The monthly check: thirty words you have studied, each written from its Turkish meaning.
 * It measures how many you really know. It is not saved as study, so it never moves a review.
 */
export default function CheckPage() {
  const { ready, cards, senses } = useLearner();
  const [items, setItems] = useState<Item[] | null>(null);
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState("");
  const [answers, setAnswers] = useState<GradeResult[]>([]);
  const [shown, setShown] = useState<GradeResult | null>(null);
  const [result, setResult] = useState<CheckResult | null>(null);
  const box = useRef<HTMLInputElement>(null);

  const started = useMemo(() => {
    const words = new Set<string>();
    for (const c of cards.values()) {
      const lemma = senses.get(c.senseId)?.entry.lemma;
      if (lemma) words.add(lemma);
    }
    return words.size;
  }, [cards, senses]);

  useEffect(() => {
    if (!ready || items) return;
    const now = new Date();
    const scheduler = createScheduler();
    const seen = new Set<string>();
    const pool: Item[] = [];
    for (const c of cards.values()) {
      if (c.facet !== "recognize" || seen.has(c.senseId)) continue;
      const info = senses.get(c.senseId);
      if (!info) continue;
      seen.add(c.senseId);
      const recall = cards.get(cardKey(c.senseId, "recall"));
      const card = recall ?? c;
      pool.push({
        senseId: c.senseId,
        lemma: info.entry.lemma,
        tr: info.sense.tr,
        pos: info.entry.pos,
        predicted: scheduler.get_retrievability(card.card, now, false) as number,
      });
    }
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const lemmas = new Set<string>();
    setItems(pool.filter((p) => !lemmas.has(p.lemma) && lemmas.add(p.lemma)).slice(0, CHECK_SIZE));
  }, [ready, cards, senses, items]);

  // The first letter is already in the box, so the learner just goes on typing.
  const word = items?.[index]?.lemma ?? "";
  const lead = word.length > 1 ? word.charAt(0) : "";
  useEffect(() => {
    setInput(lead);
  }, [index, lead]);
  useEffect(() => {
    if (shown) return;
    const el = box.current;
    el?.focus();
    requestAnimationFrame(() => el?.setSelectionRange(el.value.length, el.value.length));
  }, [index, shown, lead]);

  if (!ready || !items) return <Loading />;

  if (items.length < Math.min(CHECK_MIN_WORDS, CHECK_SIZE))
    return (
      <Frame>
        <p className="tb-hand">not yet</p>
        <h1 className="headword mt-2 text-[34px] leading-tight">Learn a few more words first</h1>
        <p className="mt-3 text-mute">
          The check asks words you have studied. It opens once you have started {CHECK_MIN_WORDS} words. You have {started} now.
        </p>
        <Link href="/" className="btn btn-primary mt-6 w-full">
          Back to Today
        </Link>
      </Frame>
    );

  if (result) {
    const pct = Math.round((result.right / result.asked) * 100);
    const expected = Math.round(result.predicted * 100);
    return (
      <Frame>
        <p className="tb-hand">your check</p>
        <h1 className="headword mt-2 text-[40px] leading-tight">
          <Marker>
            {result.right} of {result.asked}
          </Marker>
        </h1>
        <p className="mt-4 text-[17px]">
          You wrote {pct}% of the words right. So of the {result.started} words you have started, you know about{" "}
          <b>{Math.round((result.started * result.right) / result.asked)}</b> well enough to write them.
        </p>
        <p className="mt-3 text-mute">
          MIMO expected about {expected}%.{" "}
          {pct >= expected - 5 ? "Your reviews are working as planned." : "That is lower than planned, so your words may need more reviews. Fewer new words a day can help."}
        </p>
        <ol className="mt-5 flex flex-col gap-1.5 text-[15px]">
          {items.map((it, i) => (
            <li key={it.senseId} className="flex items-baseline gap-2">
              <span className={answers[i]?.correct ? "text-ok" : "text-bad"} aria-label={answers[i]?.correct ? "right" : "wrong"}>
                {answers[i]?.correct ? "✓" : "✕"}
              </span>
              <span className="font-semibold">{it.lemma}</span>
              <span lang="tr" className="text-mute">
                {it.tr}
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-5 text-[14px] text-mute">This check does not change your reviews. The next one is in a month.</p>
        <Link href="/progress" className="btn btn-primary mt-4 w-full">
          See your progress
        </Link>
      </Frame>
    );
  }

  const it = items[index];
  function submit(dontKnow = false) {
    if (shown) {
      next();
      return;
    }
    const g = dontKnow
      ? ({ verdict: "wrong", grade: 1, correct: false, expected: it.lemma } as GradeResult)
      : gradeTyped({ facet: "recall", expected: it.lemma }, fixDoubled(input, it.lemma), 0);
    setAnswers((a) => [...a, g]);
    setShown(g);
  }
  function next() {
    const done = index + 1 >= items!.length;
    if (done) {
      const all = answers;
      const r: CheckResult = {
        at: new Date().toISOString(),
        asked: items!.length,
        right: all.filter((a) => a.correct).length,
        predicted: items!.reduce((s, x) => s + x.predicted, 0) / items!.length,
        started,
      };
      saveCheck(r);
      setResult(r);
      return;
    }
    setIndex(index + 1);
    setShown(null);
  }

  return (
    <Frame>
      <div className="flex items-center gap-3">
        <Link href="/" aria-label="Stop the check" className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-line bg-paper hover:border-ink/50">
          <Icon name="close" />
        </Link>
        <div className="h-3 flex-1 overflow-hidden rounded-full border border-ink/70 bg-paper" role="progressbar" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={index}>
          <div className="h-full rounded-full bg-co transition-[width] duration-300" style={{ width: `${(index / items.length) * 100}%` }} />
        </div>
        <span className="text-[14px] tabular-nums text-mute">
          {index + 1} / {items.length}
        </span>
      </div>
      <form
        autoComplete="off"
        className="mt-6 flex flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          if (shown || input.trim().length > lead.length) submit();
        }}
      >
        <p className="tb-hand">monthly check · write the English word</p>
        <div className={PROMPT}>
          <h1 lang="tr" className="headword text-[32px] leading-tight">
            {it.tr}
          </h1>
          <p className="mt-1 text-[15px] text-mute">{POS_LABEL[it.pos] ?? it.pos}</p>
        </div>
        <label htmlFor="check-answer" className="sr-only">
          Your answer
        </label>
        <input
          {...NO_FILL}
          ref={box}
          id="check-answer"
          className={`mt-3 min-h-[58px] w-full rounded-[18px] border-2 bg-paper px-4 text-[20px] outline-none focus:ring-4 focus:ring-co/20 ${
            shown ? (shown.correct ? "border-ok bg-okbg" : "border-bad bg-badbg") : "border-ink"
          }`}
          value={input}
          onChange={(e) => {
            const v = e.target.value;
            setInput(!lead || v.toLowerCase().startsWith(lead.toLowerCase()) ? v : lead + v);
          }}
          readOnly={!!shown}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          placeholder="Type the word"
        />
        {shown && (
          <p className={`mt-3 text-[16px] ${shown.correct ? "text-ok" : "text-bad"}`} role="status">
            {shown.correct ? "Right: " : "The word: "}
            <b>{it.lemma}</b>
          </p>
        )}
        <div className="mt-auto flex flex-col gap-2 pt-6">
          <button type="submit" className="btn btn-primary press w-full" disabled={!shown && input.trim().length <= lead.length}>
            {shown ? (index + 1 >= items.length ? "See the result" : "Next") : "Check"}
          </button>
          {!shown && (
            <button
              type="button"
              className="tap press min-h-[48px] w-full rounded-2xl border border-dashed border-line text-[16px] font-medium text-mute hover:border-ink/40 hover:text-ink"
              onClick={() => submit(true)}
            >
              I don&apos;t know
            </button>
          )}
        </div>
      </form>
    </Frame>
  );
}

/** Typing the whole word after the given first letter doubles it: count that letter once. */
function fixDoubled(typed: string, word: string): string {
  const t = typed.trim();
  const a = word.length > 1 ? word.charAt(0).toLowerCase() : "";
  return a && t.toLowerCase().startsWith(a + a) && !word.toLowerCase().startsWith(a + a) ? t.slice(1) : typed;
}

function Frame({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto flex min-h-[100dvh] max-w-[640px] flex-col px-4 pb-6 pt-4 md:pt-8">{children}</div>;
}
