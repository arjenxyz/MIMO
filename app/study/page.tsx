"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { POS_LABEL } from "@/lib/content/types";
import { diffLetters, gradeChoice, gradeTyped, type GradeResult } from "@/lib/engine/grade";
import { buildQuestion, hashText, type Question } from "@/lib/engine/questions";
import { requeueAfterMiss, teachAfterCheckMiss, type SessionItem } from "@/lib/engine/session";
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
import { NextButton } from "./NextButton";
import { trTip } from "@/lib/content/trTips";
import { SpeakButton } from "../ui/SpeakButton";
import { Squiggle } from "../ui/Scribble";
import { DrawnTick } from "../ui/setup/SetupBits";
import { NO_FILL } from "@/lib/noFill";

const FACET_LABEL = {
  recognize: "Recognize",
  recall: "Recall",
  context: "Use it in context",
  listen: "Listen and type",
} as const;

type Outcome = GradeResult & { input: string; picked?: string };

/** The drawn card that holds the word or the sentence of a question. */
const PROMPT = "mt-3 rounded-[24px] border-2 border-ink bg-paper p-5 shadow-[4px_5px_0_0_rgb(var(--ink)/0.9)]";
const DONT_KNOW = "tap press min-h-[48px] w-full rounded-2xl border-2 border-dashed border-line text-[16px] font-semibold text-mute hover:border-ink/40 hover:text-ink";

/** The first letter a typed question starts with, already in the answer box. Listening gives none. */
function leadOf(q: { facet: string; expected?: string } | null | undefined): string {
  // A one-letter word like "a" would be answered already, so it gets no letter.
  if (!q || (q.facet !== "recall" && q.facet !== "context") || !q.expected || q.expected.length < 2) return "";
  return q.expected.charAt(0);
}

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
  // For a wrong answer: which English word a Turkish choice belongs to, and what a typed English word means.
  const contrast = useMemo(() => {
    const byTr = new Map<string, string>();
    const byLemma = new Map<string, string>();
    for (const { entry, sense } of senses.values()) {
      if (!byTr.has(sense.tr)) byTr.set(sense.tr, entry.lemma);
      const l = entry.lemma.toLowerCase();
      if (!byLemma.has(l)) byLemma.set(l, sense.tr);
    }
    return { byTr, byLemma };
  }, [senses]);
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
    // A word marked "I know it" is checked with choices first; the last two checks ask for it in writing.
    const facet = item.kind === "verification" ? (item.confirmation >= 3 && info.sense.hasRecall ? "recall" : "recognize") : item.facet;
    const key = `${item.senseId}::${facet}`;
    // Every other review of a known meaning asks the word inside one of its common phrases.
    const phraseTurn = item.kind === "question" && !item.isNew && facet === "recognize" && (hashText(item.senseId) + reviews.filter((r) => r.senseId === item.senseId).length) % 2 === 1;
    return buildQuestion(facet, info.entry, info.sense, pool, attempts.current.get(key) ?? 0, phraseTurn);
    // reviews only decides the turn; a new answer must not rebuild the question on screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      // The first letter is already in the box, so the learner just goes on typing.
      setInput(leadOf(question));
      requestAnimationFrame(() => {
        const el = document.getElementById("answer") as HTMLInputElement | null;
        if (el) el.setSelectionRange(el.value.length, el.value.length);
      });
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
    // The first answer about a word just taught comes seconds after its card: it is never Easy.
    if (item.isNew && result.grade === 4) result = { ...result, grade: 3 };
    const ms = Date.now() - started.current;
    await record({ senseId: item.senseId, facet: item.facet, grade: result.grade as Grade, correct: result.correct, answer: typed || picked, ms });
    const key = `${item.senseId}::${item.facet}`;
    attempts.current.set(key, (attempts.current.get(key) ?? 0) + 1);
    setStats((s) => ({
      answered: s.answered + 1,
      correct: s.correct + (result.correct ? 1 : 0),
      fresh: s.fresh + (item.isNew ? 1 : 0),
      missed: result.correct || s.missed?.includes(item.senseId) ? s.missed : [...(s.missed ?? []), item.senseId],
    }));
    if (result.grade === 1) setItems((list) => (list ? requeueAfterMiss(list, index) : list));
    setOutcome({ ...result, input: typed, picked });
  }

  async function finishVerification(picked: string, typed?: GradeResult) {
    if (!item || item.kind !== "verification" || !question) return;
    if (!typed && question.facet !== "recognize") return;
    const ms = Date.now() - started.current;
    const result = typed ?? gradeChoice(question.facet === "recognize" && picked === question.answer, ms, question.facet === "recognize" ? question.answer : "");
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
    if (!result.correct) setItems((list) => (list ? teachAfterCheckMiss(list, index) : list));
    setStats((s) => ({
      ...s,
      answered: s.answered + 1,
      correct: s.correct + (result.correct ? 1 : 0),
      missed: result.correct || s.missed?.includes(item.senseId) ? s.missed : [...(s.missed ?? []), item.senseId],
    }));
    setOutcome({ ...result, input: typed ? picked : "", picked: typed ? undefined : picked });
  }

  function submitTyped(dontKnow = false) {
    if (!question || !info || question.facet === "recognize") return;
    const ms = Date.now() - started.current;
    // Someone who types the whole word after the letter we gave gets the letter twice: count it once.
    const lead = leadOf(question).toLowerCase();
    const doubled = lead && input.trim().toLowerCase().startsWith(lead + lead) && !question.expected.toLowerCase().startsWith(lead + lead);
    const answer = dontKnow ? "" : doubled ? input.trim().slice(1) : input;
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
          answer,
          ms
        );
    if (result.verdict === "synonym") {
      if (!usedRetry) {
        setUsedRetry(true);
        setRetryNote(`“${answer.trim()}” is also a right translation, but we're looking for a different word here. You have one more try.`);
        setInput(leadOf(question));
        return;
      }
      const missed = { ...result, verdict: "wrong", grade: 1, correct: false } as GradeResult;
      if (item?.kind === "verification") void finishVerification(answer, missed);
      else void finish(missed, answer);
      return;
    }
    if (item?.kind === "verification") void finishVerification(answer, result);
    else void finish(result, answer);
  }

  if (done) {
    const after = plan(mode);
    const limitReached = after.limitReached;
    const moreLeft = after.items.filter((i) => i.kind === "question" || i.kind === "verification").length;
    const missed = (stats.missed ?? []).map((id) => senses.get(id)).filter((x): x is NonNullable<typeof x> => !!x);
    const pct = stats.answered ? Math.round((stats.correct / stats.answered) * 100) : 0;
    return (
      <div className="mx-auto flex min-h-[100dvh] max-w-[560px] flex-col justify-center px-5 py-10 pop">
        {stats.answered > 0 && (
          <>
            <DrawnTick className="mm-pop h-20 w-20" />
            <p className="mm-write mt-4 -rotate-1 font-hand text-[24px] leading-none text-co">session done</p>
          </>
        )}
        <h1 className="headword mt-2 text-[40px] leading-tight">
          {stats.answered ? (
            <>
              Nice <Squiggle delay={500}>work.</Squiggle>
            </>
          ) : (
            "There's nothing to study right now."
          )}
        </h1>
        {stats.answered > 0 && (
          <dl className="stagger mt-8 grid grid-cols-3 gap-3">
            {[
              { k: "Questions", v: String(stats.answered), tint: "bg-co/15", tilt: "-rotate-2" },
              { k: "Right", v: `${pct}%`, tint: "bg-ok/25", tilt: "rotate-1" },
              { k: "New words", v: String(stats.fresh), tint: "bg-hl", tilt: "-rotate-1" },
            ].map((d) => (
              <div key={d.k} className={`rounded-[20px] border-2 border-ink p-3.5 shadow-[3px_4px_0_0_rgb(var(--ink)/0.9)] ${d.tint} ${d.tilt}`}>
                <dt className="text-[13px] font-semibold">{d.k}</dt>
                <dd className="headword mt-1 text-[30px] leading-none tabular-nums">{d.v}</dd>
              </div>
            ))}
          </dl>
        )}
        {missed.length > 0 && (
          <section className="mt-8" aria-labelledby="missed-head">
            <h2 id="missed-head" className="font-hand text-[22px] leading-none text-co">
              words to watch
            </h2>
            <ul className="mt-3 grid gap-2">
              {missed.slice(0, 8).map(({ entry, sense }) => (
                <li key={sense.id} className="flex items-baseline justify-between gap-3 rounded-2xl border-2 border-line bg-paper px-4 py-2.5">
                  <span className="font-serif text-[18px] font-bold">{entry.lemma}</span>
                  <span className="truncate text-[15px] text-mute">{sense.tr}</span>
                </li>
              ))}
            </ul>
            {missed.length > 8 && <p className="mt-2 text-[14px] text-mute">and {missed.length - 8} more. They come back soon.</p>}
          </section>
        )}
        {!limitReached && moreLeft > 0 && stats.answered > 0 && (
          <>
            <p className="mt-8 text-[16px] text-mute">
              {moreLeft} more {moreLeft === 1 ? "question is" : "questions are"} waiting today.
            </p>
            <button
              type="button"
              className="btn btn-ghost press mt-3"
              onClick={() => {
                setStats({ answered: 0, correct: 0, fresh: 0 });
                attempts.current.clear();
                setIndex(0);
                setItems(null);
              }}
            >
              One more round
            </button>
          </>
        )}
        {limitReached && (
          <>
            <p className="mt-8 text-[16px] text-mute">You&apos;ve reached today&apos;s goal. If you like, you can keep going with a few more new words.</p>
            <button
              type="button"
              className="btn btn-ghost press mt-4"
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
        <Link href="/" className={`btn btn-primary press ${limitReached || (moreLeft > 0 && stats.answered > 0) ? "mt-3" : "mt-8"}`} onClick={() => void sync()}>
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
          className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-line bg-paper hover:border-ink/50"
          onClick={() => {
            clearDraft(DRAFT);
            void sync();
          }}
        >
          <Icon name="close" />
        </Link>
        <div
          className="h-4 flex-1 overflow-hidden rounded-full border-2 border-ink bg-paper p-[2px]"
          role="progressbar"
          aria-label="Progress"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={index}
        >
          <div className="h-full min-w-[8px] rounded-full bg-co transition-[width] duration-500 ease-out" style={{ width: `${(index / total) * 100}%` }} />
        </div>
        <span className="shrink-0 -rotate-2 rounded-lg border-2 border-ink bg-hl px-2 py-0.5 text-[13px] font-bold tabular-nums">
          {index + 1} / {total}
        </span>
      </header>

      <div className="flex flex-1 flex-col pt-6" key={index}>
        {item?.kind === "intro" && info && (
          <div className="flex flex-1 flex-col pop">
            <p className="mm-write -rotate-1 font-hand text-[22px] leading-none text-co">{item.fromCheck ? "let's learn this one ✦" : item.again ? "one more look ✦" : "a new word ✦"}</p>
            <div className="flex-1">
              <div className={PROMPT}>
                <EntryView entry={info.entry} focus={info.sense} only page examples={1} />
              </div>
              <div className="mt-4">
                <ReportButton senseId={info.sense.id} />
              </div>
            </div>
            <button type="button" autoFocus className="btn btn-primary press mt-6 w-full gap-2" onClick={next}>
              Got it, next <Icon name="arrow" size={18} />
            </button>
          </div>
        )}

        {(item?.kind === "question" || item?.kind === "verification") && question && info && (
          <div className="flex flex-1 flex-col pop">
            {item.kind === "verification" ? (
              <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="mm-write -rotate-1 font-hand text-[22px] leading-none text-co">you said you know it · quick check</span>
                <span className="flex gap-1" role="img" aria-label={`Check ${item.confirmation} of 4`}>
                  {[1, 2, 3, 4].map((n) => (
                    <span key={n} className={`h-2.5 w-5 rounded-full border-2 ${n <= item.confirmation ? "border-ink bg-co" : "border-line bg-paper"}`} />
                  ))}
                </span>
              </p>
            ) : (
              <p className="mm-write -rotate-1 font-hand text-[22px] leading-none text-co">
                {item.kind === "question" && item.recap ? "write it · today's new words" : FACET_LABEL[question.facet].toLowerCase()}
              </p>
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
              <form autoComplete="off"
                className="flex flex-1 flex-col"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (outcome) next();
                  else if (input.trim()) submitTyped();
                }}
              >
                {question.facet === "recall" && (
                  <div className={PROMPT}>
                    <h1 lang="tr" className="headword text-[32px] leading-tight">{question.tr}</h1>
                    <p className="mt-1 text-[15px] text-mute">
                      {POS_LABEL[question.pos] ?? question.pos}
                      {question.en ? ` · ${question.en}` : ""}
                    </p>
                  </div>
                )}
                {question.facet === "context" && (
                  <div className={PROMPT}>
                    <p className="font-serif text-[22px] leading-relaxed">
                      {question.before}
                      <span className="mx-1 inline-block min-w-[88px] border-b-[3px] border-co align-baseline" aria-label="blank">&nbsp;</span>
                      {question.after}
                    </p>
                    {question.tr && outcome && <p lang="tr" className="mt-2 text-[15px] text-mute">{question.tr}</p>}
                  </div>
                )}
                {question.facet === "listen" && (
                  <div className={`${PROMPT} flex flex-col items-center gap-3 py-7`}>
                    <SpeakButton text={question.say} big label="Listen again" />
                    <p className="text-[15px] text-mute">Type the word you hear · {question.letters} letters</p>
                  </div>
                )}

                <label htmlFor="answer" className="sr-only">Your answer</label>
                <input {...NO_FILL}
                  id="answer"
                  className={`mt-5 min-h-[58px] w-full rounded-[18px] border-2 bg-paper px-4 text-[20px] text-ink shadow-[3px_4px_0_0_rgb(var(--ink)/0.9)] outline-none placeholder:text-mute focus:ring-4 focus:ring-co/20 ${
                    outcome ? (outcome.correct ? "border-ok bg-okbg" : "border-bad bg-badbg") : "border-ink"
                  }`}
                  value={input}
                  onChange={(e) => {
                    // The given first letter stays at the front.
                    const lead = leadOf(question);
                    const v = e.target.value;
                    setInput(!lead || v.toLowerCase().startsWith(lead.toLowerCase()) ? v : lead + v);
                  }}
                  autoFocus
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="done"
                  readOnly={!!outcome}
                  placeholder="Type your answer"
                />
                {retryNote && !outcome && <Note className="mt-3" role="status">{retryNote}</Note>}

                {outcome && <Feedback outcome={outcome} info={info} facet={question.facet} contrast={contrast} />}

                <div className="mt-auto flex flex-col gap-2 pt-6">
                  {outcome ? (
                    <NextButton submit auto={outcome.verdict === "correct"} onNext={next} />
                  ) : (
                    <>
                      <button type="submit" className="btn btn-primary press w-full" disabled={input.trim().length <= leadOf(question).length}>
                        Check
                      </button>
                      <button type="button" className={DONT_KNOW} onClick={() => submitTyped(true)}>
                        I don&apos;t know
                      </button>
                    </>
                  )}
                </div>
              </form>
            )}

            {question.facet === "recognize" && (
              <div className="mt-auto pt-6">
                {outcome ? (
                  <>
                    <Feedback outcome={outcome} info={info} facet="recognize" contrast={contrast} />
                    <div className="mt-4">
                      <NextButton auto={outcome.verdict === "correct"} onNext={next} />
                    </div>
                  </>
                ) : (
                  <button
                    type="button"
                    className={DONT_KNOW}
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
    <div>
      {q.phrase ? (
        <div className={PROMPT}>
          <h1 className="headword break-words text-[38px] leading-tight">
            {q.phrase.before}
            <span className="mx-1 inline-block min-w-[96px] border-b-[3px] border-co align-baseline" aria-label="blank">
              {outcome ? q.answer : "\u00a0"}
            </span>
            {q.phrase.after}
          </h1>
        </div>
      ) : (
        <div className={`${PROMPT} flex items-center justify-between gap-3`}>
          <div className="min-w-0">
            <h1 className="headword break-words text-[42px] leading-tight">{q.lemma}</h1>
            {q.ipa && <p className="text-mute">{q.ipa}</p>}
          </div>
          <SpeakButton text={q.lemma} />
        </div>
      )}
      <p className="mt-5 -rotate-1 font-hand text-[23px] leading-none">{q.phrase ? "Which word goes in the gap?" : "Which is the Turkish meaning?"}</p>
      <div className="mt-3 flex flex-col gap-2.5">
        {q.options.map((opt, i) => {
          const isAnswer = opt === q.answer;
          const isPicked = outcome?.picked === opt;
          const tone = outcome
            ? isAnswer
              ? "border-ok bg-okbg"
              : isPicked
                ? "border-bad bg-badbg"
                : "border-line opacity-50"
            : "border-line hover:-translate-y-0.5 hover:border-ink/50";
          return (
            <button
              key={opt}
              type="button"
              disabled={!!outcome}
              onClick={() => onPick(opt, Date.now() - started)}
              className={`tap press flex min-h-[60px] items-center gap-3 rounded-[18px] border-2 bg-paper px-3.5 text-left text-[17px] font-medium transition-[transform,border-color,opacity] duration-200 ${tone}`}
            >
              <span
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 text-[13px] font-bold ${
                  outcome && isAnswer ? "border-ok bg-ok text-white" : outcome && isPicked ? "border-bad bg-bad text-white" : "border-ink bg-hl/60 text-ink"
                } ${i % 2 ? "rotate-3" : "-rotate-3"}`}
              >
                {outcome && isAnswer ? "✓" : outcome && isPicked ? "✕" : i + 1}
              </span>
              <span lang={q.phrase ? "en" : "tr"} className="min-w-0 flex-1">
                {opt}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Feedback({
  outcome,
  info,
  facet,
  contrast,
}: {
  outcome: Outcome;
  info: { entry: import("@/lib/content/types").Entry; sense: import("@/lib/content/types").Sense };
  facet: string;
  contrast?: { byTr: Map<string, string>; byLemma: Map<string, string> };
}) {
  const ex = info.sense.examples[0];
  // A wrong answer that is itself a real word: say which word it was, so the two are told apart.
  const typed = outcome.input?.trim().toLowerCase();
  const mixUp =
    outcome.verdict !== "wrong"
      ? null
      : facet === "recognize" && outcome.picked && contrast?.byTr.get(outcome.picked)
        ? { word: contrast.byTr.get(outcome.picked)!, tr: outcome.picked }
        : facet !== "recognize" && typed && typed !== info.entry.lemma.toLowerCase() && contrast?.byLemma.get(typed)
          ? { word: typed, tr: contrast.byLemma.get(typed)! }
          : null;
  const good = outcome.verdict === "correct";
  const near = outcome.verdict === "typo" || outcome.verdict === "wrong_form";
  const tone = good ? "border-ok/60 bg-okbg text-ok" : near ? "border-warn/60 bg-warnbg text-warn" : "border-bad/60 bg-badbg text-bad";
  const title = good
    ? "Right"
    : outcome.verdict === "typo"
      ? "Almost, a small spelling mistake"
      : outcome.verdict === "wrong_form"
        ? "Right word, wrong form"
        : "The answer";
  return (
    <div className={`mt-4 overflow-hidden rounded-[22px] border-2 pop ${tone}`} role="status">
      <p className="flex items-center gap-2.5 px-4 pt-3.5">
        <span className="mm-pop grid h-8 w-8 shrink-0 -rotate-6 place-items-center rounded-full border-2 border-current bg-paper" aria-hidden="true">
          <Icon name={good ? "check" : "close"} size={16} />
        </span>
        <span className="mm-write font-hand text-[25px] font-semibold leading-none">{title}</span>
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
        {mixUp && (
          <p className="mt-2 border-t border-line pt-2 text-[14px] leading-relaxed text-ink/80">
            Not to mix up: <b>{mixUp.word}</b> <span lang="tr">{mixUp.tr}</span>
          </p>
        )}
        {(info.sense.hintTr || trTip(info.entry.lemma)) && !good && (
          <p className="mt-2 border-t border-line pt-2 text-[14px] leading-relaxed text-ink/80">
            <span className="font-semibold">Watch out: </span>
            <span lang="tr">{info.sense.hintTr || trTip(info.entry.lemma)}</span>
          </p>
        )}
        <div className="mt-1 flex justify-end"><ReportButton senseId={info.sense.id} /></div>
      </div>
    </div>
  );
}
