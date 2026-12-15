import Link from "next/link";
import { POS_TR, type Entry, type Sense } from "@/lib/content/types";
import { SpeakButton } from "./SpeakButton";

/**
 * A dictionary entry. With `focus`, that sense comes first and large; with
 * `only` too, the other senses are left out, so a word with several meanings
 * is taught one meaning at a time.
 */
export function EntryView({ entry, focus, only = false, compact = false, page = false }: { entry: Entry; focus?: Sense; only?: boolean; compact?: boolean; page?: boolean }) {
  const Heading = page ? "h1" : "h2";
  const senses = focus ? (only ? [focus] : [focus, ...entry.senses.filter((s) => s.id !== focus.id)]) : entry.senses;
  const nth = focus && entry.senses.length > 1 ? entry.senses.findIndex((s) => s.id === focus.id) + 1 : 0;
  return (
    <article>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <Heading className={`headword break-words ${compact ? "text-[34px]" : "text-[44px]"} leading-[1.05]`}>{entry.lemma}</Heading>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-mute">
            {entry.ipa && <span>{entry.ipa}</span>}
            {entry.pos && <span>{POS_TR[entry.pos] ?? entry.pos}</span>}
            {entry.cefr && <span className="chip">{entry.cefr}</span>}
            {entry.quality === "user" && <span className="chip">kendi eklediğin</span>}
            {entry.quality === "sample" && <span className="chip">örnek içerik</span>}
          </p>
        </div>
        <SpeakButton text={entry.lemma} />
      </div>

      {only && nth > 0 && (
        <p className="label mt-4">
          {entry.senses.length} anlamdan {nth}.
        </p>
      )}

      <ol className={`${only && nth > 0 ? "mt-2" : "mt-5"} flex flex-col gap-5`}>
        {senses.map((s, i) => (
          <li key={s.id} className={i === 0 ? "border-l-[3px] border-co pl-4" : "border-l-[3px] border-line pl-4"}>
            <p className={i === 0 ? "text-[19px] font-semibold" : "text-[16px] font-semibold"}>{s.tr}</p>
            {s.en && <p className="mt-0.5 text-[15px] text-mute">{s.en}</p>}
            {s.hintTr && <p className="mt-1 text-[14px] text-mute">{s.hintTr}</p>}
            {(i === 0 || !compact) &&
              s.examples.slice(0, 2).map((ex, k) => (
                <div key={k} className="mt-2">
                  <p className="italic">{ex.en}</p>
                  {ex.tr && <p className="text-[14px] text-mute">{ex.tr}</p>}
                </div>
              ))}
            {i === 0 && s.collocations.length > 0 && (
              <div className="mt-3">
                <p className="label">Kalıplar</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {s.collocations.map((c) => (
                    <span key={c} className="chip">{c}</span>
                  ))}
                </div>
              </div>
            )}
          </li>
        ))}
      </ol>

      {entry.family.length > 0 && (
        <div className="mt-5">
          <p className="label">Kelime ailesi</p>
          <p className="mt-1">{entry.family.join(" · ")}</p>
        </div>
      )}

      {entry.confusables.length > 0 && (
        <div className="mt-4 rounded-xl bg-hl/40 px-4 py-3 text-ink dark:bg-hl/15">
          <span className="font-semibold">Karıştırma: </span>
          {entry.confusables.map((c, i) => (
            <span key={c.lemma}>
              {i > 0 && ", "}
              <Link href={`/w/${encodeURIComponent(c.lemma)}`} className="underline">{c.lemma}</Link> = {c.tr}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}
