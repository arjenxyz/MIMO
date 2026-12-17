import type { IrregularVerb } from "@/lib/content/irregularVerbs";
import { answerMatches, type IrregularStage, type VerbForm } from "./irregularLearning";

export type IrregularQuestion = {
  id: string;
  type: "choice" | "recall" | "master";
  form: VerbForm;
  prompt: string;
  sentence?: string;
  options?: string[];
  answer: string;
  accepted: string[];
  explanation: string;
};

const formsOf = (verb: IrregularVerb, form: VerbForm) => form === "v1" ? [verb.base] : form === "v2" ? verb.past : verb.participle;
const shuffle = <T,>(items: T[], random: () => number) => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
const distinctForms = (verb: IrregularVerb) => [...new Set([verb.base, ...verb.past, ...verb.participle])];
const fakePast = (word: string) => word.endsWith("e") ? `${word}d` : `${word}ed`;
const PASSIVE_VERBS = new Set("do make say see take give find tell show leave put bring keep hold write hear mean set meet pay lose eat drink drive break buy catch choose cut draw forget forgive hide hit hurt ride sell send shake teach throw understand wear win build cast cost feed fight grow know lead lend light read spend steal stick strike swear sweep think".split(" "));
const question = (value: Omit<IrregularQuestion, "id">, index: number): IrregularQuestion => ({ ...value, id: `${value.form}-${index}-${Math.random().toString(36).slice(2, 8)}` });

function choiceOptions(correct: string, candidates: string[], random: () => number) {
  const pool = shuffle([...new Set(candidates.filter((item) => item.toLowerCase() !== correct.toLowerCase()))], random).slice(0, 3);
  return shuffle([...pool, correct], random);
}

/** A regular-looking past that is not a real form of this or any listed verb, such as "goed" or "taked". */
function madeUpForm(verb: IrregularVerb, all: IrregularVerb[]) {
  const real = new Set(all.flatMap(distinctForms).map((form) => form.toLowerCase()));
  const tries = [fakePast(verb.base), fakePast(verb.past[0]), fakePast(verb.participle[0]), `${verb.base}en`, `${verb.past[0]}en`];
  return tries.find((form) => !real.has(form.toLowerCase())) ?? `${fakePast(verb.base)}d`;
}

function recognitionQuestions(verb: IrregularVerb, all: IrregularVerb[], random: () => number) {
  const own = distinctForms(verb);
  const foreign = shuffle(all.filter((item) => item.base !== verb.base).flatMap(distinctForms), random);
  const round: IrregularQuestion[] = [];
  for (const form of ["v1", "v2", "v3"] as const) {
    const accepted = formsOf(verb, form);
    const wrong = [...own, fakePast(verb.base), ...foreign];
    const prompts: Record<VerbForm, string[]> = {
      v1: [`Choose the base form (V1) of “${verb.meaning}”.`, `Which form follows “can” for “${verb.base}”?`, `Which form follows “to” for “${verb.base}”?`],
      v2: [`Match V1 to V2: ${verb.base} → ?`, `Choose the Past Simple form of “${verb.base}”.`, `Complete with a form of “${verb.base}”: “Yesterday, I ___.”`],
      v3: [`Match V1 to V3: ${verb.base} → ?`, `Choose the Past Participle (V3) of “${verb.base}”.`, `Which form of “${verb.base}” follows have, has or had?`],
    };
    for (let i = 0; i < 3; i++) {
      const correct = accepted[i % accepted.length];
      round.push(question({
        type: "choice", form,
        prompt: prompts[form][i],
        options: choiceOptions(correct, wrong, random), answer: correct, accepted,
        explanation: `${verb.base} – ${verb.past.join(" / ")} – ${verb.participle.join(" / ")}`,
      }, round.length));
    }
    const incorrect = madeUpForm(verb, all);
    // Only the verb's own forms beside the made-up one, so exactly one option is wrong.
    round.push(question({
      type: "choice", form,
      prompt: `Which option is not a form of “${verb.base}”?`,
      options: choiceOptions(incorrect, own, random),
      answer: incorrect, accepted: [incorrect],
      explanation: `${verb.base} uses ${verb.past[0]} for V2 and ${verb.participle[0]} for V3. “${incorrect}” is not a form of this verb.`,
    }, round.length));
  }
  return shuffle(round, random);
}

function recallQuestions(verb: IrregularVerb, random: () => number) {
  const available = shuffle(["v1", "v2", "v3"] as VerbForm[], random);
  const rows: IrregularQuestion[] = [];
  for (const hidden of available) {
    const present = ["v1", "v2", "v3"].filter((form) => form !== hidden) as VerbForm[];
    rows.push(question({
      type: "recall", form: hidden,
      prompt: `${verb.meaning}: write the missing ${hidden.toUpperCase()} form.`,
      sentence: present.map((form) => `${form.toUpperCase()}: ${form === "v1" ? verb.base : form === "v2" ? verb.past[0] : verb.participle[0]}`).join(" · "),
      answer: formsOf(verb, hidden)[0], accepted: formsOf(verb, hidden),
      explanation: `${verb.base} – ${verb.past[0]} – ${verb.participle[0]}`,
    }, rows.length));
  }
  // One complete recall item: all three forms are blank and scored once per form by the UI.
  rows.push(question({
    type: "recall", form: "v1", prompt: `Write all three forms for “${verb.meaning}”.`, sentence: "V1: ___ · V2: ___ · V3: ___",
    answer: `${verb.base}|${verb.past[0]}|${verb.participle[0]}`, accepted: [`${verb.base}|${verb.past[0]}|${verb.participle[0]}`],
    explanation: `${verb.base} – ${verb.past.join(" / ")} – ${verb.participle.join(" / ")}`,
  }, rows.length));
  return shuffle(rows, random);
}

function applyQuestions(verb: IrregularVerb, random: () => number) {
  const examples = verb.examples;
  const past = examples.find((example) => example.form === "v2")!;
  const perfect = examples.find((example) => example.form === "v3")!;
  const base = examples.find((example) => example.form === "v1")!;
  const pastPrompt = past.sentence.replace(past.target, "___");
  const pastPerfect = perfect.sentence.replace(perfect.target, "___")
    .replace(/^I have/, "Before noon, I had")
    .replace(/^We have/, "Before noon, we had")
    .replace(/^She has/, "Before noon, she had")
    .replace(/^It has/, "Before noon, it had")
    .replace(/ before\.$/, ".");
  const basePrompt = base.sentence.replace(verb.base, "___");
  const canBePassive = PASSIVE_VERBS.has(verb.base);
  const stems: { form: VerbForm; prompt: string; sentence: string; accepted: string[]; explanation: string }[] = [
    { form: "v1", prompt: "Choose the correct base form.", sentence: basePrompt, accepted: [verb.base], explanation: "After can, use the base form (V1)." },
    { form: "v1", prompt: "Complete the sentence after ‘can’.", sentence: basePrompt, accepted: [verb.base], explanation: "A modal verb such as can is followed by V1." },
    { form: "v1", prompt: "Complete the sentence after ‘to’.", sentence: basePrompt.replace(/^I can/, "I want to"), accepted: [verb.base], explanation: "Use the base form after ‘to’." },
    { form: "v2", prompt: "Choose the Past Simple form.", sentence: pastPrompt, accepted: verb.past, explanation: "Yesterday signals a finished past action: use V2." },
    { form: "v2", prompt: "Complete the Past Simple sentence.", sentence: pastPrompt.replace("Yesterday", "Last week"), accepted: verb.past, explanation: "Use V2 for a finished action in the past." },
    { form: "v2", prompt: "Choose the form for a finished past action.", sentence: pastPrompt.replace("Yesterday", "Last year"), accepted: verb.past, explanation: "Last year is a finished past time: use V2." },
    { form: "v3", prompt: "Choose the form after ‘have’.", sentence: perfect.sentence.replace(perfect.target, "___"), accepted: verb.participle, explanation: "Present Perfect uses have + V3." },
    { form: "v3", prompt: "Complete the Past Perfect sentence.", sentence: pastPerfect, accepted: verb.participle, explanation: "Past Perfect uses had + V3." },
    { form: "v3", prompt: canBePassive ? "Choose the V3 form in this passive sentence." : "Can this verb normally be used in the passive?", sentence: canBePassive ? `The work was ___ by the team.` : `“${verb.base}” → ___`, accepted: canBePassive ? verb.participle : ["not normally used in the passive"], explanation: canBePassive ? "A passive verb uses be + V3." : "This verb is normally intransitive here, so it is not usually made passive." },
  ];
  const wrong = [...new Set([verb.base, ...verb.past, ...verb.participle, fakePast(verb.base)])];
  return shuffle(stems.map((stem, index) => question({
    type: "choice", form: stem.form, prompt: stem.prompt, sentence: stem.sentence,
    options: choiceOptions(stem.accepted[0], index === 8 && !canBePassive ? ["not normally used in the passive", ...wrong] : wrong, random), answer: stem.accepted[0], accepted: stem.accepted,
    explanation: stem.explanation,
  }, index)), random);
}

function masterQuestions(verb: IrregularVerb, random: () => number) {
  return shuffle(([
    { form: "v1", sentence: verb.examples.find((item) => item.form === "v1")!.sentence, accepted: [verb.base] },
    { form: "v2", sentence: verb.examples.find((item) => item.form === "v2")!.sentence, accepted: verb.past },
    { form: "v3", sentence: verb.examples.find((item) => item.form === "v3")!.sentence, accepted: verb.participle },
  ] as { form: VerbForm; sentence: string; accepted: string[] }[]).map((item, index) => {
    const word = item.accepted[0];
    // One run of letters from inside the word, so the learner fills a single gap.
    const hiddenCount = Math.max(1, Math.min(word.length - 2, Math.floor(word.length / 2)));
    const startAt = 1 + Math.floor(random() * Math.max(1, word.length - 1 - hiddenCount));
    const hiddenIndexes = new Set(Array.from({ length: Math.max(1, hiddenCount) }, (_, i) => Math.min(word.length - 1, startAt + i)));
    const mask = [...word].map((char, i) => hiddenIndexes.has(i) ? "_" : char).join("");
    const missing = [...word].filter((_, i) => hiddenIndexes.has(i)).join("");
    const storySentence = item.form === "v1"
      ? item.sentence.replace(/^I can/, "On most days, I can")
      : item.form === "v2"
        ? item.sentence.replace(/^Yesterday, /, "On one memorable day, ")
        : item.sentence.replace(/^(I have|We have|She has|He has|It has)/, "Since then, $1");
    const explanation = item.form === "v1"
      ? "The modal can is followed by the base form (V1)."
      : item.form === "v2"
        ? "This sentence describes a finished past action, so it uses Past Simple (V2)."
        : "Have or has is followed by the past participle (V3).";
    return question({ type: "master", form: item.form, prompt: `${item.form.toUpperCase()} · ${item.form === "v1" ? "base" : item.form === "v2" ? "Past Simple" : "Past Participle"}`, sentence: storySentence.replace(word, mask), answer: missing, accepted: [missing], explanation }, index);
  }), random);
}

export function buildIrregularQuestions(stage: IrregularStage, verb: IrregularVerb, all: IrregularVerb[], random = Math.random) {
  switch (stage) {
    case "recognize": return recognitionQuestions(verb, all, random);
    case "recall": return recallQuestions(verb, random);
    case "apply": return applyQuestions(verb, random);
    case "master": return masterQuestions(verb, random);
    default: return [];
  }
}

export function validateIrregularAnswer(question: IrregularQuestion, value: string) {
  if (question.type === "master") return normalizeMissing(value) === normalizeMissing(question.answer);
  if (question.answer.includes("|")) {
    return value.split("|").map((part) => part.trim().toLowerCase()).join("|") === question.answer.toLowerCase();
  }
  return answerMatches(value, question.accepted);
}

function normalizeMissing(value: string) { return value.trim().toLowerCase().replace(/[^a-z]/g, ""); }
