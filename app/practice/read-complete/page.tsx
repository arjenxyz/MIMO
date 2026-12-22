"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ReadCompleteRun } from "@/app/components/det/ReadCompleteRun";
import type { DetItem } from "@/lib/content/sample";
import * as remote from "@/lib/store/remote";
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
  const allowed = access === "open" || access === "developer";

  useEffect(() => {
    if (access === "locked") router.replace("/practice");
  }, [access, router]);

  const id = Number(params.get("id"));
  useEffect(() => {
    if (!allowed) return;
    // A graded passage from the level list: that one, then the next four of its level.
    if (id) {
      remote
        .detLevelItems()
        .then((rows) => {
          const at = rows.findIndex((r) => r.id === id);
          if (at < 0) return setItems([]);
          setItems(rows.filter((r, i) => i >= at && r.cefr === rows[at].cefr).slice(0, 5));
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
