"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { senseLevel } from "@/lib/engine/facets";
import { useLearner } from "@/lib/store/LearnerProvider";

export default function SearchPage() {
  const { senses, cards } = useLearner();
  const [q, setQ] = useState("");
  const results = useMemo(() => {
    const term = q.trim().toLocaleLowerCase("tr");
    if (!term) return [];
    const seen = new Set<string>();
    const out: { lemma: string; tr: string; level: string }[] = [];
    for (const { entry, sense } of senses.values()) {
      if (seen.has(entry.id)) continue;
      if (entry.lemma.startsWith(term) || sense.tr.toLocaleLowerCase("tr").includes(term)) {
        seen.add(entry.id);
        out.push({ lemma: entry.lemma, tr: sense.tr, level: senseLevel(cards, sense.id, sense.hasRecall) });
      }
    }
    return out.sort((a, b) => a.lemma.localeCompare(b.lemma)).slice(0, 50);
  }, [q, senses, cards]);

  const term = q.trim().toLowerCase();
  return (
    <div className="flex flex-col gap-4 pop">
      <h1 className="headword text-[34px]">Sözlük</h1>
      <label htmlFor="q" className="sr-only">Kelime ara</label>
      <input id="q" className="input text-[18px]" placeholder="İngilizce kelime ya da Türkçe anlam" value={q} onChange={(e) => setQ(e.target.value)} autoFocus autoCapitalize="off" autoCorrect="off" spellCheck={false} />
      {results.length > 0 ? (
        <ul className="divide-y divide-line rounded-2xl border border-line">
          {results.map((r) => (
            <li key={r.lemma}>
              <Link href={`/w/${encodeURIComponent(r.lemma)}`} className="tap flex items-baseline justify-between gap-3 px-4 py-3 hover:bg-soft">
                <span className="min-w-0 truncate"><b>{r.lemma}</b> <span className="text-mute">· {r.tr}</span></span>
                {r.level !== "new" && <span className="chip shrink-0">{r.level === "mastered" ? "kalıcı" : "öğreniliyor"}</span>}
              </Link>
            </li>
          ))}
        </ul>
      ) : term ? (
        <div className="text-mute">
          <p>Cihazındaki paketlerde bulunamadı.</p>
          {/^[a-z][a-z' -]*$/.test(term) && (
            <Link href={`/w/${encodeURIComponent(term)}`} className="mt-2 inline-block font-semibold text-co">“{term}” için sözlüğe bak</Link>
          )}
        </div>
      ) : (
        <p className="text-mute">Cihazındaki paketlerdeki tüm kelimeler burada aranır.</p>
      )}
    </div>
  );
}
