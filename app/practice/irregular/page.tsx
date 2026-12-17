"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { IRREGULAR_VERBS } from "@/lib/content/irregularVerbs";
import { Icon } from "@/app/ui/Icon";

type Mode = "home" | "learn" | "quiz" | "list";
const DAILY_SIZE = 10;
const STORAGE_KEY = "mimo.irregular.mastered.v1";
const COMMON_FIRST = ["be", "have", "do", "go", "get", "make", "say", "see", "come", "take", "know", "think", "give", "find", "tell", "become", "show", "leave", "feel", "put", "bring", "begin", "keep", "hold", "write", "stand", "hear", "let", "mean", "set", "meet", "run", "pay", "sit", "speak", "lie", "lead", "read", "grow", "lose"];
const BY_BASE = new Map(IRREGULAR_VERBS.map((verb) => [verb.base, verb] as const));
const STUDY_VERBS = [
  ...COMMON_FIRST.flatMap((base) => { const verb = BY_BASE.get(base); return verb ? [verb] : []; }),
  ...IRREGULAR_VERBS.filter((verb) => !COMMON_FIRST.includes(verb.base)),
];
const clean = (s: string) => s.trim().toLowerCase().replace(/[^a-z]/g, "");
const accepted = (input: string, forms: string[]) => forms.some((form) => clean(input) === clean(form));

export default function IrregularVerbsPage() {
  const [mode, setMode] = useState<Mode>("home");
  const [batch, setBatch] = useState(0);
  const [index, setIndex] = useState(0);
  const [queue, setQueue] = useState<number[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [past, setPast] = useState("");
  const [participle, setParticiple] = useState("");
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState(0);
  const [search, setSearch] = useState("");
  const [remembered, setRemembered] = useState(0);
  const batchCount = Math.ceil(STUDY_VERBS.length / DAILY_SIZE);
  const verbs = STUDY_VERBS.slice(batch * DAILY_SIZE, (batch + 1) * DAILY_SIZE);
  const verb = verbs[mode === "learn" ? (queue[index] ?? 0) : index];
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return IRREGULAR_VERBS.filter((v) => !q || `${v.base} ${v.meaning}`.toLowerCase().includes(q));
  }, [search]);

  useEffect(() => {
    try { setRemembered((JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]") as string[]).length); } catch { /* Progress is optional. */ }
  }, []);

  function start(next: Exclude<Mode, "home" | "list">) {
    setIndex(0); setQueue(verbs.map((_, i) => i)); setScore(0); setRevealed(false); setPast(""); setParticiple(""); setChecked(false); setMode(next);
  }

  function leave() { setMode("home"); setIndex(0); setChecked(false); setRevealed(false); }

  function next() {
    const total = mode === "learn" ? queue.length : verbs.length;
    if (index + 1 >= total) { setMode("home"); setChecked(false); setRevealed(false); return; }
    setIndex((n) => n + 1); setPast(""); setParticiple(""); setChecked(false); setRevealed(false);
  }

  function repeatLater() {
    const expanded = [...queue, queue[index]];
    setQueue(expanded);
    setIndex((n) => n + 1);
    setRevealed(false);
  }

  function remember() {
    try {
      const old = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]") as string[];
      if (!old.includes(verb.base)) {
        const updated = [...old, verb.base];
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        setRemembered(updated.length);
      }
    } catch { /* Progress is optional; the lesson still works without storage. */ }
    next();
  }

  function check() {
    if (checked) { next(); return; }
    const correct = accepted(past, verb.past) && accepted(participle, verb.participle);
    if (correct) setScore((n) => n + 1);
    setChecked(true);
  }

  if (mode === "home") return (
    <div className="flex flex-col gap-5 pop">
      <Link href="/practice" className="tap inline-flex items-center gap-2 text-[14px] text-mute"><Icon name="back" size={18} /> Pratik</Link>
      <section className="rounded-3xl bg-co p-6 text-white dark:text-paper md:p-8">
        <span className="chip bg-white/15 text-white">{IRREGULAR_VERBS.length} fiil · V1, V2, V3</span>
        <h1 className="headword mt-4 text-[34px]">Irregular verbs</h1>
        <p className="mt-2 max-w-[520px] text-[15px] leading-relaxed opacity-90">Düzensiz fiilleri 10’arlı gruplarla öğren. Önce cevabı hatırla, sonra kontrol et; zorlandığın fiiller tur içinde tekrar karşına çıkar.</p>
        <label className="mt-4 block text-[13px] font-medium" htmlFor="verb-batch">Çalışma grubu</label>
        <select id="verb-batch" className="input mt-1 max-w-[260px] bg-paper text-ink" value={batch} onChange={(e) => setBatch(Number(e.target.value))}>
          {Array.from({ length: batchCount }, (_, i) => <option key={i} value={i}>{i * DAILY_SIZE + 1}–{Math.min((i + 1) * DAILY_SIZE, STUDY_VERBS.length)}. fiiller</option>)}
        </select>
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          <button className="btn btn-hl min-h-12" onClick={() => start("learn")}>10 fiil öğren</button>
          <button className="btn min-h-12 border border-white/30 bg-white/10 text-white hover:bg-white/20" onClick={() => start("quiz")}>Kendini dene</button>
        </div>
      </section>
      <section className="card p-5">
        <h2 className="font-semibold">Nasıl öğreneceksin?</h2>
        <ol className="mt-3 grid gap-3 text-[14px] text-mute sm:grid-cols-3">
          <li><b className="text-ink">1. Hatırla:</b> Cevaba bakmadan V2 ve V3’ü söyle.</li>
          <li><b className="text-ink">2. Kontrol et:</b> Formları ve Türkçe anlamı gör.</li>
          <li><b className="text-ink">3. Tekrar et:</b> “Tekrar” dediğin fiil turda yeniden gelir.</li>
        </ol>
        <p className="mt-3 text-[13px] text-mute">Benzer değişen fiilleri birlikte fark et: sing–sang–sung, ring–rang–rung. Aralıklı hatırlama, tekrar bakmaktan daha kalıcı öğrenmeye yardımcı olur.</p>
      </section>
      <button className="tap card flex min-h-[64px] items-center justify-between px-5 text-left hover:border-co" onClick={() => setMode("list")}>
        <span><b>Tüm fiiller</b><span className="ml-2 text-[14px] text-mute">{IRREGULAR_VERBS.length} kayıt · {remembered} öğrendim</span></span><Icon name="arrow" className="text-co" />
      </button>
    </div>
  );

  if (mode === "list") return (
    <div className="flex flex-col gap-4 pop">
      <button onClick={leave} className="tap inline-flex items-center gap-2 self-start text-[14px] text-mute"><Icon name="back" size={18} /> Irregular verbs</button>
      <h1 className="headword text-[32px]">Tüm fiiller</h1>
      <input className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Fiil veya anlam ara" aria-label="Fiil ara" />
      <div className="overflow-x-auto rounded-2xl border border-line">
        <div className="min-w-[520px]">
        <div className="grid grid-cols-[1fr_1fr_1fr] gap-2 bg-soft px-3 py-2 text-[12px] font-semibold text-mute"><span>V1 · anlam</span><span>V2</span><span>V3</span></div>
        {filtered.map((v) => <div key={v.base} className="grid grid-cols-[1fr_1fr_1fr] gap-2 border-t border-line px-3 py-3 text-[14px]"><span><b>{v.base}</b><span className="block text-[12px] text-mute">{v.meaning}</span></span><span>{v.past.join(" / ")}</span><span>{v.participle.join(" / ")}</span></div>)}
        </div>
      </div>
      {filtered.length === 0 && <p className="text-center text-mute">Eşleşme yok.</p>}
    </div>
  );

  if (!verb) return null;
  const pastOk = accepted(past, verb.past);
  const participleOk = accepted(participle, verb.participle);

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-6rem)] max-w-[600px] flex-col gap-5 pop">
      <button onClick={leave} className="tap inline-flex items-center gap-2 self-start text-[14px] text-mute"><Icon name="back" size={18} /> Vazgeç</button>
      <div className="flex items-center justify-between text-[14px] text-mute"><span>{mode === "learn" ? "Hatırla ve kontrol et" : "Kendini dene"}</span><span>{index + 1} / {mode === "learn" ? queue.length : verbs.length}</span></div>
      <div className="h-1.5 overflow-hidden rounded-full bg-soft"><div className="h-full rounded-full bg-co transition-all" style={{ width: `${((index + 1) / (mode === "learn" ? queue.length : verbs.length)) * 100}%` }} /></div>
      {mode === "learn" ? (
        <section className="card flex flex-1 flex-col items-center justify-center p-6 text-center" key={verb.base}>
          <p className="text-[14px] text-mute">Fiilin Türkçesi</p><h1 className="headword mt-1 text-[38px]">{verb.meaning}</h1>
          <p className="mt-5 text-[14px] text-mute">V1 (şimdi)</p><p className="font-serif text-[30px] font-bold">{verb.base}</p>
          {revealed ? <div className="mt-4 pop"><div className="grid grid-cols-2 gap-3"><div className="rounded-2xl bg-soft p-4"><p className="label">V2 · geçmiş</p><p className="mt-1 text-[22px] font-bold">{verb.past.join(" / ")}</p></div><div className="rounded-2xl bg-soft p-4"><p className="label">V3 · have / has</p><p className="mt-1 text-[22px] font-bold">{verb.participle.join(" / ")}</p></div></div><p className="mt-4 text-[14px] text-mute">I <b>{verb.past[0]}</b> yesterday. · I have <b>{verb.participle[0]}</b> before.</p></div> : <p className="mt-3 text-[14px] text-mute">V2 ve V3’ü sesli söyle veya aklından bul.</p>}
          <div className="mt-6 flex w-full flex-col gap-2 sm:flex-row">{revealed ? <><button className="btn btn-ghost flex-1" onClick={repeatLater}>Tekrar edeceğim</button><button className="btn btn-primary flex-1" onClick={remember}>Hatırladım</button></> : <button className="btn btn-primary w-full" onClick={() => setRevealed(true)}>Cevabı göster</button>}</div>
        </section>
      ) : (
        <form className="card flex flex-1 flex-col p-5" onSubmit={(e) => { e.preventDefault(); check(); }}>
          <p className="text-[14px] text-mute">V1 ve anlam: <b className="text-ink">{verb.base} · {verb.meaning}</b></p>
          <label className="label mt-7" htmlFor="past">V2 · Past Simple</label><input id="past" autoFocus className="input mt-2 text-[20px]" value={past} onChange={(e) => setPast(e.target.value)} disabled={checked} autoCapitalize="none" autoCorrect="off" />
          <label className="label mt-5" htmlFor="participle">V3 · Past Participle</label><input id="participle" className="input mt-2 text-[20px]" value={participle} onChange={(e) => setParticiple(e.target.value)} disabled={checked} autoCapitalize="none" autoCorrect="off" />
          {checked && <div className="mt-4 rounded-2xl bg-soft p-4 text-[15px] pop"><p className={pastOk ? "text-ok" : "text-bad"}>V2: {pastOk ? "Doğru" : verb.past.join(" / ")}</p><p className={participleOk ? "mt-1 text-ok" : "mt-1 text-bad"}>V3: {participleOk ? "Doğru" : verb.participle.join(" / ")}</p><p className="mt-2 text-mute">{verb.base} = {verb.meaning}</p></div>}
          <div className="mt-auto pt-6"><button className="btn btn-primary w-full" disabled={!checked && (!past.trim() || !participle.trim())}>{checked ? index + 1 === verbs.length ? `Bitir · ${score}/${verbs.length}` : "Sonraki fiil" : "Kontrol et"}</button></div>
        </form>
      )}
    </div>
  );
}
