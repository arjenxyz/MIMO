"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { Loading } from "../ui/Loading";
import { quickReviewHref } from "./source";

/** Old links to /drill start a round straight away; the pack choice is on the round's end screen. */
export default function DrillPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Go />
    </Suspense>
  );
}

function Go() {
  const params = useSearchParams();
  const router = useRouter();
  const pack = params.get("pack") ?? undefined;
  useEffect(() => {
    router.replace(quickReviewHref(pack));
  }, [router, pack]);
  return <Loading />;
}
