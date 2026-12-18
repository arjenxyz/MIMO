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

/** Three wrong options taken in the given order (shuffle each tier before), never one that is also right. */
function choiceOptions(correct: string, candidates: string[], random: () => number, accepted: string[] = [correct]) {
  const right = new Set([correct, ...accepted].map((item) => item.toLowerCase()));
  const pool = [...new Set(candidates.filter((item) => !right.has(item.toLowerCase())))].slice(0, 3);
  return shuffle([...pool, correct], random);
}

/** A past made the regular way, as learners often guess it: be → beed, go → goed, stop → stopped. */
const regularPast = (word: string) =>
  word.length <= 2 ? `${word}ed` : /[^aeiou][aeiou][bdgmnpt]$/.test(word) && !/[aeiou]{2}.$/.test(word) ? `${word}${word.slice(-1)}ed` : fakePast(word);

/** Real English words that a learner should not see marked as "not a word", such as "lied" (told a lie). */
const REAL_WORDS = new Set(["lied", "bed", "hanged", "shined", "fined", "founded", "wed", "sawed", "bored", "red"]);

/** Wrong forms that look right: made the regular way (goed, tooked) or with -en (tooken). None is a real form. */
function lookAlikes(verb: IrregularVerb, all: IrregularVerb[]) {
  const real = new Set(all.flatMap(distinctForms).map((form) => form.toLowerCase()));
  const en = (word: string) => (word.endsWith("e") ? `${word}n` : `${word}en`);
  const tries = [regularPast(verb.base), verb.base.length > 2 ? fakePast(verb.base) : "", regularPast(verb.past[0]), en(verb.past[0]), en(verb.base)];
  return [...new Set(tries)].filter((form) => form.length > 2 && !real.has(form.toLowerCase()) && !REAL_WORDS.has(form.toLowerCase()));
}

/** Letters two words share at the start, plus a little for the same ending and length. */
function likeness(a: string, b: string) {
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  return n * 2 + (a.slice(-2) === b.slice(-2) ? 1 : 0) - Math.abs(a.length - b.length) * 0.5;
}

/**
 * Wrong options for a question about one form of a verb, hardest first:
 * the verb's own other forms (V2 for V3 and so on), then made-up regular forms,
 * then forms of other verbs that look like the answer. Never options from unrelated verbs at random.
 */
function closeWrong(verb: IrregularVerb, accepted: string[], all: IrregularVerb[], random: () => number) {
  const right = new Set(accepted.map((item) => item.toLowerCase()));
  const own = shuffle(distinctForms(verb).filter((form) => !right.has(form.toLowerCase())), random);
  const made = shuffle(lookAlikes(verb, all), random);
  const target = accepted[0].toLowerCase();
  const others = all
    .filter((item) => item.base !== verb.base)
    .flatMap(distinctForms)
    .filter((form) => !right.has(form.toLowerCase()))
    .map((form) => ({ form, score: likeness(form.toLowerCase(), target) + random() }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((item) => item.form);
  // Up to two of the verb's own forms, then at least one made-up form, then look-alikes to fill up.
  return [...own.slice(0, 2), ...made.slice(0, 2), ...own.slice(2), ...made.slice(2), ...others];
}

/** A regular-looking past that is not a real form of this or any listed verb, such as "goed" or "taked". */
function madeUpForm(verb: IrregularVerb, all: IrregularVerb[]) {
  const real = new Set(all.flatMap(distinctForms).map((form) => form.toLowerCase()));
  const tries = [fakePast(verb.base), fakePast(verb.past[0]), fakePast(verb.participle[0]), `${verb.base}en`, `${verb.past[0]}en`];
  return tries.find((form) => !real.has(form.toLowerCase()) && !REAL_WORDS.has(form.toLowerCase())) ?? `${regularPast(verb.base)}`;
}

function recognitionQuestions(verb: IrregularVerb, all: IrregularVerb[], random: () => number) {
  const own = distinctForms(verb);
  const round: IrregularQuestion[] = [];
  for (const form of ["v1", "v2", "v3"] as const) {
    const accepted = formsOf(verb, form);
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
        options: choiceOptions(correct, closeWrong(verb, accepted, all, random), random, accepted), answer: correct, accepted,
        explanation: `${verb.base} – ${verb.past.join(" / ")} – ${verb.participle.join(" / ")}`,
      }, round.length));
    }
    const incorrect = madeUpForm(verb, all);
    // Only the verb's own forms beside the made-up one, so exactly one option is wrong.
    round.push(question({
      type: "choice", form,
      prompt: `Which option is not a form of “${verb.base}”?`,
      options: choiceOptions(incorrect, shuffle(own, random), random),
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

/** Picks up to `count` different sentences of one form from the verb's pool. */
function pick(verb: IrregularVerb, form: VerbForm, count: number, random: () => number) {
  const rows = verb.pool.filter((item) => item.form === form);
  const list = shuffle(rows.length ? rows : verb.examples.filter((item) => item.form === form), random);
  return Array.from({ length: count }, (_, i) => list[i % list.length]);
}

/** The sentence with its first whole-word target replaced by a gap. */
function blank(sentence: string, target: string, gap = "___") {
  const at = new RegExp(`(^|[^A-Za-z'])${target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z])`).exec(sentence);
  if (!at) return sentence.replace(target, gap);
  const index = at.index + at[1].length;
  return sentence.slice(0, index) + gap + sentence.slice(index + target.length);
}

function applyQuestions(verb: IrregularVerb, all: IrregularVerb[], random: () => number) {
  const canBePassive = PASSIVE_VERBS.has(verb.base);
  const v1 = pick(verb, "v1", 3, random);
  const v2 = pick(verb, "v2", 3, random);
  const v3 = pick(verb, "v3", 2, random);
  const stems: { form: VerbForm; prompt: string; sentence: string; accepted: string[]; explanation: string }[] = [
    ...v1.map((item, i) => ({ form: "v1" as const, prompt: ["Choose the base form (V1).", "Complete the sentence.", "Which form fits here?"][i], sentence: blank(item.sentence, item.target), accepted: [verb.base], explanation: "This sentence needs the base form (V1): after can, to, do, will, an order, or in the present." })),
    ...v2.map((item, i) => ({ form: "v2" as const, prompt: ["Choose the Past Simple form.", "Complete the Past Simple sentence.", "Choose the form for a finished past action."][i], sentence: blank(item.sentence, item.target), accepted: verb.past, explanation: "A finished action in the past uses Past Simple (V2)." })),
    ...v3.map((item, i) => ({ form: "v3" as const, prompt: ["Choose the form after ‘have’ or ‘be’.", "Complete the sentence with V3."][i], sentence: blank(item.sentence, item.target), accepted: verb.participle, explanation: "After have, has, had or be (passive), use the past participle (V3)." })),
    { form: "v3", prompt: canBePassive ? "Choose the V3 form in this passive sentence." : "Can this verb normally be used in the passive?", sentence: canBePassive ? `The work was ___ by the team.` : `“${verb.base}” → ___`, accepted: canBePassive ? verb.participle : ["not normally used in the passive"], explanation: canBePassive ? "A passive verb uses be + V3." : "This verb is normally intransitive here, so it is not usually made passive." },
  ];
  return shuffle(stems.map((stem, index) => {
    const notPassive = index === 8 && !canBePassive;
    // The passive question gets answers of the same shape, so the right one does not stand out.
    const wrong = notPassive
      ? [`used in the passive: was ${verb.participle[0]}`, `used in the passive: is ${verb.participle[0]}`, `used in the passive: was ${regularPast(verb.base)}`]
      : closeWrong(verb, stem.accepted, all, random);
    return question({
    type: "choice", form: stem.form, prompt: stem.prompt, sentence: stem.sentence,
    options: choiceOptions(stem.accepted[0], wrong, random, stem.accepted), answer: stem.accepted[0], accepted: stem.accepted,
    explanation: stem.explanation,
  }, index);
  }), random);
}

function masterQuestions(verb: IrregularVerb, random: () => number) {
  return shuffle((["v1", "v2", "v3"] as VerbForm[]).map((form, index) => {
    const item = pick(verb, form, 1, random)[0];
    const word = item.target;
    // One run of letters from inside the word, so the learner fills a single gap.
    const hiddenCount = Math.max(1, Math.min(word.length - 2, Math.floor(word.length / 2)));
    const startAt = 1 + Math.floor(random() * Math.max(1, word.length - 1 - hiddenCount));
    const hiddenIndexes = new Set(Array.from({ length: Math.max(1, hiddenCount) }, (_, i) => Math.min(word.length - 1, startAt + i)));
    const mask = [...word].map((char, i) => hiddenIndexes.has(i) ? "_" : char).join("");
    const missing = [...word].filter((_, i) => hiddenIndexes.has(i)).join("");
    const explanation = form === "v1"
      ? "This sentence needs the base form (V1)."
      : form === "v2"
        ? "This sentence describes a finished past action, so it uses Past Simple (V2)."
        : "After have, has, had or be, use the past participle (V3).";
    return question({ type: "master", form, prompt: `${form.toUpperCase()} · ${form === "v1" ? "base" : form === "v2" ? "Past Simple" : "Past Participle"}`, sentence: blank(item.sentence, word, mask), answer: missing, accepted: [missing], explanation }, index);
  }), random);
}

export function buildIrregularQuestions(stage: IrregularStage, verb: IrregularVerb, all: IrregularVerb[], random = Math.random) {
  switch (stage) {
    case "recognize": return recognitionQuestions(verb, all, random);
    case "recall": return recallQuestions(verb, random);
    case "apply": return applyQuestions(verb, all, random);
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
