"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { PackMeta } from "@/lib/content/types";
import { useLearner } from "@/lib/store/LearnerProvider";
import { decodePack, PackFileError } from "@/lib/store/packFile";
import * as remote from "@/lib/store/remote";
import { Icon } from "../ui/Icon";
import { Loading } from "../ui/Loading";

export default function PacksPage() {
  const { ready, packs, settings, addPack, updateSettings, user } = useLearner();
  const [catalog, setCatalog] = useState<PackMeta[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    remote.officialPacks().then(setCatalog).catch(() => setCatalog([]));
  }, []);

  if (!ready) return <Loading />;

  const mine = packs.filter((p) => p.kind === "user");
  const official = packs.filter((p) => p.kind === "official");
  const toAdd = (catalog ?? []).filter((c) => !packs.some((p) => p.id === c.id));

  async function addOfficial(meta: PackMeta) {
    setBusy(meta.id);
    setMsg(null);
    try {
      await addPack(await remote.downloadPack(meta), true);
      setMsg({ ok: true, text: `“${meta.name}” eklendi. Yeni kelimeler sırayla gelecek.` });
    } catch {
      setMsg({ ok: false, text: "Paket indirilemedi. Bağlantını kontrol et." });
    } finally {
      setBusy(null);
    }
  }

  async function importFile(file: File) {
    setMsg(null);
    try {
      const pack = decodePack(new Uint8Array(await file.arrayBuffer()));
      await addPack(pack, true);
      setMsg({ ok: true, text: `“${pack.name}” cihazına eklendi (${pack.senseIds.length} kelime).` });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof PackFileError ? e.message : "Dosya okunamadı." });
    }
  }

  function toggle(id: string) {
    const active = settings.activePackIds.includes(id);
    void updateSettings({ activePackIds: active ? settings.activePackIds.filter((x) => x !== id) : [...settings.activePackIds, id] });
  }

  const Row = ({ id, name, count, kind }: { id: string; name: string; count: number; kind: string }) => {
    const active = settings.activePackIds.includes(id);
    return (
      <li className="card flex items-center gap-3 px-4 py-3">
        <Link href={`/packs/${encodeURIComponent(id)}`} className="tap min-w-0 flex-1 py-1">
          <p className="truncate font-semibold">{name}</p>
          <p className="text-[14px] text-mute">
            {count} kelime · {kind}
          </p>
        </Link>
        <button
          type="button"
          role="switch"
          aria-checked={active}
          aria-label={`${name} çalışmaya dahil`}
          onClick={() => toggle(id)}
          className={`tap relative h-7 w-12 shrink-0 rounded-full transition-colors ${active ? "bg-co" : "bg-line"}`}
        >
          <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${active ? "left-6" : "left-1"}`} />
        </button>
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-8 pop">
      <div className="flex items-end justify-between gap-3">
        <h1 className="headword text-[34px]">Paketler</h1>
        {user ? (
          <Link href="/packs/new" className="btn btn-primary min-h-[44px] px-4 text-[15px]">
            <Icon name="plus" size={18} /> Yeni paket
          </Link>
        ) : null}
      </div>

      {msg && <p className={`rounded-xl px-4 py-3 ${msg.ok ? "bg-okbg text-ok" : "bg-badbg text-bad"}`} role="status">{msg.text}</p>}

      <section>
        <h2 className="label mb-2">Cihazındaki paketler</h2>
        {official.length + mine.length === 0 ? (
          <p className="text-mute">Henüz paket yok. Aşağıdan bir paket ekle ya da bir .mimo dosyası aç.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {official.map((p) => <Row key={p.id} id={p.id} name={p.name} count={p.senseIds.length} kind="resmi" />)}
            {mine.map((p) => <Row key={p.id} id={p.id} name={p.name} count={p.senseIds.length} kind={p.author ? `${p.author} paylaştı` : "kendi paketin"} />)}
          </ul>
        )}
        <p className="mt-2 text-[13px] text-mute">Anahtarı kapalı paketlerden yeni kelime gelmez; tekrarları devam eder.</p>
      </section>

      <section>
        <h2 className="label mb-2">Resmi paketler</h2>
        {catalog === null ? (
          <p className="text-mute">Yükleniyor…</p>
        ) : toAdd.length === 0 ? (
          <p className="text-mute">Tüm resmi paketler cihazında.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {toAdd.map((c) => (
              <li key={c.id} className="card flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-[14px] text-mute">{c.count} kelime{c.description ? ` · ${c.description}` : ""}</p>
                </div>
                <button type="button" className="btn btn-ghost min-h-[44px] px-4 text-[15px]" disabled={busy === c.id} onClick={() => addOfficial(c)}>
                  {busy === c.id ? "Ekleniyor" : "Ekle"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card p-5">
        <h2 className="font-semibold">Paket dosyası aç</h2>
        <p className="mt-1 text-[15px] text-mute">
          Bir arkadaşının gönderdiği .mimo dosyasını seç. Paket bu cihaza eklenir; hesap gerekmez, istediğin zaman silebilirsin.
        </p>
        <input
          ref={fileRef}
          type="file"
          accept=".mimo,application/zip"
          className="sr-only"
          id="pack-file"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void importFile(f);
            e.target.value = "";
          }}
        />
        <label htmlFor="pack-file" className="btn btn-ghost mt-4 cursor-pointer">
          <Icon name="upload" size={18} /> Dosya seç
        </label>
      </section>

      {!user && remote.hasBackend && (
        <section className="rounded-2xl bg-soft p-5">
          <h2 className="font-semibold">Kendi paketini oluştur</h2>
          <p className="mt-1 text-[15px] text-mute">Ders notlarındaki kelimelerle paket yapmak ve paylaşmak için giriş yap.</p>
          <Link href="/login?next=/packs/new" className="btn btn-primary mt-4">Giriş yap</Link>
        </section>
      )}
    </div>
  );
}
