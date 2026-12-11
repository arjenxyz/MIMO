"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Pack } from "@/lib/content/types";
import { useLearner } from "@/lib/store/LearnerProvider";
import { encodePack, packFileName } from "@/lib/store/packFile";
import * as remote from "@/lib/store/remote";
import { Icon } from "../../ui/Icon";
import { Loading } from "../../ui/Loading";

export default function SharedPackPage({ params }: { params: { code: string } }) {
  const code = params.code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  const { ready, packs, addPack, settings, updateSettings } = useLearner();
  const [pack, setPack] = useState<Pack | null | undefined>(undefined);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    remote.sharedPack(code).then(setPack).catch(() => setPack(null));
  }, [code]);

  if (!ready || pack === undefined) return <Loading label="Paket açılıyor" />;
  if (!pack)
    return (
      <div className="flex flex-col gap-4">
        <h1 className="headword text-[30px]">Paket bulunamadı</h1>
        <p className="text-mute">Bağlantı yanlış olabilir ya da paketin sahibi paylaşımı kapatmış olabilir.</p>
        <Link href="/packs" className="btn btn-ghost self-start">Paketlere git</Link>
      </div>
    );

  const already = added || packs.some((p) => p.id === pack.id);
  const preview = pack.entries.slice(0, 6);
  const size = Math.max(1, Math.round(encodePack(pack).byteLength / 1024));

  async function add() {
    await addPack({ ...pack!, mine: false }, true);
    void remote.noteInstall(pack!.id);
    if (!settings.onboarded) await updateSettings({ onboarded: true, goal: "faculty" });
    setAdded(true);
  }

  function download() {
    const url = URL.createObjectURL(new Blob([encodePack(pack!) as unknown as BlobPart], { type: "application/zip" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = packFileName(pack!.name);
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  return (
    <div className="mx-auto flex max-w-[560px] flex-col gap-5 pop">
      <header className="rounded-2xl p-5 text-white" style={{ background: pack.color }}>
        <p className="text-[14px] opacity-90">Paylaşılan paket · {pack.author}</p>
        <h1 className="mt-1 font-serif text-[30px] font-bold leading-tight">{pack.name}</h1>
        <p className="mt-1 text-[15px] opacity-90">
          {pack.senseIds.length} kelime · {size} KB · sürüm {pack.version}
        </p>
        {pack.description && <p className="mt-2">{pack.description}</p>}
      </header>

      <ul className="card divide-y divide-line">
        {preview.map((e) => (
          <li key={e.id} className="px-4 py-2.5">
            <b>{e.lemma}</b> <span className="text-mute">· {e.senses[0]?.tr}</span>
          </li>
        ))}
        {pack.entries.length > preview.length && <li className="px-4 py-2.5 text-mute">ve {pack.entries.length - preview.length} kelime daha</li>}
      </ul>

      <p className="rounded-xl bg-soft px-4 py-3 text-[15px]">
        Giriş yapmadan ekleyebilirsin. Paket ve ilerlemen bu cihazda saklanır, istediğin zaman Paketler’den silebilirsin.
      </p>

      {already ? (
        <Link href="/" className="btn btn-primary w-full">
          <Icon name="check" size={18} /> Eklendi, çalışmaya başla
        </Link>
      ) : (
        <button type="button" className="btn btn-hl w-full text-[17px]" onClick={() => void add()}>
          Cihazıma ekle
        </button>
      )}
      <button type="button" className="tap text-center text-[15px] font-semibold text-co" onClick={download}>
        .mimo dosyası olarak indir
      </button>
    </div>
  );
}
