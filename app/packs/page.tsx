"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { PackMeta } from "@/lib/content/types";
import { useLearner } from "@/lib/store/LearnerProvider";
import { decodePack, PackFileError } from "@/lib/store/packFile";
import * as remote from "@/lib/store/remote";
import { Icon } from "../ui/Icon";
import { Loading } from "../ui/Loading";

type Tab = "official" | "library" | "file";
const TABS: { id: Tab; label: string }[] = [
  { id: "official", label: "Resmi" },
  { id: "library", label: "Kullanıcılar" },
  { id: "file", label: "Kod / dosya" },
];

function LibraryText({ c }: { c: PackMeta }) {
  return (
    <>
      <p className="truncate font-semibold">{c.name}</p>
      <p className="truncate text-[14px] text-mute">
        {c.author} · {c.count} kelime{c.installs ? ` · ${c.installs} kişi ekledi` : ""}
      </p>
    </>
  );
}

export default function PacksPage() {
  const { ready, packs, settings, addPack, updateSettings, user } = useLearner();
  const [catalog, setCatalog] = useState<PackMeta[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<Tab>("official");
  const [query, setQuery] = useState("");
  const [library, setLibrary] = useState<PackMeta[] | null>(null);
  const [more, setMore] = useState(false);
  const [code, setCode] = useState("");
  const router = useRouter();

  useEffect(() => {
    remote.officialPacks().then(setCatalog).catch(() => setCatalog([]));
  }, []);

  useEffect(() => {
    if (tab !== "library" || !remote.hasBackend) return;
    let live = true;
    setLibrary(null);
    const t = setTimeout(() => {
      remote
        .libraryPacks(query)
        .then((rows) => {
          if (!live) return;
          setLibrary(rows);
          setMore(rows.length === 30);
        })
        .catch(() => live && setLibrary([]));
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [tab, query]);

  if (!ready) return <Loading />;

  const mine = packs.filter((p) => p.kind === "user");
  const official = packs.filter((p) => p.kind === "official");
  const toAdd = (catalog ?? []).filter((c) => !packs.some((p) => p.id === c.id));

  async function addRemote(meta: PackMeta) {
    setBusy(meta.id);
    setMsg(null);
    try {
      const pack = await remote.downloadPack(meta);
      await addPack({ ...pack, mine: false }, true);
      void remote.noteInstall(meta.id);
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

  async function loadMore() {
    const rows = await remote.libraryPacks(query, library?.length ?? 0).catch(() => []);
    setLibrary((l) => [...(l ?? []), ...rows]);
    setMore(rows.length === 30);
  }

  function openCode() {
    const m = code.trim().match(/(?:\/p\/)?([A-Za-z0-9]{4,8})\/?$/);
    if (!m) {
      setMsg({ ok: false, text: "Kod 5 karakterden oluşur, örneğin K7M2Q. Bağlantının tamamını da yapıştırabilirsin." });
      return;
    }
    router.push(`/p/${m[1].toUpperCase()}`);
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
          <p className="text-mute">Henüz paket yok. Aşağıdan resmi bir liste, başka bir kullanıcının paketi ya da bir .mimo dosyası ekleyebilirsin.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {official.map((p) => <Row key={p.id} id={p.id} name={p.name} count={p.senseIds.length} kind="resmi" />)}
            {mine.map((p) => <Row key={p.id} id={p.id} name={p.name} count={p.senseIds.length} kind={p.author ? `${p.author} paylaştı` : "kendi paketin"} />)}
          </ul>
        )}
        <p className="mt-2 text-[13px] text-mute">Anahtarı kapalı paketlerden yeni kelime gelmez; tekrarları devam eder.</p>
      </section>

      <section>
        <h2 className="label mb-2">Paket ekle</h2>
        <div role="tablist" aria-label="Paket kaynağı" className="mb-3 grid grid-cols-3 rounded-xl bg-soft p-1 text-[15px]">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`tap min-h-[40px] rounded-lg px-2 font-medium transition-colors ${tab === t.id ? "bg-paper text-ink shadow-sm" : "text-mute hover:text-ink"}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "official" &&
          (catalog === null ? (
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
                  <button type="button" className="btn btn-ghost min-h-[44px] px-4 text-[15px]" disabled={busy === c.id} onClick={() => addRemote(c)}>
                    {busy === c.id ? "Ekleniyor" : "Ekle"}
                  </button>
                </li>
              ))}
            </ul>
          ))}

        {tab === "library" &&
          (!remote.hasBackend ? (
            <p className="text-mute">Kullanıcıların paylaştığı paketler sunucu bağlantısı kurulunca burada listelenecek.</p>
          ) : (
            <div className="flex flex-col gap-3">
              <input
                type="search"
                className="input"
                placeholder="Paket ara: biyoloji, YDS, hukuk…"
                aria-label="Paket ara"
                value={query}
                maxLength={60}
                onChange={(e) => setQuery(e.target.value)}
              />
              {library === null ? (
                <p className="text-mute">Yükleniyor…</p>
              ) : library.length === 0 ? (
                <p className="text-mute">{query ? "Bu aramayla eşleşen paket yok." : "Henüz herkese açık paket yok. İlk paketi sen paylaşabilirsin."}</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {library.map((c) => {
                    const have = packs.some((p) => p.id === c.id);
                    return (
                      <li key={c.id} className="card flex items-center gap-3 px-4 py-3">
                        <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: c.color }} aria-hidden />
                        {c.shareCode ? (
                          <Link href={`/p/${c.shareCode}`} className="tap min-w-0 flex-1 py-1">
                            <LibraryText c={c} />
                          </Link>
                        ) : (
                          <div className="min-w-0 flex-1 py-1">
                            <LibraryText c={c} />
                          </div>
                        )}
                        {have ? (
                          <span className="shrink-0 px-2 text-[15px] text-mute">Cihazında</span>
                        ) : (
                          <button type="button" className="btn btn-ghost min-h-[44px] shrink-0 px-4 text-[15px]" disabled={busy === c.id} onClick={() => addRemote(c)}>
                            {busy === c.id ? "Ekleniyor" : "Ekle"}
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              {more && (
                <button type="button" className="btn btn-ghost self-center" onClick={() => void loadMore()}>
                  Daha fazla göster
                </button>
              )}
            </div>
          ))}

        {tab === "file" && (
          <div className="flex flex-col gap-4">
            <form
              className="card p-5"
              onSubmit={(e) => {
                e.preventDefault();
                openCode();
              }}
            >
              <label htmlFor="pack-code" className="font-semibold">Kod ya da bağlantı</label>
              <p className="mt-1 text-[15px] text-mute">Arkadaşının paylaştığı 5 karakterlik kodu ya da bağlantıyı yapıştır.</p>
              <div className="mt-3 flex gap-2">
                <input
                  id="pack-code"
                  className="input min-w-0 flex-1"
                  placeholder="Örn. K7M2Q"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
                <button type="submit" className="btn btn-primary shrink-0" disabled={!code.trim()}>Aç</button>
              </div>
            </form>

            <div className="card p-5">
              <h3 className="font-semibold">Paket dosyası</h3>
              <p className="mt-1 text-[15px] text-mute">.mimo dosyasını seç. İnternet gerekmez.</p>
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
            </div>
          </div>
        )}

        <p className="mt-3 text-[13px] text-mute">
          Eklediğin paketler bu tarayıcının deposuna kaydedilir. Hesap gerekmez, internet olmadan da çalışır; istediğin zaman silebilirsin.
        </p>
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
