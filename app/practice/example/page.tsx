"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useMemo } from "react";
import { ReadCompleteRun } from "@/app/components/det/ReadCompleteRun";
import { EXAMPLE_PASSAGES } from "@/lib/content/examples";
import { Loading } from "../../ui/Loading";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Example />
    </Suspense>
  );
}

/** Sample passages anyone can try, starting from the one they tapped. */
function Example() {
  const params = useSearchParams();
  const items = useMemo(() => {
    const start = Math.max(0, EXAMPLE_PASSAGES.findIndex((p) => String(p.id) === params.get("id")));
    return [...EXAMPLE_PASSAGES.slice(start), ...EXAMPLE_PASSAGES.slice(0, start)];
  }, [params]);
  return <ReadCompleteRun items={items} practice={false} title="Example · Read and Complete" />;
}
