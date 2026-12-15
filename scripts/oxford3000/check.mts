// Checks Oxford 3000 dictionary entries before they are turned into SQL.
//
//   node --experimental-strip-types scripts/oxford3000/check.mts supabase/seed/oxford3000/entries/ox3000-a1-1.jsonl
//
// The pack comes from the file name (ox3000-a1-1.jsonl, ox3000-a1-1.part2.jsonl and so
// on). Each line is one entry; every lemma must belong to that pack. Words of the pack
// that the file leaves out are only counted: the generation queue writes those later.
import { readFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { checkDraft, wordForm } from "../../supabase/functions/_shared/validate.ts";

const here = dirname(fileURLToPath(import.meta.url));
const lists: Record<string, string[]> = JSON.parse(readFileSync(join(here, "../../supabase/seed/oxford3000/lists.json"), "utf8"));

const POS = new Set([
  "noun", "verb", "adjective", "adverb", "preposition", "conjunction", "pronoun", "determiner",
  "exclamation", "number", "modal verb", "auxiliary verb", "article", "phrase",
]);
const WORD = /^[a-z][a-z' -]{0,40}$/;
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/** Problems with one entry, as short sentences. Empty when the entry is fine. */
export function entryProblems(o: any, lemma: string): string[] {
  const out: string[] = [];
  const r = checkDraft(o, lemma);
  if (!r.ok) return [`refused: ${r.reason}`];
  const e = r.entry;
  if (!POS.has(e.pos)) out.push(`pos "${e.pos}" is not one of: ${[...POS].join(", ")}`);
  if (!e.ipa || !/^\/.+\/$/.test(e.ipa)) out.push("ipa missing or not between slashes");
  if (!Array.isArray(o.senses) || o.senses.length < 1 || o.senses.length > 3) out.push("needs 1 to 3 senses");
  if (e.senses.length !== (o.senses ?? []).length) out.push("a sense was dropped (empty tr/en or no usable example)");
  for (const f of o.forms ?? []) if (f !== String(f).toLowerCase() || !WORD.test(f)) out.push(`bad form "${f}"`);
  for (const f of o.family ?? []) if (!WORD.test(f) || f === lemma) out.push(`bad family word "${f}"`);
  (o.senses ?? []).forEach((s: any, i: number) => {
    const k = e.senses[i];
    const tag = `sense ${i + 1}`;
    if (!s.tr || words(s.tr) > 8) out.push(`${tag}: tr empty or over 8 words`);
    if (!s.en || words(s.en) > 20) out.push(`${tag}: en empty or over 20 words`);
    if (!Array.isArray(s.examples) || s.examples.length !== 2) out.push(`${tag}: needs exactly 2 examples`);
    if (k && k.examples.length !== (s.examples ?? []).length) out.push(`${tag}: an example was dropped (its form must be in forms and in the sentence)`);
    (s.examples ?? []).forEach((x: any, j: number) => {
      const n = words(String(x.en ?? ""));
      if (n < 6 || n > 24) out.push(`${tag} example ${j + 1}: ${n} words (6 to 24)`);
      if (!x.tr || String(x.tr).length < 8) out.push(`${tag} example ${j + 1}: Turkish missing`);
      if (x.form && !wordForm(String(x.en ?? ""), x.form)) out.push(`${tag} example ${j + 1}: form "${x.form}" not in the sentence`);
    });
    if (k && k.collocations.length !== (s.collocations ?? []).length) out.push(`${tag}: a collocation was dropped (must contain the word, 60 characters at most, 3 at most)`);
    if (k && k.synonyms.length !== (s.synonyms ?? []).length) out.push(`${tag}: a synonym was dropped (one lowercase word, not the lemma, 4 at most)`);
  });
  return out;
}

/** Reads entry files, grouped by pack. Throws on a file whose pack is unknown. */
export function readEntries(files: string[]): Map<string, Map<string, unknown>> {
  const byPack = new Map<string, Map<string, unknown>>();
  for (const f of files) {
    const pack = basename(f).split(".")[0];
    if (!lists[pack]) throw new Error(`${f}: name must start with a pack id such as ox3000-a1-1`);
    const m = byPack.get(pack) ?? new Map<string, unknown>();
    byPack.set(pack, m);
    readFileSync(f, "utf8").split("\n").forEach((line, i) => {
      if (!line.trim()) return;
      let o: any;
      try {
        o = JSON.parse(line);
      } catch {
        m.set(`#bad-json ${f}:${i + 1}`, null);
        return;
      }
      const lemma = String(o?.lemma ?? "");
      m.set(m.has(lemma) ? `#duplicate ${lemma}` : lemma, o);
    });
  }
  return byPack;
}

function main(files: string[]) {
  if (!files.length) {
    console.log("Usage: node --experimental-strip-types scripts/oxford3000/check.mts <pack>.jsonl ...");
    process.exit(2);
  }
  let bad = 0;
  for (const [pack, entries] of readEntries(files)) {
    const want = new Set(lists[pack]);
    const problems: string[] = [];
    for (const [lemma, o] of entries) {
      if (lemma.startsWith("#")) problems.push(lemma.slice(1));
      else if (!want.has(lemma)) problems.push(`${lemma}: not in ${pack}`);
      else for (const p of entryProblems(o, lemma)) problems.push(`${lemma}: ${p}`);
    }
    const missing = [...want].filter((w) => !entries.has(w)).length;
    bad += problems.length;
    for (const p of problems) console.log(`${pack} ${p}`);
    console.log(`${pack}: ${entries.size} entries, ${missing} of ${want.size} words missing, ${problems.length} problems`);
  }
  process.exit(bad ? 1 : 0);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) main(process.argv.slice(2));
