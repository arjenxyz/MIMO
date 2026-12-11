"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { Entry, Pack } from "@/lib/content/types";
import { useLearner } from "@/lib/store/LearnerProvider";
import * as remote from "@/lib/store/remote";
import { Icon } from "./Icon";

const COLORS = ["#2b44d6", "#178a4c", "#c8283a", "#8a4fd6", "#d97706", "#0f766e"];

function emptyPack(author?: string): Pack {
  return {
    id: crypto.randomUUID(),
    name: "",
    description: "",
    color: COLORS[0],
    kind: "user",
    mine: true,
    author,
    version: 1,
    count: 0,
    updatedAt: new Date().toISOString(),
    senseIds: [],
    entries: [],
  };
}

export function PackEditor({ initial }: { initial?: Pack }) {
  const router = useRouter();
  const { senses, addPack, user } = useLearner();
  const [pack, setPack] = useState<Pack>(() => initial ?? emptyPack(user?.user_metadata?.full_name));
  const [word, setWord] = useState("");
  const [found, setFound] = useState<Entry | null | undefined>(undefined);
  const [tr, setTr] = useState("");
  const [example, setExample] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const rows = useMemo(() => {
    const byId = new Map(pack.entries.flatMap((e) => e.senses.map((s) => [s.id, { e, s }] as const)));
    return pack.senseIds.map((id) => byId.get(id)).filter((x): x is { e: Entry; s: Entry["senses"][number] } => !!x);
  }, [pack]);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    const key = word.trim().toLowerCase();
    if (!/^[a-z][a-z' -]{0,40}$/.test(key)) {
      setNote("Sadece İngilizce harflerle bir kelime yaz.");
      return;
    }
    setNote(null);
    setBusy(true);
    const local = [...senses.values()].find((x) => x.entry.lemma === key)?.entry;
    const hit = local ?? (await remote.lookupWord(key).catch(() => null));
    setFound(hit ?? null);
    setBusy(false);
  }

  function addEntry(entry: Entry, senseIds: string[]) {
    setPack((p) => ({
      ...p,
      entries: [...p.entries.filter((x) => x.id !== entry.id), entry],
      senseIds: [...p.senseIds, ...senseIds.filter((id) => !p.senseIds.includes(id))],
    }));
    setWord("");
    setFound(undefined);
    setTr("");
    setExample("");
  }

  async function addCustom() {
    const lemma = word.trim().toLowerCase();
    if (!tr.trim()) return;
    const id = `u:${crypto.randomUUID()}`;
    const ex = example.trim();
    const entry: Entry = {
      id,
      lemma,
      pos: "",
      family: [],
      confusables: [],
      quality: "user",
      senses: [
        {
          id: `${id}#1`,
          position: 1,
          tr: tr.trim(),
          en: "",
          collocations: [],
          synonyms: [],
          accepted: [],
          forms: [lemma],
          hasRecall: true,
          examples: ex && new RegExp(`\\b${lemma}`, "i").test(ex) ? [{ en: ex, form: (ex.match(new RegExp(`\\b${lemma}\\w*`, "i")) ?? [lemma])[0] }] : [],
        },
      ],
    };
    addEntry(entry, [entry.senses[0].id]);
    const res = await remote.requestWord(lemma).catch(() => "offline" as const);
    setNote(
      res === "queued"
        ? `“${lemma}” sözlüğe eklenmek üzere sıraya alındı. Hazır olunca örnekler ve kalıplar da gelecek.`
        : `“${lemma}” senin yazdığın anlamla eklendi.`
    );
  }

  function remove(senseId: string) {
    setPack((p) => {
      const senseIds = p.senseIds.filter((x) => x !== senseId);
      const keep = new Set(senseIds);
      return { ...p, senseIds, entries: p.entries.filter((e) => e.senses.some((s) => keep.has(s.id))) };
    });
  }

  async function save() {
    if (!pack.name.trim() || !pack.senseIds.length) return;
    setBusy(true);
    const next: Pack = { ...pack, name: pack.name.trim(), version: (initial?.version ?? 0) + 1, count: pack.senseIds.length, updatedAt: new Date().toISOString() };
    let saved = next;
    if (user) {
      try {
        saved = await remote.publishPack(next, next.visibility ?? (next.shareCode ? "link" : "private"));
      } catch {
        setNote("Hesabına kaydedilemedi; paket bu cihazda saklandı. Bağlantı gelince tekrar kaydet.");
      }
    }
    await addPack(saved, !initial);
    setBusy(false);
    router.push(`/packs/${encodeURIComponent(saved.id)}`);
  }

  return (
    <div className="flex flex-col gap-6 pop">
      <h1 className="headword text-[32px]">{initial ? "Paketi düzenle" : "Yeni paket"}</h1>

      <div className="flex flex-col gap-2">
        <label className="label" htmlFor="pack-name">Paket adı</label>
        <input id="pack-name" className="input" maxLength={80} placeholder="Örneğin: Biyokimya 2. vize" value={pack.name} onChange={(e) => setPack({ ...pack, name: e.target.value })} />
        <label className="label mt-2" htmlFor="pack-desc">Açıklama (isteğe bağlı)</label>
        <input id="pack-desc" className="input" maxLength={400} value={pack.description} onChange={(e) => setPack({ ...pack, description: e.target.value })} />
        <span className="label mt-2">Renk</span>
        <div className="flex gap-2" role="radiogroup" aria-label="Paket rengi">
          {COLORS.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={pack.color === c} aria-label={c} onClick={() => setPack({ ...pack, color: c })}
              className={`tap h-10 w-10 rounded-full ${pack.color === c ? "ring-2 ring-ink ring-offset-2 ring-offset-paper" : ""}`} style={{ background: c }} />
          ))}
        </div>
      </div>

      <section className="card p-4">
        <form onSubmit={search} className="flex gap-2">
          <label htmlFor="add-word" className="sr-only">Kelime ekle</label>
          <input id="add-word" className="input" placeholder="İngilizce kelime yaz" value={word} autoCapitalize="off" autoCorrect="off" spellCheck={false}
            onChange={(e) => { setWord(e.target.value); setFound(undefined); }} />
          <button type="submit" className="btn btn-primary shrink-0 px-4" disabled={busy || !word.trim()}>Bul</button>
        </form>

        {found && (
          <div className="mt-4">
            <p className="text-[15px]">Sözlükte var:</p>
            <ul className="mt-2 flex flex-col gap-2">
              {found.senses.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 rounded-xl bg-soft px-4 py-3">
                  <span><b>{found.lemma}</b>: {s.tr}</span>
                  <button type="button" className="btn btn-ghost min-h-[40px] px-3 text-[14px]" disabled={pack.senseIds.includes(s.id)} onClick={() => addEntry(found, [s.id])}>
                    {pack.senseIds.includes(s.id) ? "Eklendi" : "Ekle"}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {found === null && (
          <div className="mt-4 flex flex-col gap-2">
            <p className="text-[15px]">
              <b>{word.trim()}</b> henüz sözlükte yok. Anlamını sen yaz; kelime hemen çalışılabilir olur.
            </p>
            <label className="label" htmlFor="custom-tr">Türkçe anlamı</label>
            <input id="custom-tr" className="input" maxLength={120} value={tr} onChange={(e) => setTr(e.target.value)} />
            <label className="label" htmlFor="custom-ex">Örnek cümle (isteğe bağlı, kelimeyi içermeli)</label>
            <input id="custom-ex" className="input" maxLength={300} value={example} onChange={(e) => setExample(e.target.value)} />
            <button type="button" className="btn btn-primary mt-2" disabled={!tr.trim()} onClick={() => void addCustom()}>Pakete ekle</button>
          </div>
        )}
        {note && <p className="mt-3 text-[14px] text-mute">{note}</p>}
      </section>

      <section>
        <h2 className="label mb-2">{rows.length} kelime</h2>
        {rows.length === 0 ? (
          <p className="text-mute">Yukarıdan kelime ekle.</p>
        ) : (
          <ul className="divide-y divide-line rounded-2xl border border-line">
            {rows.map(({ e, s }) => (
              <li key={s.id} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <span className="font-semibold">{e.lemma}</span> <span className="text-mute">· {s.tr}</span>
                </div>
                <button type="button" aria-label={`${e.lemma} kaldır`} className="tap grid h-10 w-10 place-items-center rounded-full text-mute hover:bg-soft" onClick={() => remove(s.id)}>
                  <Icon name="close" size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <button type="button" className="btn btn-primary w-full" disabled={busy || !pack.name.trim() || !pack.senseIds.length} onClick={() => void save()}>
        Kaydet
      </button>
    </div>
  );
}
