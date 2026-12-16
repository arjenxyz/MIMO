"use client";

import { useEffect, useMemo, useState } from "react";
import type { Pack, PackMeta } from "@/lib/content/types";
import * as remote from "@/lib/store/remote";
import { LEVELS, oxford, type LevelId } from "@/app/drill/source";
import { cap } from "./shared";

const PER_LEVEL = 5;
const PASS = 4;

type Question = { lemma: string; answer: string; options: string[] };
export type PlacementResult = { suggested: LevelId; scores: Partial<Record<LevelId, number>> };

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Five meaning questions from a level's first pack, each with three wrong Turkish meanings from the same pack. */
function questionsFrom(pack: Pack): Question[] {
  const words = pack.entries.filter((e) => e.senses.length && e.senses[0].tr);
  const pool = [...new Set(words.map((e) => e.senses[0].tr))];
  return shuffle(words)
    .slice(0, PER_LEVEL)
    .map((e) => {
      const answer = e.senses[0].tr;
      const wrong = shuffle(pool.filter((t) => t !== answer)).slice(0, 3);
      return { lemma: e.lemma, answer, options: shuffle([answer, ...wrong]) };
    });
}

function firstPack(level: LevelId, catalog: PackMeta[]) {
  return catalog
    .map((m) => ({ m, ox: oxford(m.id) }))
    .filter((x) => x.ox?.level === level)
    .sort((a, b) => a.ox!.part - b.ox!.part)[0]?.m;
}

/**
 * A short placement test: five words per level, starting at A1. Four right
 * moves on to the next level; fewer stops there and suggests that level.
 */
export function Placement({
  catalog,
  onDone,
  onCancel,
}: {
  catalog: PackMeta[];
  onDone: (r: PlacementResult) => void;
  onCancel: () => void;
}) {
  const levels = useMemo(() => LEVELS.filter((l) => firstPack(l.id, catalog)), [catalog]);
  const [li, setLi] = useState(0);
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [qi, setQi] = useState(0);
  const [right, setRight] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [scores, setScores] = useState<Partial<Record<LevelId, number>>>({});
  const [err, setErr] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const level = levels[li];

  useEffect(() => {
    if (!level) return;
    let live = true;
    setQuestions(null);
    setErr(null);
    remote
      .downloadPack(firstPack(level.id, catalog)!)
      .then((p) => live && setQuestions(questionsFrom(p)))
      .catch(() => live && setErr("Sorular yüklenemedi. Bağlantını kontrol et."));
    return () => {
      live = false;
    };
  }, [level, catalog, retry]);

  if (!level) return null;
  const q = questions?.[qi];
  const total = levels.length * PER_LEVEL;
  const asked = li * PER_LEVEL + qi + (picked ? 1 : 0);

  function choose(option: string | null) {
    if (!q || picked) return;
    const ok = option === q.answer;
    setPicked(option ?? "");
    const nextRight = right + (ok ? 1 : 0);
    window.setTimeout(() => {
      setPicked(null);
      if (qi + 1 < (questions?.length ?? 0)) {
        setRight(nextRight);
        setQi(qi + 1);
        return;
      }
      const s = { ...scores, [level.id]: nextRight };
      setScores(s);
      if (nextRight >= PASS && li + 1 < levels.length) {
        setLi(li + 1);
        setQi(0);
        setRight(0);
      } else {
        onDone({ suggested: level.id, scores: s });
      }
    }, ok ? 450 : 900);
  }

  return (
    <section className="flex flex-col">
      <div className="flex items-baseline justify-between gap-3 text-[14px] text-mute">
        <span className="label">Seviye testi · {level.name}</span>
        <button type="button" className="tap min-h-[44px] px-1 underline" onClick={onCancel}>
          Testi geç
        </button>
      </div>
      <ol className="mt-1 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${levels.length}, 1fr)` }} aria-label="Düzeyler">
        {levels.map((l, i) => {
          const fill = i < li ? 100 : i === li ? ((qi + (picked ? 1 : 0)) / PER_LEVEL) * 100 : 0;
          return (
            <li key={l.id} className="flex flex-col gap-1">
              <span className="h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
                <span className="block h-full rounded-full bg-co transition-[width] duration-300" style={{ width: `${fill}%` }} />
              </span>
              <span className={`text-center text-[12px] ${i === li ? "font-semibold text-ink" : "text-mute"}`}>{l.name}</span>
            </li>
          );
        })}
      </ol>
      <p className="sr-only" aria-live="polite">
        {total} sorudan {Math.min(asked + 1, total)}.
      </p>

      {err ? (
        <div className="card mt-6 p-5 text-center">
          <p className="text-bad">{err}</p>
          <button type="button" className="btn btn-ghost mt-3" onClick={() => setRetry((n) => n + 1)}>
            Yeniden dene
          </button>
        </div>
      ) : !q ? (
        <p className="mt-10 text-center text-mute">Sorular hazırlanıyor…</p>
      ) : (
        <>
          <div key={`${level.id}-${qi}`} className="card pop mt-5 grid min-h-[136px] place-items-center px-4 py-6 text-center">
            <div>
              <p className="text-[14px] text-mute">Bu kelimenin anlamı ne?</p>
              <h1 className="headword mt-1 text-[42px] leading-tight">{cap(q.lemma)}</h1>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {q.options.map((o) => {
              const state = picked === null ? "" : o === q.answer ? "border-ok bg-okbg text-ok" : o === picked ? "border-bad bg-badbg text-bad" : "opacity-50";
              return (
                <button
                  key={o}
                  type="button"
                  disabled={picked !== null}
                  onClick={() => choose(o)}
                  className={`tap press min-h-[56px] rounded-2xl border border-line bg-paper px-4 py-3 text-left font-medium transition-colors hover:border-co disabled:cursor-default ${state}`}
                >
                  {o}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={picked !== null}
            onClick={() => choose(null)}
            className="tap mx-auto mt-3 min-h-[44px] px-4 text-[15px] text-mute underline"
          >
            Bilmiyorum
          </button>
        </>
      )}
      <p className="mt-2 text-center text-[13px] text-mute">Her düzeyden 5 soru. Emin değilsen tahmin etme, &ldquo;Bilmiyorum&rdquo; de.</p>
    </section>
  );
}
