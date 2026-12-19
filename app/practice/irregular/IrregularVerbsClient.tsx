"use client";

import Link from "next/link";
import { type FormEvent, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/app/ui/Icon";
import { Loading } from "@/app/ui/Loading";
import { SpeakButton } from "@/app/ui/SpeakButton";
import { IRREGULAR_VERBS, type IrregularVerb, type VerbLevel } from "@/lib/content/irregularVerbs";
import { VERB_LEVELS } from "@/lib/content/irregularPool";
import { COMMON_VERBS } from "@/lib/content/irregularTeaching";
import {
  applyStageResults,
  createFormProgress,
  IRREGULAR_STAGES,
  isVerbStagePassed,
  reviewDue,
  stageIsUnlocked,
  VERB_FORMS,
  type IrregularAnswer,
  type IrregularAttempt,
  type IrregularFormProgress,
  type IrregularSession,
  type IrregularStage,
  type VerbForm,
} from "@/lib/engine/irregularLearning";
import { buildIrregularQuestions, validateIrregularAnswer, type IrregularQuestion } from "@/lib/engine/irregularExercises";
import { clearDraft, isInt, isObj, isStr, loadDraft, saveDraft } from "@/lib/store/draft";
import { useLearner } from "@/lib/store/LearnerProvider";
import { flushIrregularLearning, readIrregularLearning, saveIrregularLearning } from "@/lib/store/irregularLearning";
import { NO_FILL } from "@/lib/noFill";

// ---------------------------------------------------------------------------
// Words on screen

const STEPS: Record<IrregularStage, { title: string; text: string }> = {
  discover: { title: "Meet the forms", text: "See and hear the three forms." },
  understand: { title: "Know each form's job", text: "Where V1, V2 and V3 are used." },
  recognize: { title: "Pick the right form", text: "Choose among similar forms." },
  recall: { title: "Write the forms", text: "Type them without looking." },
  apply: { title: "Use them in sentences", text: "Choose the form a sentence needs." },
  master: { title: "Read and complete", text: "Fill in the missing letters in a short text." },
};

const FORM_NAME: Record<VerbForm, string> = { v1: "Base form", v2: "Past simple", v3: "Past participle" };

const PATTERN_NOTE: Record<IrregularVerb["pattern"], string> = {
  AAA: "All three forms are the same.",
  ABB: "The past and the participle are the same.",
  ABA: "The participle is the same as the base form.",
  ABC: "All three forms are different.",
};

const UNDERSTAND: IrregularQuestion[] = [
  { id: "understand-v1", type: "choice", form: "v1", prompt: "Which form comes after can?", sentence: "I can ___ now.", options: ["V1", "V2", "V3"], answer: "V1", accepted: ["V1"], explanation: "After can, could, will or to, use the base form." },
  { id: "understand-v2", type: "choice", form: "v2", prompt: "Which form tells a finished past action?", sentence: "Yesterday, I ___.", options: ["V1", "V2", "V3"], answer: "V2", accepted: ["V2"], explanation: "The past simple uses V2: yesterday, last week, in 2019." },
  { id: "understand-v3", type: "choice", form: "v3", prompt: "Which form comes after have or has?", sentence: "I have ___.", options: ["V1", "V2", "V3"], answer: "V3", accepted: ["V3"], explanation: "Have, has and had take V3. So does be in a passive sentence." },
];

// ---------------------------------------------------------------------------
// Helpers

const formOf = (verb: IrregularVerb, form: VerbForm) => (form === "v1" ? verb.base : form === "v2" ? verb.past[0] : verb.participle[0]);
const formsOf = (verb: IrregularVerb, form: VerbForm) => (form === "v1" ? [verb.base] : form === "v2" ? verb.past : verb.participle);

function rowsFor(verb: string, rows: IrregularFormProgress[]) {
  return VERB_FORMS.map((form) => rows.find((row) => row.verb === verb && row.form === form) ?? createFormProgress(verb, form));
}

function stepsDone(rows: IrregularFormProgress[]) {
  return IRREGULAR_STAGES.filter((stage) => isVerbStagePassed(rows, stage)).length;
}

/** The step a verb opens at: a due review first, then the first unfinished step. */
function nextStage(rows: IrregularFormProgress[]): IrregularStage | null {
  if (reviewDue(rows).length) return "recall";
  for (const stage of IRREGULAR_STAGES) {
    if (!isVerbStagePassed(rows, stage) && stageIsUnlocked(rows, stage)) return stage;
  }
  return null;
}

/** Wraps the Turkish meaning inside an English line so it is read as Turkish. */
function withTurkish(text: string, meaning: string): ReactNode {
  if (!meaning || !text.includes(meaning)) return text;
  const parts = text.split(meaning);
  return parts.map((part, i) => (
    <span key={i}>
      {part}
      {i < parts.length - 1 && <span lang="tr">{meaning}</span>}
    </span>
  ));
}

function sentenceWithBlank(sentence: string) {
  const parts = sentence.split("___");
  return parts.map((part, i) => (
    <span key={i}>
      {part}
      {i < parts.length - 1 && <span className="mx-1 inline-block min-w-[72px] border-b-[3px] border-co align-baseline">
          <span className="sr-only">blank</span>&nbsp;
        </span>}
    </span>
  ));
}

function highlight(sentence: string, target: string) {
  const at = sentence.indexOf(target);
  if (at < 0) return sentence;
  return (
    <>
      {sentence.slice(0, at)}
      <b className="font-semibold text-co">{target}</b>
      {sentence.slice(at + target.length)}
    </>
  );
}

/** The reading step hides some letters of a word: the text before it, the word with gaps, and the rest. */
function splitMasked(sentence: string) {
  const first = sentence.indexOf("_");
  if (first < 0) return { before: sentence, shown: "", after: "" };
  let start = first;
  let end = first;
  while (start > 0 && /[a-z_]/i.test(sentence[start - 1])) start -= 1;
  while (end < sentence.length && /[a-z_]/i.test(sentence[end])) end += 1;
  return { before: sentence.slice(0, start), shown: sentence.slice(start, end), after: sentence.slice(end) };
}

function pickNextVerb(catalog: IrregularVerb[], progress: IrregularFormProgress[]) {
  const started = new Set(progress.map((row) => row.verb));
  const due = new Set(reviewDue(progress).map((row) => row.verb));
  const byBase = new Map(catalog.map((verb) => [verb.base, verb]));
  const firstDue = catalog.find((verb) => due.has(verb.base));
  if (firstDue) return { verb: firstDue, review: true };
  const going = catalog.find((verb) => started.has(verb.base) && !isVerbStagePassed(rowsFor(verb.base, progress), "master"));
  if (going) return { verb: going, review: false };
  const everyday = COMMON_VERBS.map((base) => byBase.get(base)).filter((v): v is IrregularVerb => !!v);
  const byLevel = [...catalog].sort((a, b) => VERB_LEVELS.indexOf(a.level) - VERB_LEVELS.indexOf(b.level));
  const fresh = [...everyday, ...byLevel].find((verb) => !started.has(verb.base));
  return fresh ? { verb: fresh, review: false } : null;
}

// ---------------------------------------------------------------------------
// The place on screen, kept for this tab through an update or a reload

type View = "home" | "verb" | "lesson" | "result";
type Result = { passed: boolean; correct: number; total: number; retry: VerbForm[] };
type Typed = Record<string, string>;
const FILTERS = ["all", "learning", "review", "done"] as const;
type Filter = (typeof FILTERS)[number];
type IrregularDraft = {
  view: View;
  verb: string | null;
  stage: IrregularStage;
  session: IrregularSession | null;
  questions: IrregularQuestion[];
  index: number;
  intro: boolean;
  typed: Typed;
  checked: Record<string, boolean>;
  picked: Record<string, string>;
  answers: IrregularAnswer[];
  attempts: IrregularAttempt[];
  result: Result | null;
  filter: Filter;
  query: string;
};

const DRAFT = "irregular-verbs";
const VIEWS: View[] = ["home", "verb", "lesson", "result"];

function isQuestion(x: unknown): x is IrregularQuestion {
  return (
    isObj(x) &&
    isStr(x.id) &&
    isStr(x.prompt) &&
    isStr(x.answer) &&
    Array.isArray(x.accepted) &&
    ["choice", "recall", "master"].includes(x.type as string) &&
    VERB_FORMS.includes(x.form as VerbForm)
  );
}

function isIrregularDraft(x: unknown): x is IrregularDraft {
  if (!isObj(x)) return false;
  return (
    VIEWS.includes(x.view as View) &&
    (x.verb === null || isStr(x.verb)) &&
    IRREGULAR_STAGES.includes(x.stage as IrregularStage) &&
    Array.isArray(x.questions) &&
    x.questions.every(isQuestion) &&
    isInt(x.index) &&
    (x.questions.length === 0 || (x.index as number) < x.questions.length) &&
    typeof x.intro === "boolean" &&
    isObj(x.typed) &&
    isObj(x.checked) &&
    isObj(x.picked) &&
    Array.isArray(x.answers) &&
    Array.isArray(x.attempts) &&
    (x.result === null || isObj(x.result)) &&
    FILTERS.includes(x.filter as Filter) &&
    isStr(x.query)
  );
}

// ---------------------------------------------------------------------------

export default function IrregularVerbsClient() {
  const { user, deviceId } = useLearner();
  const userId = user?.id ?? null;
  const catalog = IRREGULAR_VERBS;
  const [progress, setProgress] = useState<IrregularFormProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [restored, setRestored] = useState(false);

  const [view, setView] = useState<View>("home");
  const [verbId, setVerbId] = useState<string | null>(null);
  const [stage, setStage] = useState<IrregularStage>("discover");
  const [session, setSession] = useState<IrregularSession | null>(null);
  const [questions, setQuestions] = useState<IrregularQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [intro, setIntro] = useState(false);
  const [typed, setTyped] = useState<Typed>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [answers, setAnswers] = useState<IrregularAnswer[]>([]);
  const [attempts, setAttempts] = useState<IrregularAttempt[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const timer = useRef(Date.now());

  const verb = verbId ? catalog.find((item) => item.base === verbId) ?? null : null;
  const verbRows = useMemo(() => (verb ? rowsFor(verb.base, progress) : []), [verb, progress]);
  const draftKey = `irregular:${userId ?? "guest"}`;

  useEffect(() => {
    let active = true;
    setLoading(true);
    // The verb list and its example sentences ship with the app; only progress comes from the server.
    void readIrregularLearning(userId)
      .then((learning) => {
        if (!active) return;
        setProgress(learning.progress);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  // Put the learner back where they were once their progress is loaded.
  useEffect(() => {
    if (loading || restored || !deviceId) return;
    setRestored(true);
    const saved = loadDraft(DRAFT, draftKey, deviceId, isIrregularDraft);
    if (!saved) return;
    const d = saved.data;
    if ((d.verb && !catalog.some((item) => item.base === d.verb)) || (d.view !== "home" && !d.verb)) {
      clearDraft(DRAFT);
      return;
    }
    setView(d.view);
    setVerbId(d.verb);
    setStage(d.stage);
    setSession(d.session);
    setQuestions(d.questions);
    setIndex(d.index);
    setIntro(d.intro);
    setTyped(d.typed);
    setChecked(d.checked);
    setPicked(d.picked);
    setAnswers(d.answers);
    setAttempts(d.attempts);
    setResult(d.result);
    setFilter(d.filter);
    setQuery(d.query);
    timer.current = Date.now();
  }, [loading, restored, deviceId, draftKey, catalog]);

  useEffect(() => {
    if (!restored || !deviceId) return;
    saveDraft(DRAFT, draftKey, deviceId, {
      view, verb: verbId, stage, session, questions, index, intro, typed, checked, picked, answers, attempts, result, filter, query,
    } satisfies IrregularDraft);
  }, [restored, deviceId, draftKey, view, verbId, stage, session, questions, index, intro, typed, checked, picked, answers, attempts, result, filter, query]);

  const startStage = useCallback(
    (item: IrregularVerb, stageId: IrregularStage, rows: IrregularFormProgress[], only: VerbForm[] = []) => {
      if (!stageIsUnlocked(rows, stageId) || stageId === "discover") return;
      const all = stageId === "understand" ? UNDERSTAND.map((q) => ({ ...q })) : buildIrregularQuestions(stageId, item, catalog);
      const passed = new Set(rows.filter((row) => row.stages[stageId]?.passed).map((row) => row.form));
      const due = stageId === "recall" ? new Set(reviewDue(rows).map((row) => row.form)) : new Set<VerbForm>();
      const wanted = only.length ? new Set(only) : due.size ? due : new Set(VERB_FORMS.filter((form) => !passed.has(form)));
      const forms = wanted.size ? wanted : new Set(VERB_FORMS);
      let list = all.filter((q) => (q.answer.includes("|") ? stageId === "recall" && forms.size === 3 : forms.has(q.form)));
      if (stageId === "master") list = list.sort((a, b) => VERB_FORMS.indexOf(a.form) - VERB_FORMS.indexOf(b.form));
      const now = new Date().toISOString();
      const next: IrregularSession = { id: crypto.randomUUID(), stage: stageId, verbIds: [item.base], startedAt: now, finishedAt: null, correct: 0, total: 0, synced: false };
      setStage(stageId);
      setSession(next);
      setQuestions(list);
      setIndex(0);
      setIntro(stageId === "understand");
      setTyped({});
      setChecked({});
      setPicked({});
      setAnswers([]);
      setAttempts([]);
      setResult(null);
      setView("lesson");
      window.scrollTo({ top: 0 });
      timer.current = Date.now();
      void saveIrregularLearning(userId, [], [], next);
    },
    [catalog, userId]
  );

  function show(next: View) {
    setView(next);
    window.scrollTo({ top: 0 });
  }

  function openVerb(base: string) {
    setVerbId(base);
    setResult(null);
    show("verb");
  }

  function attempt(form: VerbForm, answer: string, expected: string, correct: boolean, kind: string, base = session, stageId = stage): IrregularAttempt {
    return {
      id: crypto.randomUUID(),
      sessionId: base?.id ?? crypto.randomUUID(),
      verb: verb?.base ?? "",
      stage: stageId,
      form,
      exerciseType: kind,
      answer: answer.slice(0, 120),
      expected: expected.slice(0, 120),
      correct,
      hintUsed: false,
      ms: Math.max(0, Math.min(3_600_000, Date.now() - timer.current)),
      at: new Date().toISOString(),
      synced: false,
    };
  }

  async function finish(stageId: IrregularStage, stageAnswers: IrregularAnswer[], stageAttempts: IrregularAttempt[], base = session) {
    if (!verb || saving) return;
    setSaving(true);
    try {
      const updated = applyStageResults(rowsFor(verb.base, progress), stageId, stageAnswers);
      const passed = VERB_FORMS.every((form) => updated.find((row) => row.form === form)?.stages[stageId]?.passed);
      const correct = stageAnswers.filter((a) => a.correct).length;
      const done: IrregularSession | null = base ? { ...base, finishedAt: new Date().toISOString(), correct, total: stageAnswers.length, synced: false } : null;
      await saveIrregularLearning(userId, updated, stageAttempts, done ?? undefined);
      setProgress((current) => [...current.filter((row) => !updated.some((u) => u.id === row.id)), ...updated]);
      setSession(done);
      setResult({ passed, correct, total: stageAnswers.length, retry: [...new Set(stageAnswers.filter((a) => !a.correct).map((a) => a.form))] });
      setStage(stageId);
      show("result");
      void flushIrregularLearning(userId);
    } finally {
      setSaving(false);
    }
  }

  function completeDiscover() {
    if (!verb) return;
    const now = new Date().toISOString();
    const s: IrregularSession = { id: crypto.randomUUID(), stage: "discover", verbIds: [verb.base], startedAt: now, finishedAt: null, correct: 0, total: 0, synced: false };
    const stageAnswers: IrregularAnswer[] = VERB_FORMS.map((form) => ({ form, correct: true }));
    const stageAttempts = VERB_FORMS.map((form) => attempt(form, formOf(verb, form), formOf(verb, form), true, "lesson_review", s, "discover"));
    void finish("discover", stageAnswers, stageAttempts, s);
  }

  // --- answering ---------------------------------------------------------------

  const current = questions[index] ?? null;
  const answered = current ? checked[current.id] !== undefined : false;

  function record(nextAnswers: IrregularAnswer[], nextAttempts: IrregularAttempt[], marks: Record<string, boolean>) {
    setAnswers((old) => [...old, ...nextAnswers]);
    setAttempts((old) => [...old, ...nextAttempts]);
    setChecked((old) => ({ ...old, ...marks }));
    void saveIrregularLearning(userId, [], nextAttempts, session ?? undefined);
  }

  function choose(option: string) {
    if (!current || !verb || answered) return;
    const correct = option !== "" && validateIrregularAnswer(current, option);
    setPicked((old) => ({ ...old, [current.id]: option }));
    record([{ form: current.form, correct }], [attempt(current.form, option, current.accepted.join(" / "), correct, current.type)], { [current.id]: correct });
  }

  function submitTyped(giveUp = false) {
    if (!current || !verb || answered) return;
    if (current.answer.includes("|")) {
      const values = VERB_FORMS.map((form) => (giveUp ? "" : typed[`${current.id}:${form}`] ?? ""));
      if (!giveUp && values.some((value) => !value.trim())) return;
      const results = VERB_FORMS.map((form, i) => ({
        form,
        correct: values[i].trim() !== "" && formsOf(verb, form).some((ok) => ok.toLowerCase() === values[i].trim().toLowerCase()),
      }));
      record(
        results,
        results.map((r, i) => attempt(r.form, values[i], formOf(verb, r.form), r.correct, "recall_all")),
        { ...Object.fromEntries(results.map((r) => [`${current.id}:${r.form}`, r.correct])), [current.id]: results.every((r) => r.correct) }
      );
      return;
    }
    const value = giveUp ? "" : typed[current.id] ?? "";
    if (!giveUp && !value.trim()) return;
    const correct = value.trim() !== "" && validateIrregularAnswer(current, value);
    record([{ form: current.form, correct }], [attempt(current.form, value, current.accepted.join(" / "), correct, current.type)], { [current.id]: correct });
  }

  function next() {
    if (!current || !answered) return;
    if (index + 1 >= questions.length) {
      void finish(stage, answers, attempts);
      return;
    }
    setIndex((i) => i + 1);
    timer.current = Date.now();
  }

  function checkPassage() {
    if (!verb || questions.some((q) => !typed[q.id]?.trim())) return;
    const nextAnswers: IrregularAnswer[] = [];
    const nextAttempts: IrregularAttempt[] = [];
    const marks: Record<string, boolean> = {};
    for (const q of questions) {
      const value = typed[q.id] ?? "";
      const correct = validateIrregularAnswer(q, value);
      marks[q.id] = correct;
      nextAnswers.push({ form: q.form, correct });
      nextAttempts.push(attempt(q.form, value, formOf(verb, q.form), correct, "master_cloze"));
    }
    record(nextAnswers, nextAttempts, marks);
  }

  // --- screens -------------------------------------------------------------------

  if (loading || !restored) return <Loading />;

  if (view === "home" || !verb) {
    return <Home catalog={catalog} progress={progress} filter={filter} setFilter={setFilter} query={query} setQuery={setQuery} onOpen={openVerb} />;
  }

  if (view === "verb") {
    return (
      <VerbSheet
        verb={verb}
        rows={verbRows}
        saving={saving}
        onBack={() => show("home")}
        onDiscover={completeDiscover}
        onStart={(s) => startStage(verb, s, verbRows)}
      />
    );
  }

  if (view === "result" && result) {
    const following = IRREGULAR_STAGES[IRREGULAR_STAGES.indexOf(stage) + 1];
    const canGoOn = result.passed && !!following && stageIsUnlocked(verbRows, following) && !isVerbStagePassed(verbRows, following);
    return (
      <div className="mx-auto flex min-h-[100dvh] max-w-[560px] flex-col px-4 pb-6 pt-3 md:pt-8">
        <TopBar onClose={() => show("verb")} closeLabel="Close" />
        <div className="flex flex-1 flex-col justify-center pop">
          <p className="label">
            {verb.base} · {STEPS[stage].title}
          </p>
          <h1 className="headword mt-2 text-[34px] leading-tight">{result.passed ? "Step done" : "Not there yet"}</h1>
          <p className="mt-2 text-[16px] text-mute">
            {stage === "discover"
              ? "You've met all three forms."
              : `${result.correct} of ${result.total} right.${result.passed ? "" : " Practise the forms you missed, then try again."}`}
          </p>
          <ul className="card mt-6 divide-y divide-line">
            {VERB_FORMS.map((form) => {
              const ok = verbRows.find((row) => row.form === form)?.stages[stage]?.passed;
              return (
                <li key={form} className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="min-w-0">
                    <span className="block text-[13px] text-mute">{FORM_NAME[form]}</span>
                    <span className="block font-serif text-[20px] font-bold">{formOf(verb, form)}</span>
                  </span>
                  <span className={`inline-flex items-center gap-1.5 text-[14px] font-medium ${ok ? "text-ok" : "text-bad"}`}>
                    {ok && <Icon name="check" size={16} />}
                    {ok ? "Passed" : "Needs practice"}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="flex flex-col gap-2 pt-6">
          {!result.passed && stage !== "discover" && (
            <button type="button" autoFocus className="btn btn-primary w-full" onClick={() => startStage(verb, stage, verbRows, result.retry)}>
              Practise the missed forms
            </button>
          )}
          {canGoOn && (
            <button type="button" autoFocus className="btn btn-primary w-full" onClick={() => startStage(verb, following, verbRows)}>
              Next: {STEPS[following].title} <Icon name="arrow" size={18} />
            </button>
          )}
          <button type="button" className={`btn w-full ${!canGoOn && result.passed ? "btn-primary" : "btn-ghost"}`} onClick={() => show("verb")}>
            Back to {verb.base}
          </button>
          <button type="button" className="tap min-h-11 text-[15px] text-mute hover:text-ink" onClick={() => show("home")}>
            All verbs
          </button>
        </div>
      </div>
    );
  }

  // Lesson
  const total = questions.length;
  const passageChecked = stage === "master" && questions.length > 0 && questions.every((q) => checked[q.id] !== undefined);
  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-[640px] flex-col px-4 pb-6 pt-3 md:pt-8">
      <TopBar
        onClose={() => show("verb")}
        closeLabel={`Leave and go back to ${verb.base}`}
        index={stage === "master" ? (passageChecked ? total : 0) : index + (answered ? 1 : 0)}
        total={total}
        count={stage === "master" || intro ? undefined : `${Math.min(index + 1, total)}/${total}`}
      />

      <div className="flex flex-1 flex-col pt-6" key={`${stage}-${intro}-${index}`}>
        <p className="label">
          {STEPS[stage].title} · <span lang="tr">{verb.meaning}</span>
        </p>

        {total === 0 && (
          <div className="flex flex-1 flex-col pop">
            <p className="mt-4 text-[16px]">Every form has already passed this step.</p>
            <button type="button" className="btn btn-primary mt-auto w-full" onClick={() => show("verb")}>
              Back to {verb.base}
            </button>
          </div>
        )}

        {intro && total > 0 && <UnderstandIntro verb={verb} onStart={() => setIntro(false)} />}

        {!intro && stage === "master" && total > 0 && (
          <Passage
            verb={verb}
            questions={questions}
            typed={typed}
            setTyped={setTyped}
            checked={checked}
            saving={saving}
            onCheck={checkPassage}
            onDone={() => void finish(stage, answers, attempts)}
          />
        )}

        {!intro && stage !== "master" && current && (
          <Question
            verb={verb}
            q={current}
            answered={answered}
            correct={checked[current.id]}
            marks={checked}
            picked={picked[current.id]}
            typed={typed}
            setTyped={setTyped}
            last={index + 1 >= total}
            saving={saving}
            onChoose={choose}
            onSubmit={submitTyped}
            onNext={next}
          />
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Home: the next verb and the whole list

function Home({
  catalog,
  progress,
  filter,
  setFilter,
  query,
  setQuery,
  onOpen,
}: {
  catalog: IrregularVerb[];
  progress: IrregularFormProgress[];
  filter: Filter;
  setFilter: (f: Filter) => void;
  query: string;
  setQuery: (q: string) => void;
  onOpen: (base: string) => void;
}) {
  const [shown, setShown] = useState(40);
  const [level, setLevel] = useState<VerbLevel | "all">("all");
  const up = useMemo(() => pickNextVerb(catalog, progress), [catalog, progress]);
  const stats = useMemo(() => {
    const rows = new Map<string, IrregularFormProgress[]>();
    for (const verb of catalog) rows.set(verb.base, rowsFor(verb.base, progress));
    const started = new Set(progress.map((row) => row.verb));
    const due = new Set(reviewDue(progress).map((row) => row.verb));
    const done = new Set(catalog.filter((verb) => isVerbStagePassed(rows.get(verb.base)!, "master")).map((verb) => verb.base));
    return { rows, started, due, done };
  }, [catalog, progress]);

  const list = useMemo(() => {
    const en = query.trim().toLowerCase();
    const tr = query.trim().toLocaleLowerCase("tr");
    return [...catalog]
      .sort((a, b) => a.base.localeCompare(b.base))
      .filter((verb) => {
        if (level !== "all" && verb.level !== level) return false;
        if (filter === "learning" && !(stats.started.has(verb.base) && !stats.done.has(verb.base))) return false;
        if (filter === "review" && !stats.due.has(verb.base)) return false;
        if (filter === "done" && !stats.done.has(verb.base)) return false;
        if (!en) return true;
        return [verb.base, ...verb.past, ...verb.participle].some((w) => w.toLowerCase().startsWith(en)) || verb.meaning.toLocaleLowerCase("tr").includes(tr);
      });
  }, [catalog, filter, level, query, stats]);

  useEffect(() => setShown(40), [filter, level, query]);
  const levelCount = useMemo(() => Object.fromEntries(VERB_LEVELS.map((l) => [l, catalog.filter((verb) => verb.level === l).length])), [catalog]);

  const upRows = up ? rowsFor(up.verb.base, progress) : [];
  const upStage = up ? nextStage(upRows) : null;
  const learning = stats.started.size - stats.done.size;
  const filterLabel: Record<Filter, string> = {
    all: "All",
    learning: learning ? `Learning · ${learning}` : "Learning",
    review: stats.due.size ? `To review · ${stats.due.size}` : "To review",
    done: stats.done.size ? `Learned · ${stats.done.size}` : "Learned",
  };

  return (
    <div className="mx-auto flex max-w-[720px] flex-col px-4 pb-12 pt-3 md:pt-8">
      <Link href="/practice" className="tap -ml-2 inline-flex min-h-11 items-center gap-1.5 self-start rounded-lg px-2 text-[15px] text-mute hover:text-ink">
        <Icon name="back" size={18} /> Practice
      </Link>

      <header className="mt-3 rise">
        <h1 className="headword text-[34px] leading-tight md:text-[40px]">Irregular verbs</h1>
        <p className="mt-1.5 max-w-[520px] text-[16px] text-mute">
          {catalog.length} verbs from A1 to B2, one at a time. Each verb goes through six short steps, and forms you miss come back for review.
        </p>
      </header>

      {up && (
        <section className="card mt-6 overflow-hidden rise" aria-label={up.review ? "Review" : "Up next"}>
          <div className="p-5 md:p-6">
            <p className="label">{up.review ? "Ready to review" : stats.started.has(up.verb.base) ? "Pick up where you left off" : "Up next"}</p>
            <p className="mt-2 font-serif text-[30px] font-bold leading-tight md:text-[34px]">
              {up.verb.base}
              <span className="font-normal text-mute">
                {" "}
                · {up.verb.past[0]} · {up.verb.participle[0]}
              </span>
            </p>
            <p className="mt-1 text-[16px] text-mute">
              <LevelTag level={up.verb.level} /> <span lang="tr">{up.verb.meaning}</span>
            </p>
            <StepBar rows={upRows} className="mt-4" />
            <p className="mt-2 text-[14px] text-mute">
              {upStage ? `Step ${IRREGULAR_STAGES.indexOf(upStage) + 1} of 6 · ${up.review ? "Review: write the forms" : STEPS[upStage].title}` : "All six steps done"}
            </p>
          </div>
          <button type="button" className="btn btn-primary w-full rounded-none" onClick={() => onOpen(up.verb.base)}>
            {up.review ? "Review now" : stats.started.has(up.verb.base) ? "Continue" : "Start"} <Icon name="arrow" size={18} />
          </button>
        </section>
      )}

      <dl className="mt-4 grid grid-cols-3 divide-x divide-line rounded-2xl border border-line text-center rise">
        {(
          [
            ["Started", stats.started.size],
            ["To review", stats.due.size],
            ["Learned", stats.done.size],
          ] as const
        ).map(([label, n]) => (
          <div key={label} className="px-2 py-3">
            <dt className="text-[13px] text-mute">{label}</dt>
            <dd className="font-serif text-[24px] font-bold tabular-nums">{n}</dd>
          </div>
        ))}
      </dl>

      <section className="mt-10" aria-labelledby="all-verbs">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="all-verbs" className="text-[19px] font-semibold">
            All verbs
          </h2>
          <span className="text-[14px] text-mute">{list.length}</span>
        </div>
        <div className="relative mt-3">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mute">
            <Icon name="search" size={18} />
          </span>
          <input {...NO_FILL}
            className="input pl-10"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search in English or Turkish"
            aria-label="Search verbs"
            autoCapitalize="none"
            spellCheck={false}
          />
        </div>
        <div role="radiogroup" aria-label="Show" className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              role="radio"
              aria-checked={filter === f}
              onClick={() => setFilter(f)}
              className={`tap min-h-[38px] shrink-0 rounded-full border px-3.5 text-[14px] font-medium transition-colors ${filter === f ? "border-co bg-co text-white dark:text-paper" : "border-line text-mute hover:bg-soft hover:text-ink"}`}
            >
              {filterLabel[f]}
            </button>
          ))}
        </div>
        <div role="radiogroup" aria-label="Level" className="mt-1.5 flex gap-1.5 overflow-x-auto pb-1">
          {(["all", ...VERB_LEVELS] as const).map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={level === l}
              onClick={() => setLevel(l)}
              className={`tap min-h-[38px] shrink-0 rounded-full border px-3.5 text-[14px] font-medium transition-colors ${level === l ? "border-ink bg-ink text-paper" : "border-line text-mute hover:bg-soft hover:text-ink"}`}
            >
              {l === "all" ? "All levels" : `${l} · ${levelCount[l]}`}
            </button>
          ))}
        </div>

        {list.length ? (
          <ul className="card mt-3 divide-y divide-line overflow-hidden">
            {list.slice(0, shown).map((verb) => {
              const due = stats.due.has(verb.base);
              const done = stats.done.has(verb.base);
              return (
                <li key={verb.base}>
                  <button type="button" onClick={() => onOpen(verb.base)} className="tap flex min-h-[64px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-soft">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[16px]">
                        <b className="font-semibold">{verb.base}</b>
                        <span className="text-mute">
                          {" "}
                          · {verb.past.join("/")} · {verb.participle.join("/")}
                        </span>
                      </span>
                      <span className="flex items-center gap-1.5 text-[14px] text-mute">
                        <LevelTag level={verb.level} />
                        <span lang="tr" className="truncate">
                          {verb.meaning}
                        </span>
                      </span>
                    </span>
                    {due ? (
                      <span className="shrink-0 rounded-md bg-warnbg px-2 py-0.5 text-[12px] font-medium text-warn">Review</span>
                    ) : done ? (
                      <span className="shrink-0 text-ok">
                        <Icon name="check" size={18} />
                        <span className="sr-only">Learned</span>
                      </span>
                    ) : stats.started.has(verb.base) ? (
                      <StepBar rows={stats.rows.get(verb.base)!} compact className="w-[54px] shrink-0" />
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-6 text-center text-[15px] text-mute">
            {query
              ? "No verb matches your search."
              : filter === "review"
                ? "Nothing to review right now."
                : filter === "done"
                  ? "No verb has gone through all six steps yet."
                  : "You haven't started a verb yet."}
          </p>
        )}
        {list.length > shown && (
          <button type="button" className="btn btn-ghost mt-3 w-full" onClick={() => setShown((n) => n + 60)}>
            Show more
          </button>
        )}
      </section>
    </div>
  );
}

function LevelTag({ level }: { level: VerbLevel }) {
  return (
    <span className="inline-flex shrink-0 items-center rounded-md border border-line px-1.5 text-[11px] font-semibold leading-[18px] text-mute">
      <span className="sr-only">Level </span>
      {level}
    </span>
  );
}

/** One sentence per form, picked at random from the verb's examples. */
function pickExamples(verb: IrregularVerb) {
  return VERB_FORMS.map((form) => {
    const rows = verb.pool.filter((item) => item.form === form);
    return rows.length ? rows[Math.floor(Math.random() * rows.length)] : verb.examples.find((item) => item.form === form)!;
  });
}

function StepBar({ rows, compact = false, className = "" }: { rows: IrregularFormProgress[]; compact?: boolean; className?: string }) {
  const done = stepsDone(rows);
  return (
    <span className={`flex gap-1 ${className}`} role="img" aria-label={`${done} of 6 steps done`}>
      {IRREGULAR_STAGES.map((stage, i) => (
        <span key={stage} className={`${compact ? "h-1.5" : "h-2"} flex-1 rounded-full transition-colors ${i < done ? "bg-co" : "bg-line"}`} />
      ))}
    </span>
  );
}

// ---------------------------------------------------------------------------
// One verb: its forms, examples and steps

function VerbSheet({
  verb,
  rows,
  saving,
  onBack,
  onDiscover,
  onStart,
}: {
  verb: IrregularVerb;
  rows: IrregularFormProgress[];
  saving: boolean;
  onBack: () => void;
  onDiscover: () => void;
  onStart: (stage: IrregularStage) => void;
}) {
  const upcoming = nextStage(rows);
  const due = reviewDue(rows).length > 0;
  const [shownExamples, setShownExamples] = useState(() => pickExamples(verb));
  useEffect(() => setShownExamples(pickExamples(verb)), [verb]);
  const primary = upcoming === "discover" ? "I've learned these forms" : upcoming ? `${due ? "Review" : "Next"}: ${STEPS[upcoming].title}` : "Practise again";

  return (
    <div className="mx-auto flex max-w-[640px] flex-col px-4 pt-3 md:pt-8">
      <button type="button" onClick={onBack} className="tap -ml-2 inline-flex min-h-11 items-center gap-1.5 self-start rounded-lg px-2 text-[15px] text-mute hover:text-ink">
        <Icon name="back" size={18} /> All verbs
      </button>

      <header className="mt-3 flex items-start justify-between gap-3 pop">
        <div className="min-w-0">
          <h1 className="headword break-words text-[40px] leading-tight">{verb.base}</h1>
          <p className="mt-1 flex items-center gap-2 text-[18px]">
            <LevelTag level={verb.level} />
            <span lang="tr">{verb.meaning}</span>
          </p>
        </div>
        <SpeakButton text={`${verb.base}, ${verb.past[0]}, ${verb.participle[0]}`} label="Listen to all three forms" />
      </header>

      <section className="card mt-6 grid grid-cols-3 divide-x divide-line pop" aria-label="The three forms">
        {VERB_FORMS.map((form) => {
          const words = formsOf(verb, form);
          const ipa = form === "v1" ? [verb.ipa.v1] : form === "v2" ? verb.ipa.v2 : verb.ipa.v3;
          return (
            <div key={form} className="flex min-w-0 flex-col px-3 py-4 md:px-4">
              <span className="text-[12px] font-medium text-mute">
                {form.toUpperCase()}
                <span className="hidden sm:inline"> · {FORM_NAME[form]}</span>
              </span>
              <span className="mt-1.5 break-words font-serif text-[22px] font-bold leading-tight md:text-[26px]">{words[0]}</span>
              {words.length > 1 && <span className="text-[13px] text-mute">or {words.slice(1).join(", ")}</span>}
              {ipa[0] && <span className="mt-1 truncate font-mono text-[12px] text-mute">{ipa[0]}</span>}
              <span className="mt-auto pt-3">
                <SpeakButton text={words[0]} label={`Listen to ${words[0]}`} />
              </span>
            </div>
          );
        })}
      </section>
      <p className="mt-2 text-[14px] text-mute">{PATTERN_NOTE[verb.pattern]}</p>

      <section className="mt-8" aria-labelledby="in-use">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="in-use" className="text-[17px] font-semibold">
            In a sentence
          </h2>
          <span className="text-[14px] text-mute">{verb.pool.length} examples</span>
        </div>
        <ul className="mt-3 flex flex-col gap-2" aria-live="polite">
          {shownExamples.map((ex) => (
            <li key={ex.form} className="flex items-center gap-3 rounded-xl bg-soft py-2 pl-4 pr-2">
              <span className="w-7 shrink-0 text-[12px] font-semibold text-mute">{ex.form.toUpperCase()}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] leading-relaxed">{highlight(ex.sentence, ex.target)}</span>
                {ex.translation && (
                  <span lang="tr" className="mt-0.5 block text-[14px] text-mute">
                    {ex.translation}
                  </span>
                )}
              </span>
              <SpeakButton text={ex.sentence} label={`Listen to the ${ex.form.toUpperCase()} sentence`} />
            </li>
          ))}
        </ul>
        {verb.pool.length > 3 && (
          <button type="button" className="btn btn-ghost mt-2 w-full" onClick={() => setShownExamples(pickExamples(verb))}>
            <Icon name="refresh" size={17} /> Other examples
          </button>
        )}
      </section>

      <section className="mt-8" aria-labelledby="steps">
        <div className="flex items-baseline justify-between">
          <h2 id="steps" className="text-[17px] font-semibold">
            Steps
          </h2>
          <span className="text-[14px] text-mute">{stepsDone(rows)} of 6 done</span>
        </div>
        <ol className="card mt-3 divide-y divide-line overflow-hidden">
          {IRREGULAR_STAGES.map((stage, i) => {
            const passed = isVerbStagePassed(rows, stage);
            const open = stageIsUnlocked(rows, stage);
            const isNext = stage === upcoming;
            const canRun = open && stage !== "discover";
            const inner = (
              <>
                <span
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[13px] font-semibold ${passed ? "bg-co text-white dark:text-paper" : isNext ? "border-2 border-co text-co" : "bg-soft text-mute"}`}
                  aria-hidden="true"
                >
                  {passed ? <Icon name="check" size={15} /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-[15px] font-medium ${open ? "" : "text-mute"}`}>{STEPS[stage].title}</span>
                  <span className="block text-[13px] text-mute">{STEPS[stage].text}</span>
                </span>
                <span className="shrink-0 text-[13px] text-mute">
                  {passed ? (
                    <span className="sr-only">Done</span>
                  ) : isNext ? (
                    <span className="font-medium text-co">Next</span>
                  ) : !open ? (
                    <span className="inline-flex items-center">
                      <Icon name="lock" size={14} />
                      <span className="sr-only">Locked</span>
                    </span>
                  ) : null}
                </span>
              </>
            );
            return (
              <li key={stage}>
                {canRun ? (
                  <button type="button" onClick={() => onStart(stage)} disabled={saving} className="tap flex min-h-[60px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-soft">
                    {inner}
                  </button>
                ) : (
                  <div className="flex min-h-[60px] items-center gap-3 px-4 py-2.5">{inner}</div>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <div className="sticky bottom-0 -mx-4 mt-6 bg-paper/95 px-4 pb-4 pt-3 backdrop-blur">
        <button type="button" className="btn btn-primary w-full" disabled={saving} onClick={() => (upcoming === "discover" ? onDiscover() : onStart(upcoming ?? "recall"))}>
          {primary} <Icon name="arrow" size={18} />
        </button>
        {!upcoming && <p className="mt-2 text-center text-[13px] text-mute">All six steps done. Reviews come back on their own.</p>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Lesson parts

function TopBar({ onClose, closeLabel, index, total, count }: { onClose: () => void; closeLabel: string; index?: number; total?: number; count?: string }) {
  return (
    <header className="flex items-center gap-3">
      <button type="button" onClick={onClose} aria-label={closeLabel} className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-soft">
        <Icon name="close" />
      </button>
      {total !== undefined && index !== undefined ? (
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-soft" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={index}>
          <div className="h-full rounded-full bg-co transition-[width] duration-300" style={{ width: `${total ? (index / total) * 100 : 0}%` }} />
        </div>
      ) : (
        <span className="flex-1" />
      )}
      {count && <span className="w-12 text-right text-[14px] tabular-nums text-mute">{count}</span>}
    </header>
  );
}

function UnderstandIntro({ verb, onStart }: { verb: IrregularVerb; onStart: () => void }) {
  const rows: { form: VerbForm; use: string; example: ReactNode }[] = [
    { form: "v1", use: "After can, will and to, and for habits.", example: <>I can <b className="text-co">{verb.base}</b>.</> },
    { form: "v2", use: "A finished action in the past.", example: <>Yesterday, I <b className="text-co">{verb.past[0]}</b>.</> },
    { form: "v3", use: "After have, has and had, and in the passive.", example: <>I have <b className="text-co">{verb.participle[0]}</b>.</> },
  ];
  return (
    <div className="flex flex-1 flex-col pop">
      <h1 className="headword mt-3 text-[30px] leading-tight">Each form has its own job</h1>
      <ul className="card mt-5 divide-y divide-line">
        {rows.map((row) => (
          <li key={row.form} className="px-4 py-3.5">
            <p className="text-[13px] font-medium text-mute">
              {row.form.toUpperCase()} · {FORM_NAME[row.form]}
            </p>
            <p className="mt-0.5 text-[15px]">{row.use}</p>
            <p className="mt-1 font-serif text-[19px]">{row.example}</p>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[15px] text-mute">
        Regular verbs add -ed: play, played, played. Irregular verbs change in their own way: {verb.base}, {verb.past[0]}, {verb.participle[0]}.
      </p>
      <button type="button" autoFocus className="btn btn-primary mt-auto w-full" onClick={onStart}>
        Start the questions
      </button>
    </div>
  );
}

function Question({
  verb,
  q,
  answered,
  correct,
  marks,
  picked,
  typed,
  setTyped,
  last,
  saving,
  onChoose,
  onSubmit,
  onNext,
}: {
  verb: IrregularVerb;
  q: IrregularQuestion;
  answered: boolean;
  correct: boolean | undefined;
  marks: Record<string, boolean>;
  picked: string | undefined;
  typed: Typed;
  setTyped: (fn: (old: Typed) => Typed) => void;
  last: boolean;
  saving: boolean;
  onChoose: (option: string) => void;
  onSubmit: (giveUp?: boolean) => void;
  onNext: () => void;
}) {
  const allThree = q.type === "recall" && q.answer.includes("|");
  const choose = useRef(onChoose);
  const go = useRef(onNext);
  choose.current = onChoose;
  go.current = onNext;

  useEffect(() => {
    if (q.type !== "choice") return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.tagName === "INPUT") return;
      const n = Number(e.key);
      if (!answered && q.options && n >= 1 && n <= q.options.length) choose.current(q.options[n - 1]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [q, answered]);

  const ready = allThree ? VERB_FORMS.every((f) => typed[`${q.id}:${f}`]?.trim()) : !!typed[q.id]?.trim();
  const nextLabel = last ? "See the result" : "Next";

  if (q.type === "choice") {
    return (
      <div className="flex flex-1 flex-col pop">
        <h1 className="mt-3 text-[21px] font-semibold leading-snug">{withTurkish(q.prompt, verb.meaning)}</h1>
        {q.sentence && <p className="mt-4 font-serif text-[23px] leading-relaxed">{sentenceWithBlank(q.sentence)}</p>}
        <div className="mt-6 flex flex-col gap-2.5">
          {q.options?.map((option, i) => {
            const isAnswer = q.accepted.some((a) => a.toLowerCase() === option.toLowerCase());
            const tone = answered ? (isAnswer ? "border-ok bg-okbg" : picked === option ? "border-bad bg-badbg" : "opacity-60") : "hover:border-co";
            return (
              <button key={option} type="button" disabled={answered} onClick={() => onChoose(option)} className={`tap card flex min-h-[56px] items-center gap-3 px-4 text-left text-[17px] font-medium ${tone}`}>
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-soft text-[13px] text-mute">{i + 1}</span>
                <span>{option}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-auto pt-6">
          {answered ? (
            <>
              <Feedback correct={!!correct} answer={q.answer} explanation={q.explanation} showAnswer={!correct} />
              <button type="button" autoFocus disabled={saving} className="btn btn-primary mt-4 w-full" onClick={() => go.current()}>
                {nextLabel}
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-ghost w-full" onClick={() => onChoose("")}>
              I don&apos;t know
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <form autoComplete="off"
      className="flex flex-1 flex-col pop"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        if (answered) onNext();
        else if (ready) onSubmit();
      }}
    >
      <h1 className="mt-3 text-[21px] font-semibold leading-snug">{allThree ? "Write all three forms." : `Write the ${FORM_NAME[q.form].toLowerCase()}.`}</h1>
      <div className="mt-5 grid grid-cols-3 gap-2">
        {VERB_FORMS.map((form, i) => {
          const open = allThree || form === q.form;
          const key = allThree ? `${q.id}:${form}` : q.id;
          const mark = allThree ? marks[`${q.id}:${form}`] : correct;
          return (
            <div key={form} className="flex min-w-0 flex-col">
              <label htmlFor={`f-${form}`} className="text-[12px] font-medium text-mute">
                {form.toUpperCase()}
                <span className="sr-only"> · {FORM_NAME[form]}</span>
              </label>
              {open ? (
                <input {...NO_FILL}
                  id={`f-${form}`}
                  className={`input mt-1 px-3 text-[18px] ${answered ? (mark ? "border-ok" : "border-bad") : ""}`}
                  value={typed[key] ?? ""}
                  onChange={(e) => setTyped((old) => ({ ...old, [key]: e.target.value }))}
                  autoFocus={allThree ? i === 0 : true}
                  readOnly={answered}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint={allThree && i < 2 ? "next" : "done"}
                />
              ) : (
                <span id={`f-${form}`} className="mt-1 flex min-h-[48px] items-center truncate rounded-xl bg-soft px-3 font-serif text-[18px] font-bold">
                  {formOf(verb, form)}
                </span>
              )}
              {answered && open && !mark && <span className="mt-1 truncate text-[14px] font-semibold text-ok">{formsOf(verb, form).join(" / ")}</span>}
            </div>
          );
        })}
      </div>
      <div className="mt-auto pt-6">
        {answered ? (
          <>
            <Feedback correct={!!correct} answer="" explanation={`${verb.base}, ${verb.past.join(" / ")}, ${verb.participle.join(" / ")}`} showAnswer={false} />
            <button type="submit" autoFocus disabled={saving} className="btn btn-primary mt-4 w-full">
              {nextLabel}
            </button>
          </>
        ) : (
          <div className="flex flex-col gap-2">
            <button type="submit" className="btn btn-primary w-full" disabled={!ready}>
              Check
            </button>
            <button type="button" className="btn btn-ghost w-full" onClick={() => onSubmit(true)}>
              I don&apos;t know
            </button>
          </div>
        )}
      </div>
    </form>
  );
}

function Feedback({ correct, answer, explanation, showAnswer }: { correct: boolean; answer: string; explanation: string; showAnswer: boolean }) {
  const tone = correct ? "border-ok/30 bg-okbg text-ok" : "border-bad/30 bg-badbg text-bad";
  return (
    <div className={`overflow-hidden rounded-2xl border pop ${tone}`} role="status">
      <p className="flex items-center gap-2 px-4 pt-3 font-semibold">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-paper/70" aria-hidden="true">
          <Icon name={correct ? "check" : "close"} size={14} />
        </span>
        {correct ? (
          "Right"
        ) : showAnswer ? (
          <span>
            The answer: <span className="text-ink">{answer}</span>
          </span>
        ) : (
          "Not quite"
        )}
      </p>
      <p className="px-4 pb-3 pt-1.5 text-[15px] text-ink">{explanation}</p>
    </div>
  );
}

function Passage({
  verb,
  questions,
  typed,
  setTyped,
  checked,
  saving,
  onCheck,
  onDone,
}: {
  verb: IrregularVerb;
  questions: IrregularQuestion[];
  typed: Typed;
  setTyped: (fn: (old: Typed) => Typed) => void;
  checked: Record<string, boolean>;
  saving: boolean;
  onCheck: () => void;
  onDone: () => void;
}) {
  const done = questions.every((q) => checked[q.id] !== undefined);
  const ready = questions.every((q) => typed[q.id]?.trim());
  const right = questions.filter((q) => checked[q.id]).length;
  return (
    <form autoComplete="off"
      className="flex flex-1 flex-col pop"
      onSubmit={(e) => {
        e.preventDefault();
        if (done) onDone();
        else if (ready) onCheck();
      }}
    >
      <h1 className="mt-3 text-[21px] font-semibold leading-snug">Fill in the missing letters.</h1>
      <div className="card mt-5 px-5 py-5">
        <p className="font-serif text-[21px] leading-[2.1]">
          {questions.map((q, i) => {
            const { before, shown, after } = splitMasked(q.sentence ?? "");
            const word = formOf(verb, q.form);
            const mark = checked[q.id];
            const lead = shown.slice(0, shown.indexOf("_"));
            const tail = shown.slice(shown.lastIndexOf("_") + 1);
            return (
              <span key={q.id}>
                {before}
                {done ? (
                  <b className={mark ? "text-ok" : "text-bad"}>
                    {mark ? (
                      word
                    ) : (
                      <>
                        <s className="font-normal opacity-70">
                          {lead}
                          {typed[q.id]}
                          {tail}
                        </s>{" "}
                        <span className="text-ok">{word}</span>
                      </>
                    )}
                  </b>
                ) : (
                  <span className="whitespace-nowrap">
                    {lead}
                    <input {...NO_FILL}
                      className="mx-0.5 inline-block rounded-md border-b-2 border-co bg-soft px-1 text-center font-serif text-[20px] outline-none focus:ring-2 focus:ring-co/30"
                      style={{ width: `${Math.max(2, q.answer.length) + 1.5}ch` }}
                      value={typed[q.id] ?? ""}
                      onChange={(e) => setTyped((old) => ({ ...old, [q.id]: e.target.value }))}
                      maxLength={q.answer.length + 3}
                      autoFocus={i === 0}
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      aria-label={`Missing letters in the ${FORM_NAME[q.form].toLowerCase()}`}
                    />
                    {tail}
                  </span>
                )}
                {after}{" "}
              </span>
            );
          })}
        </p>
      </div>
      {done && (
        <div className="mt-4">
          <Feedback
            correct={right === questions.length}
            answer=""
            showAnswer={false}
            explanation={`${right} of ${questions.length} right. ${verb.base}, ${verb.past[0]}, ${verb.participle[0]}.`}
          />
        </div>
      )}
      <div className="mt-auto pt-6">
        <button type="submit" autoFocus={done} disabled={(!done && !ready) || saving} className="btn btn-primary w-full">
          {done ? "See the result" : "Check"}
        </button>
      </div>
    </form>
  );
}
