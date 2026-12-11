"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { PackVisibility } from "@/lib/content/types";
import { senseLevel } from "@/lib/engine/facets";
import { useLearner } from "@/lib/store/LearnerProvider";
import { encodePack, packFileName } from "@/lib/store/packFile";
import * as remote from "@/lib/store/remote";
import { Icon } from "../../ui/Icon";
import { Loading } from "../../ui/Loading";
import { PackEditor } from "../../ui/PackEditor";

const SHARE_OPTIONS: { value: PackVisibility; label: string; hint: string }[] = [
  { value: "private", label: "Sadece ben", hint: "Paket hesabında ve bu cihazda durur." },
  { value: "link", label: "Bağlantısı olanlar", hint: "Bağlantıyı ya da kodu gönderdiğin kişiler ekleyebilir." },
  { value: "public", label: "Herkes", hint: "Paket kütüphanesinde listelenir; isteyen kendi cihazına ekler." },
];

const LEVEL = {
  new: { label: "yeni", cls: "bg-line" },
  learning: { label: "öğreniliyor", cls: "bg-co/50" },
  mastered: { label: "kalıcı", cls: "bg-co" },
} as const;

export default function PackPage({ params }: { params: { id: string } }) {
  const id = decodeURIComponent(params.id);
  const router = useRouter();
  const { ready, packs, cards, user, addPack, removePack } = useLearner();
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [shareMsg, setShareMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [sharing, setSharing] = useState(false);
  const pack = packs.find((p) => p.id === id);

  const rows = useMemo(() => {
    if (!pack) return [];
    const byId = new Map(pack.entries.flatMap((e) => e.senses.map((s) => [s.id, { e, s }] as const)));
    return pack.senseIds.map((sid) => byId.get(sid)).filter(Boolean) as { e: (typeof pack.entries)[number]; s: (typeof pack.entries)[number]["senses"][number] }[];
  }, [pack]);

  if (!ready) return <Loading />;
  if (!pack)
    return (
      <div className="flex flex-col gap-4">
        <p className="text-mute">Bu paket cihazında yok.</p>
        <Link href="/packs" className="btn btn-ghost self-start">Paketlere dön</Link>
      </div>
    );
  if (editing) return <PackEditor initial={pack} />;

  const counts = { new: 0, learning: 0, mastered: 0 };
  for (const r of rows) counts[senseLevel(cards, r.s.id, r.s.hasRecall)]++;

  function download() {
    const bytes = encodePack(pack!);
    const url = URL.createObjectURL(new Blob([bytes as unknown as BlobPart], { type: "application/zip" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = packFileName(pack!.name);
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  const visibility: PackVisibility = pack.visibility ?? (pack.shareCode ? "link" : "private");
  const link = pack.shareCode ? `${typeof window === "undefined" ? "" : window.location.origin}/p/${pack.shareCode}` : null;

  async function setVisibility(v: PackVisibility) {
    if (v === visibility || sharing) return;
    setShareMsg(null);
    setSharing(true);
    try {
      const saved = await remote.publishPack(pack!, v);
      await addPack(saved, false);
      if (v !== "private") {
        await navigator.clipboard?.writeText(`${window.location.origin}/p/${saved.shareCode}`).catch(() => undefined);
        setShareMsg({ ok: true, text: v === "public" ? "Paket kütüphanede listelendi. Bağlantısı da kopyalandı." : "Bağlantı kopyalandı." });
      } else {
        setShareMsg({ ok: true, text: "Paylaşım kapatıldı. Daha önce ekleyenlerin cihazında paket durmaya devam eder." });
      }
    } catch (e) {
      setShareMsg({ ok: false, text: e instanceof Error ? e.message : "Kaydedilemedi." });
    } finally {
      setSharing(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 pop">
      <Link href="/packs" className="tap inline-flex items-center gap-1 self-start text-[15px] text-mute hover:text-ink">
        <Icon name="back" size={18} /> Paketler
      </Link>

      <header className="rounded-2xl p-5 text-white" style={{ background: pack.color }}>
        <p className="text-[14px] opacity-90">{pack.kind === "official" ? "Resmi paket" : pack.mine ? "Senin paketin" : `${pack.author ?? "Bir kullanıcı"} paylaştı`}</p>
        <h1 className="mt-1 font-serif text-[32px] font-bold leading-tight">{pack.name}</h1>
        {pack.description && <p className="mt-1 opacity-90">{pack.description}</p>}
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          {(Object.keys(counts) as (keyof typeof counts)[]).map((k) => (
            <div key={k} className="rounded-xl bg-white/15 py-2">
              <p className="font-serif text-[24px] font-bold">{counts[k]}</p>
              <p className="text-[13px]">{LEVEL[k].label}</p>
            </div>
          ))}
        </div>
      </header>

      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-ghost" onClick={download}>
          <Icon name="download" size={18} /> .mimo dosyası indir
        </button>
        {pack.mine && (
          <button type="button" className="btn btn-ghost" onClick={() => setEditing(true)}>
            Düzenle
          </button>
        )}
      </div>
      {pack.mine && user && (
        <section className="card p-5">
          <h2 className="font-semibold">Kimler görebilir</h2>
          <div role="radiogroup" aria-label="Paylaşım" className="mt-3 flex flex-col gap-2">
            {SHARE_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={visibility === o.value}
                disabled={sharing}
                onClick={() => void setVisibility(o.value)}
                className={`tap flex items-start gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                  visibility === o.value ? "border-co bg-co/5" : "border-line hover:bg-soft"
                }`}
              >
                <span className={`mt-1 grid h-4 w-4 shrink-0 place-items-center rounded-full border-2 ${visibility === o.value ? "border-co" : "border-line"}`}>
                  {visibility === o.value && <span className="h-2 w-2 rounded-full bg-co" />}
                </span>
                <span>
                  <span className="block font-medium">{o.label}</span>
                  <span className="block text-[14px] text-mute">{o.hint}</span>
                </span>
              </button>
            ))}
          </div>
          {link && visibility !== "private" && (
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-soft px-3 py-2">
              <span className="min-w-0 flex-1 truncate text-[15px]">{link}</span>
              <button type="button" className="tap shrink-0 text-[15px] font-medium text-co" onClick={() => void navigator.clipboard?.writeText(link)}>
                Kopyala
              </button>
            </div>
          )}
          {shareMsg && (
            <p className={`mt-3 text-[15px] ${shareMsg.ok ? "text-ok" : "text-bad"}`} role="status">{shareMsg.text}</p>
          )}
        </section>
      )}

      <section>
        <h2 className="label mb-2">{rows.length} kelime</h2>
        <ul className="divide-y divide-line rounded-2xl border border-line">
          {rows.map(({ e, s }) => {
            const lv = senseLevel(cards, s.id, s.hasRecall);
            return (
              <li key={s.id}>
                <Link href={`/w/${encodeURIComponent(e.lemma)}`} className="tap flex items-center gap-3 px-4 py-3 hover:bg-soft">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${LEVEL[lv].cls}`} aria-label={LEVEL[lv].label} />
                  <span className="min-w-0 flex-1 truncate">
                    <b>{e.lemma}</b> <span className="text-mute">· {s.tr}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="border-t border-line pt-5">
        {confirm ? (
          <div className="flex flex-col gap-3 rounded-2xl bg-badbg p-4 text-bad">
            <p>Paket bu cihazdan silinsin mi? Kelimelerdeki ilerlemen kaybolmaz; paketi tekrar eklersen kaldığın yerden devam edersin.</p>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn bg-bad text-white"
                onClick={async () => {
                  if (pack.mine && user) await remote.deleteRemotePack(pack.id).catch(() => undefined);
                  await removePack(pack.id);
                  router.push("/packs");
                }}
              >
                Sil
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setConfirm(false)}>Vazgeç</button>
            </div>
          </div>
        ) : (
          <button type="button" className="tap inline-flex min-h-[44px] items-center gap-2 text-bad" onClick={() => setConfirm(true)}>
            <Icon name="trash" size={18} /> Paketi sil
          </button>
        )}
      </section>
    </div>
  );
}
