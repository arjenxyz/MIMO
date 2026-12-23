"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { DetItem } from "@/lib/content/sample";
import { useLearner } from "@/lib/store/LearnerProvider";
import { detAnswers, type DetAnswer } from "@/lib/store/local";
import * as remote from "@/lib/store/remote";
import { solvedPassages } from "@/lib/store/readingSolved";
import { Icon } from "../../ui/Icon";
import { Loading } from "../../ui/Loading";
import { PondPage } from "@/app/ui/pond/PondPage";
import { BOOK } from "@/lib/pondSpots";

const LEVEL_NOTE: Record<remote.ReadLevel, string> = {
  A1: "Short texts about everyday life",
  A2: "Stories about trips, work and home",
  B1: "Longer texts with opinions and ideas",
};
const KEY = "mimo.read.level";

/** Reading passages by level: pick a level, then a passage. Each run plays that passage and the next four. */
export default function LevelsPage() {
  const { ready } = useLearner();
  const [items, setItems] = useState<DetItem[] | null>(null);
  const [done, setDone] = useState<DetAnswer[]>([]);
  const [solved, setSolved] = useState<Set<number>>(new Set());
  const [level, setLevel] = useState<remote.ReadLevel>("A1");

  useEffect(() => {
    try {
      const v = localStorage.getItem(KEY);
      if (v && (remote.READ_LEVELS as readonly string[]).includes(v)) setLevel(v as remote.ReadLevel);
    } catch {
      // Starts at A1.
    }
  }, []);
  useEffect(() => {
    remote.detLevelItems().then(setItems).catch(() => setItems([]));
  }, []);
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

  if (!items) return <Loading />;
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
    <PondPage title="Reading by level" note="Read a short text and fill the gaps." back={{ href: "/practice", label: "Practice" }} spot={BOOK} max={860}>
      <div className="flex flex-col gap-6">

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
              className={`tap press flex min-h-[72px] flex-col items-start justify-center rounded-2xl px-4 text-left transition-colors ${level === l ? "bg-co text-white" : "bg-soft text-ink hover:bg-line"}`}
            >
              <b className="font-show text-[24px] leading-none">{l}</b>
              <span className={`mt-1 text-[14px] ${level === l ? "text-white" : "text-mute"}`}>{n} texts</span>
            </button>
          );
        })}
      </div>

      {list.length === 0 ? (
        <p className="rounded-2xl bg-soft px-4 py-5 text-center text-mute">No passages at this level yet.</p>
      ) : (
        <>
          <section className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="text-[15px] text-mute">
                {LEVEL_NOTE[level]}. {read} of {list.length} done.
              </p>
              <h2 className="headword mt-1 text-[24px] leading-tight">{next ? next.title : `You finished every ${level} passage. Try the next level!`}</h2>
            </div>
            {next && (
              <Link href={`/practice/read-complete?id=${next.id}`} className="btn btn-hl press min-h-[54px] shrink-0 px-6 text-[18px]">
                {read ? "Go on reading" : "Start reading"} <Icon name="arrow" size={20} />
              </Link>
            )}
          </section>

          <ul className="grid gap-x-12 sm:grid-cols-2">
            {list.map((p, i) => {
              const score = best.get(p.id);
              const finished = isDone(p.id);
              return (
                <li key={p.id} className="border-t border-line">
                  <Link href={`/practice/read-complete?id=${p.id}`} className="tap group flex min-h-[64px] items-center gap-3.5 rounded-xl">
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[13px] font-bold ${finished ? "bg-okbg text-ok" : "bg-soft text-co"}`}>
                      {finished ? <Icon name="check" size={18} /> : i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-show text-[18px] font-bold group-hover:underline">{p.title}</span>
                      {finished && <span className="block text-[14px] text-mute">Done{score !== undefined ? `, ${score}%` : ""}</span>}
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
    </PondPage>
  );
}
