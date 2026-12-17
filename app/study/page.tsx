"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { POS_LABEL } from "@/lib/content/types";
import { diffLetters, gradeChoice, gradeTyped, type GradeResult } from "@/lib/engine/grade";
import { buildQuestion, type Question } from "@/lib/engine/questions";
import { requeueAfterMiss, type SessionItem } from "@/lib/engine/session";
import { verificationAnswer } from "@/lib/engine/assessment";
import type { Grade } from "@/lib/engine/types";
import { useLearner } from "@/lib/store/LearnerProvider";
import { clearDraft, loadDraft, saveDraft } from "@/lib/store/draft";
import { isStudyDraft, resumeStudy, STUDY_DRAFT as DRAFT, type Stats, type StudyDraft } from "@/lib/engine/studyDraft";
import { studyDay } from "@/lib/engine/day";
import { speak } from "@/lib/speak";
import { EntryView } from "../ui/EntryView";
import { Icon } from "../ui/Icon";
import { Loading } from "../ui/Loading";
import { Note } from "../ui/Note";
import { ReportButton } from "../ui/ReportButton";
import { SpeakButton } from "../ui/SpeakButton";

const FACET_LABEL = {
  recognize: "Recognize",
  recall: "Recall",
  context: "Use it in context",
  listen: "Listen and type",
} as const;

type Outcome = GradeResult & { input: string; picked?: string };

export default function StudyPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Study />
    </Suspense>
  );
}

function Study() {
  const params = useSearchParams();
  const router = useRouter();
  const mode = params.get("mode") === "short" ? "short" : "full";
  const { ready, settings, plan, senses, record, sync, keepGoing, reviews, deviceId } = useLearner();
  const [items, setItems] = useState<SessionItem[] | null>(null);
  const [index, setIndex] = useState(0);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [retryNote, setRetryNote] = useState<string | null>(null);
  const [usedRetry, setUsedRetry] = useState(false);
  const [input, setInput] = useState("");
  const [stats, setStats] = useState<Stats>({ answered: 0, correct: 0, fresh: 0 });
  const started = useRef(Date.now());
  const attempts = useRef(new Map<string, number>());
  const restored = useRef(false);
  // Text that was typed before a reload, for the question it was typed into.
  const resumeInput = useRef<{ index: number; input: string } | null>(null);

  useEffect(() => {
    if (ready && items === null) {
      if (!settings.onboarded) {
        router.replace("/");
        return;
      }
      // A round that a reload or maintenance interrupted carries on where it was.
      if (!restored.current) {
        restored.current = true;
        const saved = loadDraft(DRAFT, mode, deviceId, isStudyDraft);
        if (saved && saved.data.day === studyDay(new Date())) {
          const d = resumeStudy(saved.data, saved.savedAt, reviews);
          attempts.current = new Map(d.attempts);
          setStats(d.stats);
          setOutcome(d.outcome);
          setUsedRetry(d.usedRetry);
          setRetryNote(d.retryNote);
          resumeInput.current = { index: d.index, input: d.input };
          setIndex(d.index);
          setItems(d.items);
          return;
        }
      }
      setItems(plan(mode).items);
    }
  }, [ready, items, plan, mode, settings.onboarded, router, deviceId, reviews]);

  const pool = useMemo(() => [...senses.values()], [senses]);
  const knownWords = useMemo(() => {
    const set = new Set<string>();
    for (const { entry, sense } of senses.values()) {
      set.add(entry.lemma.toLowerCase());
      entry.family.forEach((w) => set.add(w.toLowerCase()));
      sense.forms.forEach((w) => set.add(w.toLowerCase()));
      sense.synonyms.forEach((w) => set.add(w.toLowerCase()));
      entry.confusables.forEach((c) => set.add(c.lemma.toLowerCase()));
    }
    return set;
  }, [senses]);

  const item = items?.[index];
  const info = item ? senses.get(item.senseId) : undefined;

  const question: Question | null = useMemo(() => {
    if (!item || (item.kind !== "question" && item.kind !== "verification") || !info) return null;
    const facet = item.kind === "verification" ? "recognize" : item.facet;
    const key = `${item.senseId}::${facet}`;
    return buildQuestion(facet, info.entry, info.sense, pool, attempts.current.get(key) ?? 0);
  }, [item, info, pool]);

  useEffect(() => {
    started.current = Date.now();
    // Right after a restore the typed text and the retry note stay as they were.
    const resume = resumeInput.current;
    if (resume && resume.index === index && question) {
      setInput(resume.input);
      resumeInput.current = null;
    } else {
      if (resume && resume.index !== index) resumeInput.current = null;
      setInput("");
      setRetryNote(null);
      setUsedRetry(false);
    }
    if (question?.facet === "listen") void speak(question.say);
  }, [index, question]);

  // Every change to the round is kept for this tab straight away (a synchronous
  // write), so whatever stops the page, it comes back to this spot.
  useEffect(() => {
    if (!items || !deviceId) return;
    if (index >= items.length) {
      clearDraft(DRAFT);
      return;
    }
    const draft: StudyDraft = {
      day: studyDay(new Date()),
      items,
      index,
      outcome,
      retryNote,
      usedRetry,
      input,
      stats,
      attempts: [...attempts.current],
    };
    saveDraft(DRAFT, mode, deviceId, draft);
  }, [items, index, outcome, retryNote, usedRetry, input, stats, mode, deviceId]);

  // A word whose pack has left the device is skipped without a message.
  const missing = !!item && !info;
  useEffect(() => {
    if (missing) setIndex((i) => i + 1);
  }, [missing, index]);

  if (!ready || !items) return <Loading />;

  const total = items.length;
  const done = index >= total;

  function next() {
    setOutcome(null);
    setIndex((i) => i + 1);
  }

  async function finish(result: GradeResult, typed: string, picked?: string) {
    if (!item || item.kind !== "question" || result.grade === null) return;
    const ms = Date.now() - started.current;
    await record({ senseId: item.senseId, facet: item.facet, grade: result.grade as Grade, correct: result.correct, answer: typed || picked, ms });
    const key = `${item.senseId}::${item.facet}`;
    attempts.current.set(key, (attempts.current.get(key) ?? 0) + 1);
    setStats((s) => ({
      answered: s.answered + 1,
      correct: s.correct + (result.correct ? 1 : 0),
      fresh: s.fresh + (item.isNew ? 1 : 0),
    }));
    if (result.grade === 1) setItems((list) => (list ? requeueAfterMiss(list, index) : list));
    setOutcome({ ...result, input: typed, picked });
  }

  async function finishVerification(picked: string) {
    if (!item || item.kind !== "verification" || !question || question.facet !== "recognize") return;
    const ms = Date.now() - started.current;
    const result = gradeChoice(picked === question.answer, ms, question.answer);
    if (result.grade === null) return;
    await record({
      senseId: item.senseId,
      facet: "recognize",
      grade: result.grade as Grade,
      correct: result.correct,
      answer: verificationAnswer(result.correct),
      ms,
    });
    const key = `${item.senseId}::recognize`;
    attempts.current.set(key, (attempts.current.get(key) ?? 0) + 1);
    setStats((s) => ({ ...s, answered: s.answered + 1, correct: s.correct + (result.correct ? 1 : 0) }));
    setOutcome({ ...result, input: "", picked });
  }

  function submitTyped(dontKnow = false) {
    if (!question || !info || question.facet === "recognize") return;
    const ms = Date.now() - started.current;
    const result = dontKnow
      ? ({ verdict: "wrong", grade: 1, correct: false, expected: question.expected } as GradeResult)
      : gradeTyped(
          {
            facet: question.facet,
            expected: question.expected,
            accepted: question.facet === "context" ? [] : info.sense.accepted,
            synonyms: info.sense.synonyms,
            forms: [info.entry.lemma, ...info.sense.forms],
            isKnownWord: (w) => knownWords.has(w),
            synonymFits: false,
          },
          input,
          ms
        );
    if (result.verdict === "synonym") {
      if (!usedRetry) {
        setUsedRetry(true);
        setRetryNote(`“${input.trim()}” is also a right translation, but we're looking for a different word here. You have one more try.`);
        setInput("");
        return;
      }
      void finish({ ...result, verdict: "wrong", grade: 1, correct: false }, input);
      return;
    }
    void finish(result, input);
  }

  if (done) {
    const limitReached = plan(mode).limitReached;
    const pct = stats.answered ? Math.round((stats.correct / stats.answered) * 100) : 0;
    return (
      <div className="mx-auto flex min-h-[100dvh] max-w-[560px] flex-col justify-center px-5 py-10 pop">
        <p className="label">Session done</p>
        <h1 className="headword mt-2 text-[40px] leading-tight">{stats.answered ? "Nice work." : "There's nothing to study right now."}</h1>
        {stats.answered > 0 && (
          <dl className="mt-8 grid grid-cols-3 gap-3">
            <div className="card p-4"><dt className="label">Questions</dt><dd className="headword text-[30px]">{stats.answered}</dd></div>
            <div className="card p-4"><dt className="label">Right</dt><dd className="headword text-[30px]">{pct}%</dd></div>
            <div className="card p-4"><dt className="label">New words</dt><dd className="headword text-[30px]">{stats.fresh}</dd></div>
          </dl>
        )}
        {limitReached && (
          <>
            <p className="mt-8 text-[16px] text-mute">You&apos;ve reached today&apos;s goal. If you like, you can keep going with a few more new words.</p>
            <button
              type="button"
              className="btn btn-ghost mt-4"
              onClick={async () => {
                await keepGoing();
                setStats({ answered: 0, correct: 0, fresh: 0 });
                attempts.current.clear();
                setIndex(0);
                setItems(null);
              }}
            >
              Keep going
            </button>
          </>
        )}
        <Link href="/" className={`btn btn-primary ${limitReached ? "mt-3" : "mt-8"}`} onClick={() => void sync()}>
          Back to Today
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-[640px] flex-col px-4 pb-6 pt-3 md:pt-8">
      <header className="flex items-center gap-3">
        <Link
          href="/"
          aria-label="End session"
          className="tap grid h-11 w-11 place-items-center rounded-full hover:bg-soft"
          onClick={() => {
            clearDraft(DRAFT);
            void sync();
          }}
        >
          <Icon name="close" />
        </Link>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-soft" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={index}>
          <div className="h-full rounded-full bg-co transition-[width]" style={{ width: `${(index / total) * 100}%` }} />
        </div>
        <span className="w-14 text-right text-[14px] tabular-nums text-mute">
          {index + 1}/{total}
        </span>
      </header>

      <div className="flex flex-1 flex-col pt-6" key={index}>
        {item?.kind === "intro" && info && (
          <div className="flex flex-1 flex-col pop">
            <p className="label">New word</p>
            <div className="mt-3 flex-1">
              <EntryView entry={info.entry} focus={info.sense} only page />
              <div className="mt-4"><ReportButton senseId={info.sense.id} /></div>
            </div>
            <button type="button" autoFocus className="btn btn-primary mt-6 w-full" onClick={next}>
              Got it, next
            </button>
          </div>
        )}

        {(item?.kind === "question" || item?.kind === "verification") && question && info && (
          <div className="flex flex-1 flex-col pop">
            {item.kind === "verification" ? (
              <p className="label flex items-center gap-2">
                <span>A word you know · check</span>
                <span className="flex gap-1" role="img" aria-label={`Check ${item.confirmation} of 4`}>
                  {[1, 2, 3, 4].map((n) => (
                    <span key={n} className={`h-1.5 w-4 rounded-full ${n <= item.confirmation ? "bg-co" : "bg-line"}`} />
                  ))}
                </span>
              </p>
            ) : (
              <p className="label">{FACET_LABEL[question.facet]}</p>
            )}

            {question.facet === "recognize" && (
              <Recognize
                q={question}
                outcome={outcome}
                onPick={(opt, ms) => {
                  if (outcome) return;
                  if (item.kind === "verification") void finishVerification(opt);
                  else void finish(gradeChoice(opt === question.answer, ms, question.answer), "", opt);
                }}
                started={started.current}
              />
            )}

            {question.facet !== "recognize" && (
              <form
                className="flex flex-1 flex-col"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (outcome) next();
                  else if (input.trim()) submitTyped();
                }}
              >
                {question.facet === "recall" && (
                  <div className="mt-3">
                    <h1 lang="tr" className="headword text-[32px] leading-tight">{question.tr}</h1>
                    <p className="mt-1 text-[15px] text-mute">
                      {POS_LABEL[question.pos] ?? question.pos}
                      {question.en ? ` · ${question.en}` : ""}
                    </p>
                  </div>
                )}
                {question.facet === "context" && (
                  <div className="mt-3">
                    <p className="font-serif text-[22px] leading-relaxed">
                      {question.before}
                      <span className="mx-1 inline-block min-w-[88px] border-b-[3px] border-co align-baseline" aria-label="blank">&nbsp;</span>
                      {question.after}
                    </p>
                    {question.tr && <p lang="tr" className="mt-2 text-[15px] text-mute">{question.tr}</p>}
                  </div>
                )}
                {question.facet === "listen" && (
                  <div className="mt-6 flex flex-col items-center gap-3">
                    <SpeakButton text={question.say} big label="Listen again" />
                    <p className="text-[15px] text-mute">Type the word you hear · {question.letters} letters</p>
                  </div>
                )}
                {question.facet !== "listen" && (
                  <p className="mt-5 font-mono text-[20px] tracking-[0.2em] text-co" aria-label="hint">{question.hint}</p>
                )}

                <label htmlFor="answer" className="sr-only">Your answer</label>
                <input
                  id="answer"
                  className={`input mt-5 text-[20px] ${outcome ? (outcome.correct ? "border-ok" : "border-bad") : ""}`}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  autoFocus
                  autoComplete="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="done"
                  readOnly={!!outcome}
                  placeholder="Type your answer"
                />
                {retryNote && !outcome && <Note className="mt-3" role="status">{retryNote}</Note>}

                {outcome && <Feedback outcome={outcome} info={info} facet={question.facet} />}

                <div className="mt-auto flex flex-col gap-2 pt-6">
                  {outcome ? (
                    <button type="submit" autoFocus className="btn btn-primary w-full">Next</button>
                  ) : (
                    <>
                      <button type="submit" className="btn btn-primary w-full" disabled={!input.trim()}>Check</button>
                      <button type="button" className="btn btn-ghost w-full" onClick={() => submitTyped(true)}>I don&apos;t know</button>
                    </>
                  )}
                </div>
              </form>
            )}

            {question.facet === "recognize" && (
              <div className="mt-auto pt-6">
                {outcome ? (
                  <>
                    <Feedback outcome={outcome} info={info} facet="recognize" />
                    <button type="button" autoFocus className="btn btn-primary mt-4 w-full" onClick={next}>Next</button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="btn btn-ghost w-full"
                    onClick={() =>
                      item.kind === "verification"
                        ? void finishVerification("")
                        : void finish(gradeChoice(false, 0, question.answer), "", "")
                    }
                  >
                    I don&apos;t know
                  </button>
                )}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}

function Recognize({
  q,
  outcome,
  onPick,
  started,
}: {
  q: Extract<Question, { facet: "recognize" }>;
  outcome: Outcome | null;
  onPick: (opt: string, ms: number) => void;
  started: number;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (!outcome && n >= 1 && n <= q.options.length) onPick(q.options[n - 1], Date.now() - started);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [q, outcome, onPick, started]);

  return (
    <div className="mt-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="headword break-words text-[42px] leading-tight">{q.lemma}</h1>
          {q.ipa && <p className="text-mute">{q.ipa}</p>}
        </div>
        <SpeakButton text={q.lemma} />
      </div>
      <p className="mt-5 text-[15px] text-mute">Which is the Turkish meaning?</p>
      <div className="mt-3 flex flex-col gap-2.5">
        {q.options.map((opt, i) => {
          const isAnswer = opt === q.answer;
          const isPicked = outcome?.picked === opt;
          const tone = outcome
            ? isAnswer
              ? "border-ok bg-okbg"
              : isPicked
                ? "border-bad bg-badbg"
                : "opacity-60"
            : "hover:border-co";
          return (
            <button
              key={opt}
              type="button"
              disabled={!!outcome}
              onClick={() => onPick(opt, Date.now() - started)}
              className={`tap card flex min-h-[56px] items-center gap-3 px-4 text-left text-[17px] font-medium ${tone}`}
            >
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-soft text-[13px] text-mute">{i + 1}</span>
              <span lang="tr">{opt}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Feedback({ outcome, info, facet }: { outcome: Outcome; info: { entry: import("@/lib/content/types").Entry; sense: import("@/lib/content/types").Sense }; facet: string }) {
  const ex = info.sense.examples[0];
  const good = outcome.verdict === "correct";
  const near = outcome.verdict === "typo" || outcome.verdict === "wrong_form";
  const tone = good ? "border-ok/30 bg-okbg text-ok" : near ? "border-warn/30 bg-warnbg text-warn" : "border-bad/30 bg-badbg text-bad";
  const title = good
    ? "Right"
    : outcome.verdict === "typo"
      ? "Almost, a small spelling mistake"
      : outcome.verdict === "wrong_form"
        ? "Right word, wrong form"
        : "The answer";
  return (
    <div className={`mt-4 overflow-hidden rounded-2xl border pop ${tone}`} role="status">
      <p className="flex items-center gap-2 px-4 pt-3 font-semibold">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-paper/70" aria-hidden="true">
          <Icon name={good ? "check" : "close"} size={14} />
        </span>
        {title}
      </p>
      <div className="px-4 pb-3 pt-2 text-ink">
        {facet !== "recognize" && !good && (
          <p className="font-mono text-[19px] tracking-wide">
            {outcome.input && outcome.verdict !== "wrong"
              ? diffLetters(outcome.input, outcome.expected).map((d, i) => (
                  <span key={i} className={d.ok ? "" : "mark"}>{d.ch}</span>
                ))
              : outcome.expected}
          </p>
        )}
        <p className={facet !== "recognize" && !good ? "mt-1" : ""}>
          <b>{info.entry.lemma}</b> <span lang="tr" className="text-ink/80">{info.sense.tr}</span>
        </p>
        {ex && <p className="mt-1 text-[15px] leading-relaxed text-ink/75">{ex.en}</p>}
        {info.sense.hintTr && !good && (
          <p className="mt-2 border-t border-line pt-2 text-[14px] leading-relaxed text-ink/80">
            <span className="font-semibold">Note: </span>
            <span lang="tr">{info.sense.hintTr}</span>
          </p>
        )}
        <div className="mt-1 flex justify-end"><ReportButton senseId={info.sense.id} /></div>
      </div>
    </div>
  );
}
