import type { Facet, Grade } from "./types";

export type Verdict =
  | "correct"
  /** A valid synonym: not graded, the learner gets one more try. */
  | "synonym"
  /** Right word, wrong form (derive for derived). */
  | "wrong_form"
  /** Small spelling slip that is not another real word. */
  | "typo"
  | "wrong";

export type GradeResult = {
  verdict: Verdict;
  /** null when the answer is not graded (synonym retry). */
  grade: Grade | null;
  correct: boolean;
  /** Expected answer, for showing the difference. */
  expected: string;
};

export type TypedQuestion = {
  facet: Exclude<Facet, "recognize">;
  /** What we are looking for: lemma for recall/listen, inflected form for context. */
  expected: string;
  accepted?: string[];
  synonyms?: string[];
  /** Other forms of the same lemma, including the lemma itself. */
  forms?: string[];
  /** True if the string is a real English word in our dictionary. */
  isKnownWord?: (word: string) => boolean;
  /** For context questions: whether a synonym fits the sentence. */
  synonymFits?: boolean;
};

/** Lower case, trim, drop punctuation and apostrophe variants, collapse spaces. */
export function normalize(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‘’ʼ`´]/g, "'")
    .replace(/[.,!?;:"()[\]{}]/g, "")
    .replace(/^'+|'+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Optimal string alignment distance: a swap of two neighbours counts as one. */
export function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  const d: number[][] = Array.from({ length: m + 1 }, (_, i) => {
    const row = new Array<number>(n + 1).fill(0);
    row[0] = i;
    return row;
  });
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[m][n];
}

/** Up to 4 letters: no slips. 5 to 7: one. 8 or more: two. */
export function typoAllowance(length: number): number {
  if (length <= 4) return 0;
  if (length <= 7) return 1;
  return 2;
}

/** Answer time limits per facet, in ms. */
export const SPEED = {
  recognize: { easy: 3000, slow: 15000 },
  typed: { easy: 6000, slow: 25000 },
} as const;

function speedGrade(facet: Facet, ms: number): Grade {
  const limits = facet === "recognize" ? SPEED.recognize : SPEED.typed;
  // A quick tap on one of four choices shows the word is familiar, not that it is well learned:
  // a right choice is at most Good, so a word is not pushed a week away by one fast click.
  if (facet === "recognize") return ms > limits.slow ? 2 : 3;
  if (ms > 0 && ms < limits.easy) return 4;
  if (ms > limits.slow) return 2;
  return 3;
}

export function gradeChoice(correct: boolean, ms: number, expected: string): GradeResult {
  if (!correct) return { verdict: "wrong", grade: 1, correct: false, expected };
  return { verdict: "correct", grade: speedGrade("recognize", ms), correct: true, expected };
}

export function gradeTyped(q: TypedQuestion, rawInput: string, ms: number): GradeResult {
  const input = normalize(rawInput);
  const expected = normalize(q.expected);
  const accepted = new Set([expected, ...(q.accepted ?? []).map(normalize)]);
  const synonyms = new Set((q.synonyms ?? []).map(normalize));
  const forms = new Set((q.forms ?? []).map(normalize));
  const known = q.isKnownWord ?? (() => false);
  const fail: GradeResult = { verdict: "wrong", grade: 1, correct: false, expected: q.expected };

  if (!input) return fail;

  if (accepted.has(input)) {
    const grade = q.facet === "listen" ? (speedGrade(q.facet, ms) === 2 ? 2 : 3) : speedGrade(q.facet, ms);
    return { verdict: "correct", grade: grade as Grade, correct: true, expected: q.expected };
  }

  // Recall asks for the dictionary form, so any form of the lemma is fine there.
  if (q.facet === "recall" && forms.has(input)) {
    return { verdict: "correct", grade: 3, correct: true, expected: q.expected };
  }

  if (q.facet !== "listen" && synonyms.has(input)) {
    if (q.facet === "context" && !q.synonymFits) return fail;
    return { verdict: "synonym", grade: null, correct: false, expected: q.expected };
  }

  if (forms.has(input)) {
    if (q.facet === "context") {
      return { verdict: "wrong_form", grade: 2, correct: false, expected: q.expected };
    }
    return fail; // listen: the exact word is the point
  }

  // A real word is never a typo: "evident" is not a slip for "evidence".
  if (known(input)) return fail;

  const distance = Math.min(...[...accepted].map((a) => editDistance(input, a)));
  if (distance <= typoAllowance(expected.length)) {
    if (q.facet === "listen") return fail; // spelling is what this card measures
    return { verdict: "typo", grade: 2, correct: true, expected: q.expected };
  }

  return fail;
}

/** Character-level diff for feedback: marks letters that differ. */
export function diffLetters(input: string, expected: string): { ch: string; ok: boolean }[] {
  const a = normalize(input);
  const b = normalize(expected);
  return [...b].map((ch, i) => ({ ch, ok: a[i] === ch }));
}
