"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import type { Pack } from "@/lib/content/types";
import { useLearner } from "@/lib/store/LearnerProvider";
import * as remote from "@/lib/store/remote";
import { packTitle } from "../../drill/source";
import { Loading } from "../../ui/Loading";
import { PackAdd } from "../../ui/scan/PackAdd";
import { LOCK_LABEL, LOCK_TEXT, lockReason } from "@/lib/locks";
import { PondPage } from "@/app/ui/pond/PondPage";
import { CHEST_SPOT } from "@/lib/pondSpots";

const MISSING = "This pack wasn’t found.";

function AddPack() {
  const id = useSearchParams().get("id") ?? "";
  const router = useRouter();
  const { ready, packs } = useLearner();
  const [pack, setPack] = useState<Pack | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [added, setAdded] = useState(false);
  const [lock, setLock] = useState<{ reason: string | null; note: string | null } | null>(null);
  const installed = packs.some((p) => p.id === id);

  // No pack in the address: there is nothing to show here.
  useEffect(() => {
    if (!id) router.replace("/packs");
  }, [id, router]);

  useEffect(() => {
    if (!ready || installed || !id) return;
    let live = true;
    setErr(null);
    remote
      .officialPacks()
      .then((list) => {
        const meta = list.find((m) => m.id === id);
        if (!meta) throw new Error(MISSING);
        if (meta.locked) {
          if (live) setLock({ reason: meta.lockReason ?? null, note: meta.lockNote ?? null });
          return null;
        }
        return remote.downloadPack(meta);
      })
      .then((p) => live && p && setPack(p))
      .catch((e) => live && setErr(e instanceof Error && e.message === MISSING ? e.message : "The pack didn’t open. Check your connection."));
    return () => {
      live = false;
    };
  }, [ready, installed, id, retry]);

  if (!ready) return <Loading />;

  if (added && pack)
    return (
      <PondPage title="Pack added" note={`${packTitle(pack)} is yours now.`} spot={CHEST_SPOT} max={560}>
        <p className="text-[17px] text-mute">You’ll start seeing its new words in today’s session.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/" className="btn btn-primary press min-h-[54px] px-7">Start studying</Link>
          <Link href="/packs" className="btn btn-ghost press min-h-[54px]">Back to packs</Link>
        </div>
      </PondPage>
    );

  if (installed)
    return (
      <PondPage title="It’s yours" note="You’ve already added this pack." back={{ href: "/packs", label: "Packs" }} spot={CHEST_SPOT} max={560}>
        <Link href={`/packs/${encodeURIComponent(id)}`} className="btn btn-primary press min-h-[54px] px-7">Open the pack</Link>
      </PondPage>
    );

  if (lock)
    return (
      <PondPage title={LOCK_LABEL[lockReason(lock.reason)]} note={lock.note ?? LOCK_TEXT[lockReason(lock.reason)]} back={{ href: "/packs", label: "Packs" }} spot={CHEST_SPOT} max={560}>
        <p className="text-[17px] text-mute">You can add this pack when it opens again. Other packs are open.</p>
        <Link href="/packs" className="btn btn-primary press mt-6 min-h-[54px] px-7">See other packs</Link>
      </PondPage>
    );

  return (
    <PondPage title="Add a pack" note="Look at the words, then say which ones you know." back={{ href: "/packs", label: "Packs" }} spot={CHEST_SPOT} max={640}>
      {err ? (
        <div className="rounded-2xl bg-badbg p-5">
          <p className="text-bad">{err}</p>
          <button type="button" className="btn btn-ghost mt-3" onClick={() => setRetry((n) => n + 1)}>Try again</button>
        </div>
      ) : !pack ? (
        <Loading />
      ) : (
        <PackAdd pack={pack} onAdded={() => { setAdded(true); router.prefetch("/"); }} />
      )}
    </PondPage>
  );
}

export default function AddPackPage() {
  return (
    <Suspense fallback={<Loading />}>
      <AddPack />
    </Suspense>
  );
}
