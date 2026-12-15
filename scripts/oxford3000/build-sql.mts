// Turns checked Oxford 3000 entries into SQL files for the Supabase SQL Editor.
//
//   node --experimental-strip-types scripts/oxford3000/build-sql.mts
//
// Reads supabase/seed/oxford3000/entries/*.jsonl and writes supabase/seed/oxford3000/sql/.
// Each file is one DO block, because the SQL Editor runs statements separately. It
// stores each word the way the generation worker does (functions/generate: doWord),
// skips any word that is already live, hidden or written by a person, closes the
// word's queue job and rebuilds the Oxford packs. Running a file twice is harmless.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkDraft, recallFlags } from "../../supabase/functions/_shared/validate.ts";
import { entryProblems, readEntries } from "./check.mts";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../supabase/seed/oxford3000");
const MAX_BYTES = 400_000; // keeps each file small enough to paste into the SQL Editor

const files = readdirSync(join(root, "entries")).filter((f) => f.endsWith(".jsonl")).sort().map((f) => join(root, "entries", f));
const byPack = readEntries(files);

type Row = { lemma: string; pos: string; ipa: string | null; cefr: string; family: string[]; senses: unknown[] };
const levels = new Map<string, { pack: string; rows: Row[] }[]>();
let bad = 0;
for (const [pack, entries] of byPack) {
  const level = pack.split("-")[1].toUpperCase();
  const rows: Row[] = [];
  for (const [lemma, o] of entries) {
    const problems = lemma.startsWith("#") ? [lemma] : entryProblems(o, lemma);
    if (problems.length) {
      bad++;
      console.error(`${pack} ${lemma}: ${problems.join("; ")}`);
      continue;
    }
    const r = checkDraft(o, lemma);
    if (!r.ok) continue;
    const e = r.entry;
    const flags = recallFlags(e.senses);
    rows.push({
      lemma,
      pos: e.pos || "word",
      ipa: e.ipa ?? null,
      cefr: level,
      family: e.family,
      senses: e.senses.map((s, i) => ({ ...s, forms: e.forms, recall: flags[i] })),
    });
  }
  levels.set(level, [...(levels.get(level) ?? []), { pack, rows }]);
}
if (bad) {
  console.error(`${bad} entries have problems; fix them and run again.`);
  process.exit(1);
}

const block = (title: string, rows: Row[]) => {
  const json = JSON.stringify(rows);
  if (json.includes("$json$")) throw new Error("entry text contains $json$");
  return `-- ${title}
-- Run after supabase/migrations/20261215000000_oxford3000.sql. Safe to run again.
do $seed$
declare
  v_rows jsonb := $json$${json}$json$::jsonb;
  e jsonb;
  s jsonb;
  v_lex text;
  v_sense text;
  v_pos integer;
  v_added integer := 0;
  v_skipped integer := 0;
begin
  for e in select value from jsonb_array_elements(v_rows) loop
    -- Never overwrite a word that is live, hidden or written by a person:
    -- learners' review history points at its sense ids.
    if exists (
      select 1 from public.lexemes
      where lemma = e->>'lemma' and (status in ('live', 'hidden') or quality = 'human')
    ) then
      v_skipped := v_skipped + 1;
      continue;
    end if;
    insert into public.lexemes (lemma, pos, ipa, cefr, family, quality, status, updated_at)
    values (
      e->>'lemma', e->>'pos', e->>'ipa', e->>'cefr',
      array(select jsonb_array_elements_text(e->'family')),
      'ai_verified', 'live', now()
    )
    on conflict (lemma, pos) do update
      set ipa = excluded.ipa, cefr = excluded.cefr, family = excluded.family,
          quality = 'ai_verified', status = 'live', updated_at = now()
    returning id into v_lex;
    delete from public.senses where lexeme_id = v_lex;
    v_pos := 0;
    for s in select value from jsonb_array_elements(e->'senses') loop
      v_pos := v_pos + 1;
      insert into public.senses (lexeme_id, position, tr, en, collocations, synonyms, forms, has_recall)
      values (
        v_lex, v_pos, s->>'tr', s->>'en',
        array(select jsonb_array_elements_text(s->'collocations')),
        array(select jsonb_array_elements_text(s->'synonyms')),
        array(select jsonb_array_elements_text(s->'forms')),
        (s->>'recall')::boolean
      )
      returning id into v_sense;
      insert into public.examples (sense_id, en, tr, form, source)
      select v_sense, x->>'en', x->>'tr', x->>'form', 'oxford3000-seed'
      from jsonb_array_elements(s->'examples') x;
    end loop;
    update public.gen_jobs set status = 'done', error = null, updated_at = now()
    where kind = 'word' and key = e->>'lemma' and status in ('queued', 'failed', 'review');
    v_added := v_added + 1;
  end loop;
  perform public.refresh_official_pack(id) from public.packs where kind = 'official' and id like 'ox3000-%';
  raise notice '% words added, % already in the dictionary', v_added, v_skipped;
end $seed$;
`;
};

const out = join(root, "sql");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
let n = 0;
for (const [level, packs] of [...levels].sort()) {
  // Split a level into a few files of whole packs, each under MAX_BYTES.
  const groups: { pack: string; rows: Row[] }[][] = [[]];
  let size = 0;
  for (const p of packs) {
    const bytes = Buffer.byteLength(JSON.stringify(p.rows));
    if (groups.at(-1)!.length && size + bytes > MAX_BYTES) {
      groups.push([]);
      size = 0;
    }
    groups.at(-1)!.push(p);
    size += bytes;
  }
  groups.forEach((g, i) => {
    const rows = g.flatMap((p) => p.rows);
    const name = `oxford3000_${level.toLowerCase()}_${i + 1}.sql`;
    const title = `Oxford 3000 dictionary entries, ${level} part ${i + 1} of ${groups.length}: ${g.map((p) => p.pack).join(", ")} (${rows.length} words).`;
    writeFileSync(join(out, name), block(title, rows));
    n += rows.length;
    console.log(`${name}: ${rows.length} words, ${Math.round(Buffer.byteLength(block(title, rows)) / 1024)} KB`);
  });
}
console.log(`${n} words written to ${out}`);
