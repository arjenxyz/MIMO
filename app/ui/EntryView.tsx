import Link from "next/link";
import { spell } from "@/lib/content/spell";
import { trTip } from "@/lib/content/trTips";
import type { ReactNode } from "react";
import { POS_LABEL, type Entry, type Sense } from "@/lib/content/types";
import { Note } from "./Note";
import { SayIt } from "./SayIt";
import { SpeakButton } from "./SpeakButton";

function escape(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** The example sentence with the taught word (or one of its forms) in bold. */
function Marked({ text, words }: { text: string; words: string[] }) {
  const list = [...new Set(words.filter(Boolean))].sort((a, b) => b.length - a.length).map(escape);
  if (!list.length) return <>{text}</>;
  const re = new RegExp(`\\b(${list.join("|")})\\b`, "gi");
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index! > last) parts.push(text.slice(last, m.index));
    parts.push(
      <b key={m.index} className="font-semibold text-ink">
        {m[0]}
      </b>
    );
    last = m.index! + m[0].length;
  }
  parts.push(text.slice(last));
  return <>{parts}</>;
}

function Examples({ sense, lemma, max = 2 }: { sense: Sense; lemma: string; max?: number }) {
  const list = sense.examples.slice(0, max);
  if (!list.length) return null;
  return (
    <div className="mt-4 rounded-xl bg-soft/60 px-4">
      {list.map((ex, k) => (
        <div key={k} className={`py-3 ${k > 0 ? "border-t border-line" : ""}`}>
          <p className="text-[16px] leading-relaxed text-ink/90">
            <Marked text={ex.en} words={[lemma, ...sense.forms]} />
          </p>
          {ex.tr && <p lang="tr" className="mt-0.5 text-[14px] leading-relaxed text-mute">{ex.tr}</p>}
        </div>
      ))}
    </div>
  );
}

/**
 * A dictionary entry. With `focus`, that sense comes first and large; with
 * `only` too, the other senses are left out, so a word with several meanings
 * is taught one meaning at a time.
 */
export function EntryView({
  entry,
  focus,
  only = false,
  compact = false,
  page = false,
  examples = 2,
}: {
  entry: Entry;
  focus?: Sense;
  only?: boolean;
  compact?: boolean;
  page?: boolean;
  /** How many example sentences to show for the main meaning. A lesson keeps one back for a later question. */
  examples?: number;
}) {
  const Heading = "h2";
  const Sub = page ? "h2" : "h3";
  const main = focus ?? entry.senses[0];
  const others = only ? [] : entry.senses.filter((s) => s.id !== main?.id);
  const nth = entry.senses.length > 1 && main ? entry.senses.findIndex((s) => s.id === main.id) + 1 : 0;
  const details = entry.family.length > 0 || entry.confusables.length > 0;

  return (
    <article>
      {page ? (
        // The page's title already says the word; here is how it sounds.
        <div className="flex items-center gap-4">
          <SpeakButton text={entry.lemma} big />
          <div className="min-w-0">
            <SayIt word={entry.lemma} className="" />
            {entry.quality === "user" && <span className="chip mt-1.5 inline-block">added by you</span>}
          </div>
        </div>
      ) : (
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <Heading className={`headword break-words ${compact ? "text-[34px]" : "text-[44px]"} leading-[1.05]`}>{spell(entry.lemma, entry.senses.length === 1 || focus ? main?.tr : undefined)}</Heading>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-mute">
            {entry.ipa && <span>{entry.ipa}</span>}
            {entry.ipa && entry.pos && <span aria-hidden="true">·</span>}
            {entry.pos && <span>{POS_LABEL[entry.pos] ?? entry.pos}</span>}
            {entry.cefr && <span className="chip ml-1">{entry.cefr}</span>}
            {entry.quality === "user" && <span className="chip">added by you</span>}
            {entry.quality === "sample" && <span className="chip">sample</span>}
          </p>
        </div>
        <SpeakButton text={entry.lemma} />
      </div>
      )}
      {!compact && !page && <SayIt word={entry.lemma} />}

      {main && (
        <section className="mt-6" aria-label="Meaning">
          {nth > 0 && <p className="label">{only ? `Meaning ${nth} of ${entry.senses.length}` : `Meaning ${nth}`}</p>}
          <p lang="tr" className={`${nth > 0 ? "mt-1" : ""} ${page ? "font-show text-[32px] font-bold leading-[1.15] tracking-[-0.02em]" : compact ? "text-[22px] font-semibold leading-snug" : "text-[26px] font-bold leading-snug tracking-[-0.01em]"}`}>{main.tr}</p>
          {main.en && <p className={`mt-1 leading-relaxed text-mute ${page ? "text-[17px]" : "text-[15px]"}`}>{main.en}</p>}

          <Examples sense={main} lemma={entry.lemma} max={examples} />

          {(main.hintTr || trTip(entry.lemma)) && (
            <Note title="Watch out" className="mt-3">
              <span lang="tr">{main.hintTr || trTip(entry.lemma)}</span>
            </Note>
          )}

          {main.collocations.length > 0 && (
            <div className="mt-4">
              <p className="label">Common phrases</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {main.collocations.map((c) => (
                  <span key={c} className="chip">{c}</span>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {others.length > 0 && (
        <section className="mt-7">
          <Sub className="label">Other meanings</Sub>
          <ol className="mt-2 divide-y divide-line border-y border-line">
            {others.map((s) => (
              <li key={s.id} className="flex gap-3 py-3">
                <span className="w-5 shrink-0 pt-0.5 text-[14px] tabular-nums text-mute">{entry.senses.indexOf(s) + 1}.</span>
                <div className="min-w-0">
                  <p lang="tr" className="font-semibold">{s.tr}</p>
                  {s.en && <p className="mt-0.5 text-[14px] leading-relaxed text-mute">{s.en}</p>}
                  {!compact && s.examples[0] && (
                    <p className="mt-1.5 text-[15px] leading-relaxed text-ink/90">
                      <Marked text={s.examples[0].en} words={[entry.lemma, ...s.forms]} />
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {details && (
        <dl className="mt-7 divide-y divide-line rounded-xl border border-line">
          {entry.family.length > 0 && (
            <div className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:gap-4">
              <dt className="label sm:w-28 sm:shrink-0 sm:pt-0.5">Word family</dt>
              <dd>{entry.family.join(", ")}</dd>
            </div>
          )}
          {entry.confusables.length > 0 && (
            <div className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:gap-4">
              <dt className="label sm:w-28 sm:shrink-0 sm:pt-0.5">Don&apos;t confuse with</dt>
              <dd className="flex flex-col gap-1">
                {entry.confusables.map((c) => (
                  <span key={c.lemma}>
                    <Link href={`/w/${encodeURIComponent(c.lemma)}`} className="font-semibold text-co underline decoration-co/30 underline-offset-4 hover:decoration-co">
                      {spell(c.lemma, c.tr)}
                    </Link>{" "}
                    <span lang="tr" className="text-mute">{c.tr}</span>
                  </span>
                ))}
              </dd>
            </div>
          )}
        </dl>
      )}
    </article>
  );
}
