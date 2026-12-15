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

  useEffect(() => {
    if (!allowed) return;
    remote
      .detItems("read_complete")
      .then((rows) => {
        const latest = rows[0]?.setDate ?? null;
        setItems(params.get("set") === "today" ? rows.filter((r) => r.setDate === latest).slice(0, 4) : rows.slice(0, 10));
      })
      .catch(() => setItems([]));
  }, [params, allowed]);

  if (!allowed || !items) return <Loading />;
  return <ReadCompleteRun items={items} practice />;
}
