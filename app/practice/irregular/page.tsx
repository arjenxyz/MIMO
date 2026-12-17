"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/app/ui/Icon";
import { SpeakButton } from "@/app/ui/SpeakButton";
import { IRREGULAR_VERBS, type IrregularVerb } from "@/lib/content/irregularVerbs";
import {
  applyStageResults,
  createFormProgress,
  isVerbStagePassed,
  reviewDue,
  selectVerbBatch,
  stageIsUnlocked,
  STAGE_THRESHOLDS,
  VERB_FORMS,
  type IrregularAnswer,
  type IrregularAttempt,
  type IrregularFormProgress,
  type IrregularSession,
  type IrregularStage,
  type VerbForm,
} from "@/lib/engine/irregularLearning";
import { buildIrregularQuestions, validateIrregularAnswer, type IrregularQuestion } from "@/lib/engine/irregularExercises";
import { useLearner } from "@/lib/store/LearnerProvider";
import * as remote from "@/lib/store/remote";
import { flushIrregularLearning, readIrregularLearning, saveIrregularLearning } from "@/lib/store/irregularLearning";

type Mode = "home" | "lesson" | "summary" | "list";
const STAGES: { id: IrregularStage; title: string; short: string; description: string }[] = [
  { id: "discover", title: "Discover", short: "Tanı", description: "Fiilin anlamını, sesini ve üç biçimini gör." },
  { id: "understand", title: "Understand", short: "Anla", description: "V1, V2 ve V3'ün nerede kullanıldığını öğren." },
  { id: "recognize", title: "Recognize", short: "Tanı", description: "Doğru biçimleri seç ve yanlış olanı bul." },
  { id: "recall", title: "Recall", short: "Hatırla", description: "Cevaplara bakmadan biçimleri yaz." },
  { id: "apply", title: "Apply", short: "Kullan", description: "Biçimleri zaman ve cümle içinde seç." },
  { id: "master", title: "Master", short: "Ustalaş", description: "Okuma parçasındaki harfleri ve biçimleri tamamla." },
];
const UNDERSTAND_CHOICES = ["V1", "V2", "V3"];

function rowsFor(verb: string, rows: IrregularFormProgress[]) {
  return VERB_FORMS.map((form) => rows.find((row) => row.verb === verb && row.form === form) ?? createFormProgress(verb, form));
}

function nextStage(verbRows: IrregularFormProgress[]): IrregularStage {
  const now = new Date();
  if (reviewDue(verbRows, now).length) return "recall";
  for (const stage of STAGES) {
    if (!isVerbStagePassed(verbRows, stage.id) && stageIsUnlocked(verbRows, stage.id)) return stage.id;
  }
  return "master";
}

function stagePercent(rows: IrregularFormProgress[], stage: IrregularStage, total: number) {
  return total ? Math.round((rows.filter((row) => row.stages[stage]?.passed).length / (total * 3)) * 100) : 0;
}

function highlighted(sentence: string, target: string) {
  const at = sentence.indexOf(target);
  if (at < 0) return sentence;
  return <>{sentence.slice(0, at)}<strong className="rounded bg-hl/70 px-0.5 font-semibold text-ink">{sentence.slice(at, at + target.length)}</strong>{sentence.slice(at + target.length)}</>;
}

function fullForm(verb: IrregularVerb, form: VerbForm) {
  return form === "v1" ? verb.base : form === "v2" ? verb.past[0] : verb.participle[0];
}

function splitMaskedSentence(sentence: string) {
  const blank = sentence.indexOf("_");
  if (blank < 0) return { before: sentence, after: "" };
  let start = blank;
  let end = blank;
  while (start > 0 && /[a-z_]/i.test(sentence[start - 1])) start -= 1;
  while (end < sentence.length && /[a-z_]/i.test(sentence[end])) end += 1;
  const word = sentence.slice(start, end);
  const firstBlank = word.indexOf("_");
  const lastBlank = word.lastIndexOf("_");
  return {
    before: sentence.slice(0, start) + word.slice(0, firstBlank),
    after: word.slice(lastBlank + 1) + sentence.slice(end),
  };
}

export default function IrregularVerbsPage() {
  const { user } = useLearner();
  const [catalog, setCatalog] = useState(IRREGULAR_VERBS);
  const [progress, setProgress] = useState<IrregularFormProgress[]>([]);
  const [mode, setMode] = useState<Mode>("home");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [stage, setStage] = useState<IrregularStage>("discover");
  const [session, setSession] = useState<IrregularSession | null>(null);
  const [questions, setQuestions] = useState<IrregularQuestion[]>([]);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [choice, setChoice] = useState("");
  const [textAnswers, setTextAnswers] = useState<Record<string, string>>({});
  const [allForms, setAllForms] = useState<Record<VerbForm, string>>({ v1: "", v2: "", v3: "" });
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [answers, setAnswers] = useState<IrregularAnswer[]>([]);
  const [attempts, setAttempts] = useState<IrregularAttempt[]>([]);
  const [retryForms, setRetryForms] = useState<VerbForm[]>([]);
  const [summary, setSummary] = useState<{ passed: boolean; correct: number; total: number } | null>(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const timer = useRef(Date.now());
  const userId = user?.id ?? null;

  const verb = selectedId ? catalog.find((item) => item.base === selectedId) ?? null : null;
  const verbRows = verb ? rowsFor(verb.base, progress) : [];
  const currentQuestion = questions[questionIndex] ?? null;
  const filteredVerbs = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("tr");
    return catalog.filter((item) => !q || `${item.base} ${item.meaning}`.toLocaleLowerCase("tr").includes(q));
  }, [catalog, query]);
  const due = reviewDue(progress);
  const dueVerbs = new Set(due.map((row) => row.verb));
  const mastered = catalog.filter((item) => isVerbStagePassed(rowsFor(item.base, progress), "master")).length;

  useEffect(() => {
    let active = true;
    setLoading(true);
    void Promise.all([readIrregularLearning(userId), remote.irregularCatalog()]).then(([learning, cloudCatalog]) => {
      if (!active) return;
      setProgress(learning.progress);
      if (cloudCatalog?.length) setCatalog(cloudCatalog);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [userId]);

  function openVerb(item: IrregularVerb, stageId?: IrregularStage) {
    const rows = rowsFor(item.base, progress);
    setSelectedId(item.base);
    startStage(item, stageId ?? nextStage(rows), rows);
  }

  function continueLearning() {
    const mixed = selectVerbBatch(catalog, progress, 12);
    const item = mixed[0] ?? catalog[0];
    if (item) openVerb(item);
  }

  function startStage(item: IrregularVerb, stageId: IrregularStage, currentRows: IrregularFormProgress[], retryOnly: VerbForm[] = []) {
    if (!stageIsUnlocked(currentRows, stageId)) return;
    const sessionId = crypto.randomUUID();
    const now = new Date().toISOString();
    const newSession: IrregularSession = { id: sessionId, stage: stageId, verbIds: [item.base], startedAt: now, finishedAt: null, correct: 0, total: 0, synced: false };
    const tested = stageId === "understand" ? understandQuestions() : buildIrregularQuestions(stageId, item, catalog);
    const passedForms = new Set(currentRows.filter((row) => row.stages[stageId]?.passed).map((row) => row.form));
    const dueForms = stageId === "recall" ? new Set(reviewDue(currentRows).map((row) => row.form)) : new Set<VerbForm>();
    const targetForms = retryOnly.length ? new Set(retryOnly) : dueForms.size ? dueForms : new Set(VERB_FORMS.filter((form) => !passedForms.has(form)));
    const activeForms = targetForms.size ? targetForms : new Set(VERB_FORMS);
    const relevant = tested.filter((item) => item.answer.includes("|")
      ? stageId === "recall" && activeForms.size === 3
      : activeForms.has(item.form));
    const ordered = stageId === "master"
      ? relevant.sort((a, b) => VERB_FORMS.indexOf(a.form) - VERB_FORMS.indexOf(b.form))
      : relevant;

    setStage(stageId); setSession(newSession); setQuestions(ordered); setQuestionIndex(0);
    setChoice(""); setTextAnswers({}); setAllForms({ v1: "", v2: "", v3: "" }); setChecked({}); setAnswers([]); setAttempts([]); setSummary(null);
    setMode("lesson"); timer.current = Date.now();
    void saveIrregularLearning(userId, [], [], newSession);
  }

  function beginStage(stageId: IrregularStage, retryOnly: VerbForm[] = []) {
    if (verb) startStage(verb, stageId, verbRows, retryOnly);
  }

  function makeAttempt(form: VerbForm, answer: string, expected: string, correct: boolean, exerciseType: string): IrregularAttempt {
    return {
      id: crypto.randomUUID(), sessionId: session?.id ?? crypto.randomUUID(), verb: verb?.base ?? "", stage, form,
      exerciseType, answer: answer.slice(0, 120), expected: expected.slice(0, 120), correct, hintUsed: false,
      ms: Math.max(0, Math.min(3_600_000, Date.now() - timer.current)), at: new Date().toISOString(), synced: false,
    };
  }

  async function finishStage(stageAnswers: IrregularAnswer[], stageAttempts: IrregularAttempt[]) {
    if (!verb || !session) return;
    const currentRows = rowsFor(verb.base, progress);
    const updatedRows = applyStageResults(currentRows, stage, stageAnswers);
    const passedThisSession = VERB_FORMS.every((form) => updatedRows.find((row) => row.form === form)?.stages[stage]?.passed);
    const correctCount = stageAnswers.filter((item) => item.correct).length;
    const finishedSession: IrregularSession = { ...session, finishedAt: new Date().toISOString(), correct: correctCount, total: stageAnswers.length, synced: false };
    await saveIrregularLearning(userId, updatedRows, stageAttempts, finishedSession);
    await flushIrregularLearning(userId);
    setProgress((current) => [...current.filter((row) => !updatedRows.some((next) => next.id === row.id)), ...updatedRows]);
    setRetryForms([...new Set(stageAnswers.filter((answer) => !answer.correct).map((answer) => answer.form))]);
    setSession(finishedSession);
    setSummary({ passed: passedThisSession, correct: correctCount, total: stageAnswers.length });
    setMode("summary");
  }

  function completeDiscover() {
    if (!verb) return;
    const stageAnswers = VERB_FORMS.map((form) => ({ form, correct: true } as IrregularAnswer));
    const stageAttempts = VERB_FORMS.map((form) => makeAttempt(form, fullForm(verb, form), fullForm(verb, form), true, "lesson_review"));
    void finishStage(stageAnswers, stageAttempts);
  }

  function submitQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentQuestion || !verb || checked[currentQuestion.id]) return;
    const q = currentQuestion;
    const values = q.answer.includes("|") ? [allForms.v1, allForms.v2, allForms.v3] : [q.type === "choice" ? choice : textAnswers[q.id] ?? ""];
    if (values.some((value) => !value.trim())) return;
    let nextAnswers: IrregularAnswer[];
    let nextAttempts: IrregularAttempt[];
    let resultMap: Record<string, boolean>;
    if (q.answer.includes("|")) {
      const forms = ["v1", "v2", "v3"] as const;
      const expected = q.answer.split("|");
      const results = forms.map((form, i) => ({ form, correct: (form === "v1" ? [verb.base] : form === "v2" ? verb.past : verb.participle).some((item) => item.toLowerCase() === values[i].trim().toLowerCase()) }));
      nextAnswers = results;
      nextAttempts = results.map((item, i) => makeAttempt(item.form, values[i], expected[i], item.correct, "recall_all"));
      resultMap = { ...Object.fromEntries(results.map((item) => [item.form, item.correct])), [q.id]: results.every((item) => item.correct) };
    } else {
      const raw = values[0];
      const correct = validateIrregularAnswer(q, raw);
      const expected = q.type === "master" ? fullForm(verb, q.form) : q.accepted.join(" / ");
      nextAnswers = [{ form: q.form, correct }];
      nextAttempts = [makeAttempt(q.form, raw, expected, correct, q.type)];
      resultMap = { [q.id]: correct };
    }
    setAnswers((old) => [...old, ...nextAnswers]);
    setAttempts((old) => [...old, ...nextAttempts]);
    setChecked((old) => ({ ...old, ...resultMap }));
    void saveIrregularLearning(userId, [], nextAttempts, session ?? undefined);
  }

  function continueQuestion() {
    if (!currentQuestion || checked[currentQuestion.id] === undefined) return;
    if (questionIndex + 1 >= questions.length) {
      void finishStage(answers, attempts);
      return;
    }
    setQuestionIndex((index) => index + 1); setChoice(""); setTextAnswers({}); setAllForms({ v1: "", v2: "", v3: "" }); timer.current = Date.now();
  }

  function submitMasterPassage() {
    if (!verb || !questions.length || questions.some((q) => !textAnswers[q.id]?.trim())) return;
    const newAnswers: IrregularAnswer[] = [];
    const newAttempts: IrregularAttempt[] = [];
    const resultMap: Record<string, boolean> = {};
    for (const q of questions) {
      const raw = textAnswers[q.id] ?? "";
      const correct = validateIrregularAnswer(q, raw);
      resultMap[q.id] = correct;
      newAnswers.push({ form: q.form, correct });
      newAttempts.push(makeAttempt(q.form, raw, fullForm(verb, q.form), correct, "master_cloze"));
    }
    setAnswers((old) => [...old, ...newAnswers]);
    setAttempts((old) => [...old, ...newAttempts]);
    setChecked(resultMap);
    void saveIrregularLearning(userId, [], newAttempts, session ?? undefined);
  }

  function finishMasterPassage() {
    if (questions.some((q) => checked[q.id] === undefined)) return;
    void finishStage(answers, attempts);
  }

  if (loading) return <div className="grid min-h-[50vh] place-items-center"><span className="spin h-6 w-6 rounded-full border-2 border-co border-t-transparent" aria-label="Yükleniyor" /></div>;

  if (mode === "list") return (
    <div className="flex flex-col gap-4 pop">
      <button type="button" onClick={() => setMode("home")} className="tap inline-flex min-h-10 items-center gap-2 self-start text-[14px] text-mute"><Icon name="back" size={18} /> Irregular verbs</button>
      <div><h1 className="headword text-[32px]">All verbs</h1><p className="mt-1 text-[14px] text-mute">Choose a verb. It always starts at the first unfinished stage.</p></div>
      <input className="input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search English or Turkish" aria-label="Search verbs" />
      <div className="grid gap-2 sm:grid-cols-2">
        {filteredVerbs.map((item) => {
          const p = rowsFor(item.base, progress);
          const passed = STAGES.filter((stageItem) => isVerbStagePassed(p, stageItem.id)).length;
          return <button type="button" key={item.base} onClick={() => openVerb(item)} className="tap card flex min-h-[76px] items-center justify-between gap-3 px-4 py-3 text-left hover:border-co">
            <span className="min-w-0"><b>{item.base}</b><span className="ml-2 text-[14px] text-mute">{item.meaning}</span><span className="mt-1 block text-[12px] text-mute">{item.past[0]} · {item.participle[0]} · {passed}/6 stages</span></span><Icon name="arrow" className="shrink-0 text-co" />
          </button>;
        })}
      </div>
      {!filteredVerbs.length && <p className="py-6 text-center text-mute">No matching verb.</p>}
    </div>
  );

  if (mode === "home") return (
    <div className="flex flex-col gap-5 pop">
      <Link href="/practice" className="tap inline-flex min-h-10 items-center gap-2 self-start text-[14px] text-mute"><Icon name="back" size={18} /> Pratik</Link>
      <header>
        <p className="label">MIMO Academy · Practice</p>
        <h1 className="headword mt-1 text-[34px]">Irregular verbs</h1>
        <p className="mt-2 max-w-[570px] text-[15px] leading-relaxed text-mute">Learn each form, practise it in context, and review it again before you forget it.</p>
      </header>

      <section className="card p-5 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="label">Your learning path</p><h2 className="mt-1 text-[21px] font-semibold">{dueVerbs.size ? `${dueVerbs.size} verbs ready to review` : "Continue with your next verb"}</h2><p className="mt-1 text-[14px] text-mute">The next activity mixes review and new learning.</p></div>
          <span className="rounded-full bg-soft px-3 py-1 text-[13px] text-mute">{mastered}/{catalog.length} mastered</span>
        </div>
        <div className="mt-5 grid gap-2 sm:grid-cols-[1fr_auto]">
          <div className="grid grid-cols-3 gap-2 rounded-xl bg-soft p-3 text-center text-[13px]">
            <span><b className="block text-[20px] text-ink">{catalog.length}</b><span className="text-mute">verbs</span></span>
            <span><b className="block text-[20px] text-ink">6</b><span className="text-mute">stages</span></span>
            <span><b className="block text-[20px] text-ink">{due.length}</b><span className="text-mute">forms due</span></span>
          </div>
          <button type="button" className="btn btn-primary min-h-[58px] px-6" onClick={continueLearning}>Continue learning <Icon name="arrow" size={18} /></button>
        </div>
      </section>

      <section className="grid gap-2 sm:grid-cols-2">
        {STAGES.map((item) => {
          const percent = stagePercent(progress, item.id, catalog.length);
          return <article key={item.id} className="card flex items-center gap-3 px-4 py-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-soft text-[13px] font-bold text-co">{STAGES.indexOf(item) + 1}</span>
            <div className="min-w-0 flex-1"><div className="flex justify-between gap-2"><b>{item.title}</b><span className="text-[12px] text-mute">{percent}%</span></div><p className="truncate text-[13px] text-mute">{item.description}</p><div className="mt-2 h-1 overflow-hidden rounded-full bg-soft"><div className="h-full rounded-full bg-co" style={{ width: `${percent}%` }} /></div></div>
          </article>;
        })}
      </section>

      <section className="rounded-2xl bg-soft p-4 text-[14px] leading-relaxed text-mute">
        <b className="text-ink">How progress works</b><p className="mt-1">V1, V2 and V3 have separate progress. A verb moves forward only after all three forms pass the current stage. Missed forms get focused practice and an earlier review.</p>
      </section>
      <button type="button" onClick={() => setMode("list")} className="tap card flex min-h-[58px] items-center justify-between px-4 text-left hover:border-co"><span><b>Browse the verb library</b><span className="ml-2 text-[14px] text-mute">{catalog.length} verbs · {progress.length} form records saved</span></span><Icon name="arrow" className="text-co" /></button>
    </div>
  );

  if (!verb) return <button type="button" onClick={() => setMode("home")} className="btn btn-ghost">Return to learning path</button>;
  const next = STAGES[STAGES.findIndex((item) => item.id === stage) + 1];
  const canMoveForward = next && stageIsUnlocked(rowsFor(verb.base, progress), next.id);

  if (mode === "summary" && summary) return (
    <div className="mx-auto flex min-h-[60vh] max-w-[620px] flex-col justify-center gap-5 pop">
      <button type="button" onClick={() => setMode("home")} className="tap inline-flex min-h-10 items-center gap-2 self-start text-[14px] text-mute"><Icon name="back" size={18} /> Learning path</button>
      <section className="card p-6 md:p-8">
        <p className="label">{stage.toUpperCase()} · stage result</p>
        <h1 className="headword mt-2 text-[32px]">{summary.passed ? "Stage complete" : "Review this skill"}</h1>
        <p className="mt-2 text-[15px] text-mute">{summary.correct} of {summary.total} form checks were correct. Progress is saved for each form.</p>
        <div className="mt-5 grid grid-cols-3 gap-2">
          {VERB_FORMS.map((form) => {
            const result = verbRows.find((row) => row.form === form)?.stages[stage];
            return <div key={form} className="rounded-xl bg-soft p-3 text-center"><b className="block">{form.toUpperCase()}</b><span className="text-[13px] text-mute">{result?.passed ? "Passed" : "Needs review"}</span></div>;
          })}
        </div>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          {!summary.passed && <button type="button" className="btn btn-primary flex-1" onClick={() => beginStage(stage, retryForms)}>Practise missed forms</button>}
          {summary.passed && canMoveForward && <button type="button" className="btn btn-primary flex-1" onClick={() => beginStage(next.id)}>Continue to {next.title} <Icon name="arrow" size={18} /></button>}
          {summary.passed && !canMoveForward && <button type="button" className="btn btn-primary flex-1" onClick={() => setMode("home")}>Back to learning path</button>}
          <button type="button" className="btn btn-ghost" onClick={() => setMode("home")}>Choose another verb</button>
        </div>
      </section>
    </div>
  );

  const stageIndex = STAGES.findIndex((item) => item.id === stage);
  const currentMeta = STAGES[stageIndex];
  const thisStagePassed = isVerbStagePassed(verbRows, stage);

  return (
    <div className="mx-auto flex max-w-[760px] flex-col gap-5 pop">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={() => { setMode("home"); setSummary(null); }} className="tap inline-flex min-h-10 items-center gap-2 text-[14px] text-mute"><Icon name="back" size={18} /> Learning path</button>
        <span className="rounded-full bg-soft px-3 py-1 text-[12px] font-medium text-mute">{verb.base} · {verb.meaning}</span>
      </div>

      <nav className="grid grid-cols-3 gap-2 sm:grid-cols-6" aria-label="Learning stages">
        {STAGES.map((item, i) => {
          const unlocked = stageIsUnlocked(verbRows, item.id);
          const passed = isVerbStagePassed(verbRows, item.id);
          return <button key={item.id} type="button" disabled={!unlocked} onClick={() => beginStage(item.id)} aria-current={stage === item.id ? "step" : undefined} className={`tap rounded-xl border px-2 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${stage === item.id ? "border-co bg-soft text-co" : "border-line bg-paper hover:bg-soft"}`}>
            <span className="flex items-center justify-between text-[12px] text-mute"><span>{String(i + 1).padStart(2, "0")}</span>{passed ? <Icon name="check" size={14} className="text-ok" /> : !unlocked ? <span aria-label="Locked">🔒</span> : null}</span>
            <b className="mt-1 block text-[13px]">{item.title}</b>
          </button>;
        })}
      </nav>

      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
        <div><p className="label">Stage {stageIndex + 1} of 6 · {thisStagePassed ? "Completed" : "In progress"}</p><h1 className="headword mt-1 text-[32px]">{currentMeta.title}</h1><p className="mt-1 text-[14px] text-mute">{currentMeta.description}</p></div>
        <div className="text-right text-[12px] text-mute">Pass score <b className="text-ink">{Math.round(STAGE_THRESHOLDS[stage] * 100)}%</b></div>
      </header>

      {stage === "discover" && <DiscoverStage verb={verb} onComplete={completeDiscover} passed={thisStagePassed} />}
      {stage === "understand" && <UnderstandGuide verb={verb} />}
      {["understand", "recognize", "recall", "apply"].includes(stage) && currentQuestion && (
        <ExerciseStage
          verb={verb} stage={stage as "understand" | "recognize" | "recall" | "apply"} question={currentQuestion} index={questionIndex} total={questions.length}
          choice={choice} setChoice={setChoice} textAnswers={textAnswers} setTextAnswers={setTextAnswers} allForms={allForms} setAllForms={setAllForms}
          checked={checked} onSubmit={submitQuestion} onNext={continueQuestion} questionResult={checked[currentQuestion.id]}
          formResults={checked} showFinal={questionIndex + 1 === questions.length}
        />
      )}
      {stage === "master" && questions.length > 0 && (
        <MasterStage verb={verb} questions={questions} checked={checked} textAnswers={textAnswers} setTextAnswers={setTextAnswers} onSubmit={submitMasterPassage} onComplete={finishMasterPassage} />
      )}
      {stage !== "discover" && stage !== "understand" && questions.length === 0 && <p className="card p-5 text-mute">All forms in this stage are already passed. You can review an earlier stage or return to your path.</p>}
    </div>
  );
}

function understandQuestions(): IrregularQuestion[] {
  return [
    { id: "understand-v1", type: "choice", form: "v1", prompt: "After ‘can’, which form do we use?", sentence: "I can ___ now.", options: UNDERSTAND_CHOICES, answer: "V1", accepted: ["V1"], explanation: "Use the base form after a modal verb: can write, can go." },
    { id: "understand-v2", type: "choice", form: "v2", prompt: "Which form follows a finished past time?", sentence: "Yesterday, I ___.", options: UNDERSTAND_CHOICES, answer: "V2", accepted: ["V2"], explanation: "Past Simple uses V2 for a finished past action." },
    { id: "understand-v3", type: "choice", form: "v3", prompt: "Which form follows have or has?", sentence: "I have ___.", options: UNDERSTAND_CHOICES, answer: "V3", accepted: ["V3"], explanation: "Present Perfect uses have or has + V3. Past Perfect uses had + V3; passive voice uses be + V3." },
  ];
}

function DiscoverStage({ verb, onComplete, passed }: { verb: IrregularVerb; onComplete: () => void; passed: boolean }) {
  const forms = [
    { id: "v1" as const, title: "V1", label: "Base form", word: verb.base, ipa: [verb.ipa.v1], meaning: verb.meaning },
    { id: "v2" as const, title: "V2", label: "Past Simple", word: verb.past[0], ipa: verb.ipa.v2, meaning: "Finished past action" },
    { id: "v3" as const, title: "V3", label: "Past Participle", word: verb.participle[0], ipa: verb.ipa.v3, meaning: "Used with have / has / had or be" },
  ];
  return (
    <div className="flex flex-col gap-5">
      <section className="card p-5 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="label">Meet the verb</p><h2 className="headword mt-1 text-[34px]">{verb.base}</h2><p className="mt-1 text-[16px]">{verb.meaning}</p></div><span className="rounded-full bg-soft px-3 py-1 text-[13px] text-mute">Pattern {verb.pattern}</span></div>
        <div className="mt-5 grid gap-2 sm:grid-cols-3">
          {forms.map((form) => <article key={form.id} className="rounded-2xl bg-soft p-4">
            <div className="flex items-center justify-between"><span className="label">{form.title} · {form.label}</span><SpeakButton text={form.word} label={`Listen to ${form.word}`} /></div>
            <p className="mt-3 font-serif text-[27px] font-bold">{form.word}</p>
            <p className="mt-1 min-h-5 font-mono text-[13px] text-mute">{form.ipa[0] ?? "IPA not available"}</p>
            <p className="mt-2 text-[13px] text-mute">{form.meaning}</p>
            {form.ipa.length > 1 && <p className="mt-1 text-[11px] text-mute">Other form: {form.ipa.slice(1).join(" · ")}</p>}
          </article>)}
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-[18px] font-semibold">See all three forms in use</h2>
        <div className="grid gap-2">
          {verb.examples.map((example) => <article key={example.form} className="card flex items-start gap-3 px-4 py-4">
            <span className="rounded-lg bg-soft px-2 py-1 text-[12px] font-bold text-co">{example.form.toUpperCase()}</span>
            <div className="min-w-0 flex-1"><p className="text-[16px] leading-relaxed">{highlighted(example.sentence, example.target)}</p>{example.translation && <p className="mt-1 text-[13px] text-mute">{example.translation}</p>}</div>
            <SpeakButton text={example.sentence} label={`Listen to example for ${example.form}`} />
          </article>)}
        </div>
      </section>
      <section className="rounded-2xl bg-soft p-4 text-[14px] leading-relaxed text-mute"><b className="text-ink">Learning note</b><p className="mt-1">V2 gives the past form. V3 usually works with a helping verb, such as have, has, had or be.</p></section>
      <button type="button" className="btn btn-primary w-full sm:self-end sm:w-auto" onClick={onComplete}>{passed ? "Review complete · continue" : "I have studied these forms"} <Icon name="arrow" size={18} /></button>
    </div>
  );
}

function UnderstandGuide({ verb }: { verb: IrregularVerb }) {
  const patternExamples: Record<string, string> = { AAA: "cut – cut – cut", ABB: "buy – bought – bought", ABA: "come – came – come", ABC: "go – went – gone" };
  return (
    <div className="flex flex-col gap-5">
      <section className="card p-5 md:p-6">
        <h2 className="text-[19px] font-semibold">Know the job of each form</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-soft p-4"><b>V1 · base</b><p className="mt-1 text-[14px] text-mute">Present habits, and after can or to.</p><p className="mt-2 text-[14px]">I can <b>{verb.base}</b>.</p></div>
          <div className="rounded-xl bg-soft p-4"><b>V2 · Past Simple</b><p className="mt-1 text-[14px] text-mute">A finished past action.</p><p className="mt-2 text-[14px]">Yesterday, I <b>{verb.past[0]}</b>.</p></div>
          <div className="rounded-xl bg-soft p-4"><b>V3 · Past Participle</b><p className="mt-1 text-[14px] text-mute">After have / has / had, or be in a passive.</p><p className="mt-2 text-[14px]">I have <b>{verb.participle[0]}</b>.</p></div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-line p-4"><p className="label">Regular verb</p><p className="mt-1 font-semibold">play → played → played</p><p className="mt-1 text-[13px] text-mute">Usually add -ed.</p></div>
          <div className="rounded-xl border border-line p-4"><p className="label">Irregular verb</p><p className="mt-1 font-semibold">{verb.base} → {verb.past[0]} → {verb.participle[0]}</p><p className="mt-1 text-[13px] text-mute">The forms change in their own way.</p></div>
        </div>
      </section>
      <section className="rounded-2xl bg-soft p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="label">Pattern {verb.pattern}</p><h2 className="mt-1 font-semibold">Look at the shape</h2></div><p className="text-[14px] text-mute">Example: {patternExamples[verb.pattern]}</p></div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-[13px] sm:grid-cols-4">
          {Object.entries(patternExamples).map(([key, example]) => <p key={key} className={`rounded-lg px-3 py-2 ${key === verb.pattern ? "bg-paper font-semibold text-co" : "text-mute"}`}><b>{key}</b><span className="ml-1">{example}</span></p>)}
        </div>
      </section>
    </div>
  );
}
function ExerciseStage({ verb, stage, question, index, total, choice, setChoice, textAnswers, setTextAnswers, allForms, setAllForms, checked, onSubmit, onNext, questionResult, formResults, showFinal }: {
  verb: IrregularVerb; stage: "understand" | "recognize" | "recall" | "apply"; question: IrregularQuestion; index: number; total: number;
  choice: string; setChoice: (value: string) => void; textAnswers: Record<string, string>; setTextAnswers: (value: Record<string, string> | ((old: Record<string, string>) => Record<string, string>)) => void;
  allForms: Record<VerbForm, string>; setAllForms: (value: Record<VerbForm, string> | ((old: Record<VerbForm, string>) => Record<VerbForm, string>)) => void;
  checked: Record<string, boolean>; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onNext: () => void; questionResult?: boolean; formResults: Record<string, boolean>; showFinal: boolean;
}) {
  const isAllRecall = question.type === "recall" && question.answer.includes("|");
  const value = isAllRecall ? allForms.v1 : question.type === "choice" ? choice : textAnswers[question.id] ?? "";
  const ready = isAllRecall ? Object.values(allForms).every((item) => item.trim()) : value.trim().length > 0;
  return (
    <form className="card flex min-h-[410px] flex-col p-5 md:p-7" onSubmit={checked[question.id] !== undefined ? (event) => { event.preventDefault(); onNext(); } : onSubmit}>
      <div className="flex items-center justify-between text-[13px] text-mute"><span>{stage === "understand" ? "Form check" : stage === "recognize" ? "Recognition" : stage === "recall" ? "Active recall" : "Context practice"}</span><span>{index + 1} / {total}</span></div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-soft"><div className="h-full bg-co transition-all" style={{ width: `${(index + 1) / total * 100}%` }} /></div>
      <span className="mt-5 self-start rounded-lg bg-soft px-2.5 py-1 text-[13px] font-semibold text-co">{question.form.toUpperCase()} · {verb.meaning}</span>
      <h2 className="mt-4 text-[19px] font-semibold">{question.prompt}</h2>
      {question.sentence && <p className="mt-3 rounded-xl bg-soft px-4 py-4 text-[18px] leading-relaxed">{question.sentence}</p>}

      {question.type === "choice" && <div className="mt-5 grid gap-2">{question.options?.map((option) => <button type="button" key={option} disabled={checked[question.id] !== undefined} onClick={() => setChoice(option)} aria-pressed={choice === option} className={`tap min-h-12 rounded-xl border px-4 text-left ${choice === option ? "border-co bg-soft font-semibold text-co" : "border-line hover:bg-soft"}`}>{option}</button>)}</div>}

      {question.type === "recall" && !isAllRecall && <label className="label mt-5 block">Your answer<input autoFocus autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={checked[question.id] !== undefined} className="input mt-2 text-[20px]" value={textAnswers[question.id] ?? ""} onChange={(event) => setTextAnswers((old) => ({ ...old, [question.id]: event.target.value }))} /></label>}

      {isAllRecall && <div className="mt-4 grid gap-3 sm:grid-cols-3">{VERB_FORMS.map((form) => <label key={form} className="label">{form.toUpperCase()}<input autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={checked[question.id] !== undefined} className="input mt-2 text-[18px]" value={allForms[form]} onChange={(event) => setAllForms((old) => ({ ...old, [form]: event.target.value }))} /></label>)}</div>}

      {checked[question.id] !== undefined && <div className="mt-5 rounded-xl border border-line px-4 py-3 text-[14px]" aria-live="polite">
        {isAllRecall ? <div className="grid grid-cols-3 gap-2">{VERB_FORMS.map((form) => <p key={form} className={formResults[form] ? "text-ok" : "text-bad"}>{form.toUpperCase()}: {formResults[form] ? "Correct" : fullForm(verb, form)}</p>)}</div> : <p className={questionResult ? "text-ok" : "text-bad"}>{questionResult ? "Correct." : `Correct form: ${question.answer}`} {question.explanation}</p>}
      </div>}

      <div className="mt-auto pt-6"><button type="submit" disabled={checked[question.id] === undefined && (!ready || (question.type === "choice" && !choice))} className="btn btn-primary w-full">{checked[question.id] !== undefined ? showFinal ? "See stage result" : "Next question" : "Check answer"} {checked[question.id] !== undefined && <Icon name="arrow" size={18} />}</button></div>
    </form>
  );
}

function MasterStage({ verb, questions, checked, textAnswers, setTextAnswers, onSubmit, onComplete }: {
  verb: IrregularVerb; questions: IrregularQuestion[]; checked: Record<string, boolean>; textAnswers: Record<string, string>;
  setTextAnswers: (value: Record<string, string> | ((old: Record<string, string>) => Record<string, string>)) => void;
  onSubmit: () => void; onComplete: () => void;
}) {
  const done = questions.every((question) => checked[question.id] !== undefined);
  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-paper shadow-sm">
      <header className="border-b border-line px-5 py-5 md:px-8">
        <p className="label">Reading challenge · {verb.meaning}</p>
        <h2 className="headword mt-1 text-[29px]">One verb, three moments</h2>
        <p className="mt-1 text-[14px] text-mute">Read the short story. Fill only the missing letters.</p>
      </header>
      <form onSubmit={(event) => { event.preventDefault(); if (done) onComplete(); else onSubmit(); }} className="p-5 md:p-8">
        <div className="mx-auto max-w-[620px]">
          <div className="mb-4 flex items-center justify-between border-b border-line pb-3 font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-mute">
            <span>Short read</span><span>V1 · V2 · V3</span>
          </div>
          <div className="font-serif text-[20px] leading-[2] text-ink md:text-[23px]">
          {questions.map((question) => {
            const { before, after } = splitMaskedSentence(question.sentence ?? "");
            const correct = checked[question.id];
            return <span key={question.id}>
              {before}<input aria-label={`${question.form.toUpperCase()} missing letters`} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={correct !== undefined} placeholder="··" value={textAnswers[question.id] ?? ""} onChange={(event) => setTextAnswers((old) => ({ ...old, [question.id]: event.target.value }))} className={`mx-1 inline-block min-w-[36px] max-w-[108px] rounded-md border-b-2 bg-soft/60 px-1 text-center font-sans text-[17px] font-semibold outline-none focus:border-co ${correct === undefined ? "border-co/50" : correct ? "border-ok text-ok" : "border-bad text-bad"}`} style={{ width: `${Math.max(36, question.answer.length * 15)}px` }} />{after} </span>;
          })}
          </div>
          {done && <div className="mt-6 space-y-2 border-t border-line pt-4 font-sans">
            {questions.map((question) => <p key={question.id} className={`text-[13px] leading-relaxed ${checked[question.id] ? "text-ok" : "text-bad"}`}><b>{question.form.toUpperCase()} · {checked[question.id] ? "Correct" : `Correct form: ${fullForm(verb, question.form)}`}</b><span className="ml-1 text-mute">{question.explanation}</span></p>)}
          </div>}
        </div>
        <p className="mx-auto mt-6 max-w-[620px] border-t border-line pt-4 font-sans text-[13px] text-mute">Your score checks spelling, verb form, and the grammar in each sentence.</p>
        <button type="submit" disabled={!done && questions.some((question) => !textAnswers[question.id]?.trim())} className="btn btn-primary mt-5 w-full">{done ? "See mastery result" : "Check passage"} <Icon name="arrow" size={18} /></button>
      </form>
    </article>
  );
}
