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

function AddPack() {
  const id = useSearchParams().get("id") ?? "";
  const router = useRouter();
  const { ready, packs } = useLearner();
  const [pack, setPack] = useState<Pack | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [added, setAdded] = useState(false);
  const installed = packs.some((p) => p.id === id);

  useEffect(() => {
    if (!ready || installed || !id) return;
    let live = true;
    setErr(null);
    remote
      .officialPacks()
      .then((list) => {
        const meta = list.find((m) => m.id === id);
        if (!meta) throw new Error("Bu paket bulunamadı.");
        return remote.downloadPack(meta);
      })
      .then((p) => live && setPack(p))
      .catch((e) => live && setErr(e instanceof Error && e.message === "Bu paket bulunamadı." ? e.message : "Paket açılamadı. Bağlantını kontrol et."));
    return () => {
      live = false;
    };
  }, [ready, installed, id, retry]);

  if (!ready) return <Loading />;

  if (added && pack)
    return (
      <section className="pop mx-auto flex max-w-[560px] flex-col items-center pt-8 text-center">
        <span className="hop grid h-16 w-16 place-items-center rounded-full bg-okbg text-[30px] text-ok" aria-hidden="true">✓</span>
        <h1 className="headword mt-4 text-[30px]">{packTitle(pack)} eklendi</h1>
        <p className="mt-2 text-mute">Yeni kelimeleri bugünkü çalışmanda görmeye başlayacaksın.</p>
        <div className="mt-6 flex w-full flex-col gap-2">
          <Link href="/" className="btn btn-primary w-full">Çalışmaya başla</Link>
          <Link href="/packs" className="btn btn-ghost w-full">Paketlere dön</Link>
        </div>
      </section>
    );

  if (installed)
    return (
      <section className="pop flex flex-col gap-3">
        <p className="text-mute">Bu paket zaten eklenmiş.</p>
        <Link href={`/packs/${encodeURIComponent(id)}`} className="btn btn-primary self-start">Paketi aç</Link>
      </section>
    );

  return (
    <div className="mx-auto max-w-[560px]">
      <Link href="/packs" className="tap -ml-2 inline-flex min-h-[44px] items-center gap-1 px-2 text-[15px] text-mute hover:text-ink">
        <span aria-hidden="true">←</span> Paketler
      </Link>
      {err ? (
        <div className="card mt-4 p-5 text-center">
          <p className="text-bad">{err}</p>
          <button type="button" className="btn btn-ghost mt-3" onClick={() => setRetry((n) => n + 1)}>Yeniden dene</button>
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
