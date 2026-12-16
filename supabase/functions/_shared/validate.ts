// Pure checks for generated content. No Deno or Node APIs, so Vitest can run them.

export type GroundSense = { pos: string; definition: string };

export type DraftSense = {
  tr: string;
  en: string;
  collocations: string[];
  synonyms: string[];
  examples: { en: string; tr: string; form: string }[];
};

export type DraftEntry = {
  lemma: string;
  pos: string;
  ipa?: string;
  cefr?: string;
  family: string[];
  forms: string[];
  senses: DraftSense[];
};

export type Verdict = "ok" | "doubtful" | "wrong";

export type JudgeReport = {
  senses: {
    meaning: Verdict;
    examples: Verdict[];
    collocations: Verdict[];
    synonyms: Verdict[];
  }[];
  family: Verdict[];
};

const WORD = /^[a-z][a-z' -]{0,40}$/;
const CEFR = new Set(["A1", "A2", "B1", "B2", "C1", "C2"]);

export function wordForm(sentence: string, form: string): boolean {
  const esc = form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^A-Za-z])${esc}(?=[^A-Za-z]|$)`, "i").test(sentence);
}

/** Structural checks. Returns the cleaned entry or a reason it was refused. */
export function checkDraft(raw: unknown, lemma: string): { ok: true; entry: DraftEntry } | { ok: false; reason: string } {
  if (!raw || typeof raw !== "object") return { ok: false, reason: "not an object" };
  const o = raw as Record<string, unknown>;
  if (String(o.lemma ?? "").toLowerCase() !== lemma) return { ok: false, reason: "lemma mismatch" };
  const forms = Array.isArray(o.forms) ? o.forms.map(String).map((f) => f.toLowerCase().trim()).filter((f) => WORD.test(f)) : [];
  if (!forms.includes(lemma)) forms.unshift(lemma);
  const rawSenses = Array.isArray(o.senses) ? o.senses.slice(0, 3) : [];
  const senses: DraftSense[] = [];
  for (const s of rawSenses) {
    if (!s || typeof s !== "object") continue;
    const r = s as Record<string, unknown>;
    const tr = String(r.tr ?? "").trim();
    const en = String(r.en ?? "").trim();
    if (!tr || tr.length > 120 || !en || en.length > 300) continue;
    const examples = (Array.isArray(r.examples) ? r.examples : [])
      .map((e) => e as Record<string, unknown>)
      .map((e) => ({ en: String(e.en ?? "").trim(), tr: String(e.tr ?? "").trim(), form: String(e.form ?? "").trim() }))
      .filter((e) => e.en.length >= 12 && e.en.length <= 220 && e.form && forms.includes(e.form.toLowerCase()) && wordForm(e.en, e.form))
      .slice(0, 3);
    if (examples.length < 1) continue;
    senses.push({
      tr,
      en,
      examples,
      collocations: (Array.isArray(r.collocations) ? r.collocations.map(String) : [])
        .filter((c) => c.toLowerCase().includes(lemma.slice(0, Math.max(3, lemma.length - 3))) && c.length <= 60)
        .slice(0, 3),
      synonyms: (Array.isArray(r.synonyms) ? r.synonyms.map(String) : [])
        .map((x) => x.toLowerCase().trim())
        .filter((x) => WORD.test(x) && x !== lemma)
        .slice(0, 4),
    });
  }
  if (!senses.length) return { ok: false, reason: "no usable sense" };
  return {
    ok: true,
    entry: {
      lemma,
      pos: String(o.pos ?? "").toLowerCase(),
      ipa: typeof o.ipa === "string" && o.ipa.length <= 60 ? o.ipa : undefined,
      cefr: CEFR.has(String(o.cefr)) ? String(o.cefr) : undefined,
      family: (Array.isArray(o.family) ? o.family.map(String) : []).map((x) => x.toLowerCase()).filter((x) => WORD.test(x) && x !== lemma).slice(0, 6),
      forms,
      senses,
    },
  };
}

/**
 * Keeps only what the judge called "ok". A sense whose meaning is not ok is dropped;
 * if no sense is left the entry goes to human review.
 */
export function applyJudge(entry: DraftEntry, report: JudgeReport): { entry: DraftEntry; needsReview: boolean } {
  const senses: DraftSense[] = [];
  entry.senses.forEach((s, i) => {
    const j = report.senses?.[i];
    if (!j || j.meaning !== "ok") return;
    const examples = s.examples.filter((_, k) => j.examples?.[k] === "ok");
    if (!examples.length) return;
    senses.push({
      ...s,
      examples,
      collocations: s.collocations.filter((_, k) => j.collocations?.[k] === "ok"),
      synonyms: s.synonyms.filter((_, k) => j.synonyms?.[k] === "ok"),
    });
  });
  const family = entry.family.filter((_, k) => report.family?.[k] === "ok");
  return { entry: { ...entry, family, senses }, needsReview: senses.length === 0 || senses.length < entry.senses.length };
}

const tokens = (tr: string) =>
  tr
    .toLocaleLowerCase("tr")
    .split(/[,;/()]+/)
    .map((t) => t.trim())
    .filter(Boolean);

/** A sense gets a recall card only if its Turkish does not overlap an earlier sense. */
export function recallFlags(senses: { tr: string }[]): boolean[] {
  const seen = new Set<string>();
  return senses.map((s) => {
    const t = tokens(s.tr);
    const clash = t.some((x) => seen.has(x));
    t.forEach((x) => seen.add(x));
    return !clash;
  });
}

const IRREGULAR: Record<string, string> = {
  am: "be", is: "be", are: "be", was: "be", were: "be", been: "be", being: "be",
  has: "have", had: "have", does: "do", did: "do", done: "do",
  went: "go", gone: "go", made: "make", took: "take", taken: "take", gave: "give", given: "give",
  came: "come", saw: "see", seen: "see", knew: "know", known: "know", got: "get", found: "find",
  thought: "think", told: "tell", said: "say", left: "leave", felt: "feel", kept: "keep",
  brought: "bring", bought: "buy", built: "build", taught: "teach", caught: "catch",
  began: "begin", begun: "begin", wrote: "write", written: "write", grew: "grow", grown: "grow",
  became: "become", ran: "run", spent: "spend", meant: "mean", held: "hold", led: "lead",
  children: "child", people: "person", men: "man", women: "woman", feet: "foot", teeth: "tooth",
  lives: "life", better: "good", best: "good", worse: "bad", worst: "bad", less: "little", least: "little",
  further: "far", farther: "far", its: "it", their: "they", them: "they", his: "he", him: "he", her: "she",
};

/** Dictionary forms an English word may come from: plays → play, studied → study, bigger → big. */
export function baseForms(word: string): string[] {
  const w = word.toLowerCase().replace(/['’]s$/, "");
  const out = new Set([w]);
  if (IRREGULAR[w]) out.add(IRREGULAR[w]);
  const cut = (end: string) => (w.endsWith(end) ? w.slice(0, -end.length) : "");
  const add = (x: string) => x.length >= 2 && out.add(x);
  const undouble = (x: string) => (/([bdgklmnprt])\1$/.test(x) ? x.slice(0, -1) : x);
  for (const end of ["ies", "ied", "ier", "iest"]) if (cut(end)) add(cut(end) + "y");
  for (const end of ["es", "s"]) if (cut(end)) add(cut(end));
  for (const end of ["ed", "ing", "er", "est"]) {
    const stem = cut(end);
    if (!stem) continue;
    add(stem);
    add(stem + "e");
    add(undouble(stem));
  }
  if (cut("ly")) add(cut("ly"));
  if (cut("ily")) add(cut("ily") + "y");
  return [...out];
}

/** True when the word, or a dictionary form of it, is on the list. */
export function onList(word: string, list: Set<string>): boolean {
  return baseForms(word).some((b) => list.has(b));
}

/**
 * Word lists a passage's gaps are checked against: most gaps must be
 * words from `oxford` and at least `minTargets` must come from `targets`.
 */
export type PassageWords = { oxford: Set<string>; targets: Set<string>; minTargets?: number; oxfordShare?: number };

/** DET read-and-complete passage: "[[word:shown]]" markers, 5 to 12 gaps. */
export function checkPassage(body: string, words?: PassageWords): { ok: boolean; answers: string[]; targets: string[] } {
  const re = /\[\[([^:\]]+):(\d+)\]\]/g;
  const answers: string[] = [];
  const bad = { ok: false, answers: [] as string[], targets: [] as string[] };
  let m: RegExpExecArray | null;
  while ((m = re.exec(body))) {
    const word = m[1].trim();
    const shown = Number(m[2]);
    if (!/^[A-Za-zÇĞİÖŞÜçğıöşü'-]{2,}$/.test(word)) return bad;
    if (shown < 1 || shown >= word.length) return bad;
    answers.push(/[ÇĞİÖŞÜçğıöşü]/.test(word) ? word.toLocaleLowerCase("tr") : word.toLowerCase());
  }
  const plain = body.replace(re, "$1");
  let ok = answers.length >= 5 && answers.length <= 12 && plain.length >= 160 && plain.length <= 900 && !/[<>{}]/.test(plain);
  const targets = words ? [...new Set(answers.filter((a) => onList(a, words.targets)))] : [];
  if (ok && words) {
    const inOxford = answers.filter((a) => onList(a, words.oxford) || onList(a, words.targets)).length;
    ok = targets.length >= (words.minTargets ?? 3) && inOxford >= Math.ceil(answers.length * (words.oxfordShare ?? 0.7));
  }
  return { ok, answers, targets };
}

export function checkSentence(s: string): boolean {
  const words = s.trim().split(/\s+/);
  return words.length >= 6 && words.length <= 18 && /^[A-Z][A-Za-z ,.'’?-]+[.?]$/.test(s.trim());
}
