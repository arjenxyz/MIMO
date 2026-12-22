"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { DetItem } from "@/lib/content/sample";
import { useLearner } from "@/lib/store/LearnerProvider";
import { detAnswers, type DetAnswer } from "@/lib/store/local";
import * as remote from "@/lib/store/remote";
import { solvedPassages } from "@/lib/store/readingSolved";
import { PageHero } from "@/app/ui/PageHero";
import { Squiggle } from "@/app/ui/Scribble";
import { ReadSpot } from "@/app/ui/art/Art";
import { Icon } from "../../ui/Icon";
import { Loading } from "../../ui/Loading";
import { usePracticeAccess } from "../access";

const LEVEL_NOTE: Record<remote.ReadLevel, string> = {
  A1: "Short texts about everyday life",
  A2: "Stories about trips, work and home",
  B1: "Longer texts with opinions and ideas",
};
const KEY = "mimo.read.level";

/** Reading passages by level: pick a level, then a passage. Each run plays that passage and the next four. */
export default function LevelsPage() {
  const router = useRouter();
  const { access } = usePracticeAccess();
  const { ready } = useLearner();
  const allowed = access === "open" || access === "developer";
  const [items, setItems] = useState<DetItem[] | null>(null);
  const [done, setDone] = useState<DetAnswer[]>([]);
  const [solved, setSolved] = useState<Set<number>>(new Set());
  const [level, setLevel] = useState<remote.ReadLevel>("A1");

  useEffect(() => {
    if (access === "locked") router.replace("/practice");
  }, [access, router]);
  useEffect(() => {
    try {
      const v = localStorage.getItem(KEY);
      if (v && (remote.READ_LEVELS as readonly string[]).includes(v)) setLevel(v as remote.ReadLevel);
    } catch {
      // Starts at A1.
    }
  }, []);
  useEffect(() => {
    if (!allowed) return;
    remote.detLevelItems().then(setItems).catch(() => setItems([]));
  }, [allowed]);
  useEffect(() => {
    if (!ready) return;
    detAnswers().then(setDone).catch(() => setDone([]));
    solvedPassages().then(setSolved).catch(() => undefined);
  }, [ready]);

  const best = useMemo(() => {
    const m = new Map<number, number>();
    for (const d of done) if (d.kind === "read_complete" && d.total) m.set(d.itemId, Math.max(m.get(d.itemId) ?? 0, Math.round((d.correct / d.total) * 100)));
    return m;
  }, [done]);

  if (!allowed || !items) return <Loading />;
  const list = items.filter((p) => p.cefr === level);
  const isDone = (id: number) => solved.has(id) || best.has(id);
  const read = list.filter((p) => isDone(p.id)).length;
  const next = list.find((p) => !isDone(p.id));

  function pick(l: remote.ReadLevel) {
    setLevel(l);
    try {
      localStorage.setItem(KEY, l);
    } catch {
      // Kept for this visit only.
    }
  }

  return (
    <div className="flex flex-col gap-5 pop">
      <Link href="/practice" className="tap -mb-2 inline-flex items-center gap-1.5 self-start text-[15px] font-semibold text-mute hover:text-ink">
        <Icon name="back" size={18} /> Practice
      </Link>
      <PageHero label="Read and fill the gaps" title={<Squiggle>Reading by level</Squiggle>} art={<ReadSpot className="w-full" />}>
        Pick your level. Every passage uses Oxford words of that level.
      </PageHero>

      <div role="tablist" aria-label="Level" className="grid grid-cols-3 gap-2">
        {remote.READ_LEVELS.map((l) => {
          const n = items.filter((p) => p.cefr === l).length;
          return (
            <button
              key={l}
              role="tab"
              type="button"
              aria-selected={level === l}
              onClick={() => pick(l)}
              className={`tap press flex min-h-[64px] flex-col items-start justify-center rounded-2xl border-2 px-3.5 text-left ${level === l ? "border-ink bg-hl shadow-[2px_3px_0_0_rgb(var(--ink)/0.9)]" : "border-line bg-paper hover:border-ink/50"}`}
            >
              <span className="text-[20px] font-bold leading-none">{l}</span>
              <span className="mt-1 text-[13px] text-mute">{n} passages</span>
            </button>
          );
        })}
      </div>

      {list.length === 0 ? (
        <p className="rounded-2xl bg-soft px-4 py-5 text-center text-mute">No passages at this level yet.</p>
      ) : (
        <>
          <section className="rounded-2xl bg-co p-5 text-white dark:text-paper">
            <p className="text-[15px] opacity-90">
              {LEVEL_NOTE[level]} · {read} of {list.length} done
            </p>
            {next ? (
              <>
                <p className="mt-1 font-serif text-[24px] font-bold leading-tight">{next.title}</p>
                <Link href={`/practice/read-complete?id=${next.id}`} className="btn btn-hl mt-4 w-full">
                  {read ? "Go on reading" : "Start reading"}
                </Link>
              </>
            ) : (
              <p className="mt-1 font-serif text-[24px] font-bold leading-tight">You finished every {level} passage. Try the next level!</p>
            )}
          </section>

          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {list.map((p, i) => {
              const score = best.get(p.id);
              const finished = isDone(p.id);
              return (
                <li key={p.id}>
                  <Link href={`/practice/read-complete?id=${p.id}`} className="tap card flex min-h-[60px] items-center gap-3 px-4 hover:border-co">
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[13px] font-bold ${finished ? "bg-okbg text-ok" : "bg-soft text-co"}`}>
                      {finished ? <Icon name="check" size={18} /> : i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{p.title}</span>
                      {finished && <span className="block text-[13px] text-mute">Done{score !== undefined ? ` · ${score}%` : ""}</span>}
                    </span>
                    <Icon name="arrow" size={18} className="shrink-0 text-co" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
