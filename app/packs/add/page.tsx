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
import { Marker } from "../../ui/Scribble";
import { PackLockArt } from "../../ui/art/Art";
import { LOCK_LABEL, LOCK_TEXT, lockReason } from "@/lib/locks";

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
      <section className="pop mx-auto flex max-w-[560px] flex-col items-center pt-8 text-center">
        <span className="hop grid h-16 w-16 place-items-center rounded-full bg-okbg text-[30px] text-ok" aria-hidden="true">✓</span>
        <h1 className="headword mt-4 text-[30px]">{packTitle(pack)} added</h1>
        <p className="mt-2 text-mute">You’ll start seeing its new words in today’s session.</p>
        <div className="mt-6 flex w-full flex-col gap-2">
          <Link href="/" className="btn btn-primary w-full">Start studying</Link>
          <Link href="/packs" className="btn btn-ghost w-full">Back to packs</Link>
        </div>
      </section>
    );

  if (installed)
    return (
      <section className="pop flex flex-col gap-3">
        <p className="text-mute">You’ve already added this pack.</p>
        <Link href={`/packs/${encodeURIComponent(id)}`} className="btn btn-primary self-start">Open the pack</Link>
      </section>
    );

  return (
    <div className="mx-auto max-w-[560px]">
      <Link href="/packs" className="tap -ml-2 inline-flex min-h-[44px] items-center gap-1 px-2 text-[15px] text-mute hover:text-ink">
        <span aria-hidden="true">←</span> Packs
      </Link>
      {lock ? (
        <div className="mt-2 flex flex-col items-center text-center">
          <PackLockArt className="rise w-full max-w-[280px]" />
          <p className="rise label mt-1" style={{ animationDelay: "60ms" }}>This pack</p>
          <h1 className="rise headword mt-1 text-[30px] leading-tight" style={{ animationDelay: "120ms" }}>
            <Marker delay={500}>{LOCK_LABEL[lockReason(lock.reason)]}</Marker>
          </h1>
          <p className="rise mt-3 max-w-[360px] text-[16px] leading-relaxed text-mute" style={{ animationDelay: "200ms" }}>{lock.note ?? LOCK_TEXT[lockReason(lock.reason)]}</p>
          <p className="rise mt-2 max-w-[360px] text-[15px] text-mute" style={{ animationDelay: "260ms" }}>You can add it when it opens again. Other packs are open.</p>
          <Link href="/packs" className="rise btn btn-primary mt-6 w-full max-w-[360px]" style={{ animationDelay: "320ms" }}>See other packs</Link>
        </div>
      ) : err ? (
        <div className="card mt-4 p-5 text-center">
          <p className="text-bad">{err}</p>
          <button type="button" className="btn btn-ghost mt-3" onClick={() => setRetry((n) => n + 1)}>Try again</button>
        </div>
      ) : !pack ? (
        <Loading />
      ) : (
        <div className="mt-2">
          <PackAdd pack={pack} onAdded={() => { setAdded(true); router.prefetch("/"); }} />
        </div>
      )}
    </div>
  );
}

export default function AddPackPage() {
  return (
    <Suspense fallback={<Loading />}>
      <AddPack />
    </Suspense>
  );
}
