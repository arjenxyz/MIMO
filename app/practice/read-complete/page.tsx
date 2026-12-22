"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ReadCompleteRun } from "@/app/components/det/ReadCompleteRun";
import type { DetItem } from "@/lib/content/sample";
import * as remote from "@/lib/store/remote";
import { solvedPassages } from "@/lib/store/readingSolved";
import { Loading } from "../../ui/Loading";
import { usePracticeAccess } from "../access";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <ReadComplete />
    </Suspense>
  );
}

function ReadComplete() {
  const params = useSearchParams();
  const router = useRouter();
  const { access } = usePracticeAccess();
  const [items, setItems] = useState<DetItem[] | null>(null);
  const id = Number(params.get("id"));
  // A graded passage (by id) is open to everyone; the daily sets follow the Practice lock.
  const allowed = !!id || access === "open" || access === "developer";

  useEffect(() => {
    if (access === "locked" && !id) router.replace("/practice");
  }, [access, router, id]);

  useEffect(() => {
    if (!allowed) return;
    // A graded passage from the level list: that one, then the next four of its level.
    if (id) {
      Promise.all([remote.detLevelItems(), solvedPassages()])
        .then(([rows, solved]) => {
          const at = rows.findIndex((r) => r.id === id);
          if (at < 0) return setItems([]);
          // The passage they picked, then the next ones of its level they haven't finished yet.
          const level = rows.filter((r) => r.cefr === rows[at].cefr && r.id !== id);
          const after = level.filter((r) => r.id > id);
          const before = level.filter((r) => r.id < id);
          setItems([rows[at], ...[...after, ...before].filter((r) => !solved.has(r.id)).slice(0, 4)]);
        })
        .catch(() => setItems([]));
      return;
    }
    remote
      .detItems("read_complete")
      .then((rows) => {
        const latest = rows[0]?.setDate ?? null;
        setItems(params.get("set") === "today" ? rows.filter((r) => r.setDate === latest).slice(0, 4) : rows.slice(0, 10));
      })
      .catch(() => setItems([]));
  }, [params, allowed, id]);

  if (!allowed || !items) return <Loading />;
  return <ReadCompleteRun items={items} practice title={id ? `Reading · ${items[0]?.cefr ?? ""}` : undefined} />;
}
