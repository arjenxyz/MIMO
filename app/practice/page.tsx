"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { DetItem } from "@/lib/content/sample";
import { useLearner } from "@/lib/store/LearnerProvider";
import { detAnswers, type DetAnswer } from "@/lib/store/local";
import * as remote from "@/lib/store/remote";
import { EXAMPLE_PASSAGES } from "@/lib/content/examples";
import { Icon } from "../ui/Icon";
import { Loading } from "../ui/Loading";
import { usePracticeAccess } from "./access";

function fmtDate(d: string | null) {
  if (!d) return "Hazır set";
  return new Date(`${d}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
}

export default function PracticePage() {
  const { access, progress, loaded } = usePracticeAccess();
  if (!loaded && access === "checking") return <Loading />;
  if (access === "open" || access === "developer") return <PracticeHome closed={!progress?.open} />;
  return <PracticeLocked progress={progress} />;
}

/** Counts up from 0 to n once, so the numbers feel alive. */
function useCountUp(n: number) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!n) return setV(0);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return setV(n);
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 1100);
      setV(Math.round(n * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [n]);
  return v;
}

function PracticeLocked({ progress }: { progress: remote.PracticeProgress | null }) {
  const passages = useCountUp(progress?.passages ?? 0);
  const sentences = useCountUp(progress?.sentences ?? 0);
  return (
    <div className="flex flex-col gap-6">
      <section className="rise relative overflow-hidden rounded-3xl bg-co p-6 text-white dark:text-paper md:p-8">
        <div className="relative">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[13px] font-semibold">
            <span className="writing flex gap-1" aria-hidden>
              <span className="h-1.5 w-1.5 rounded-full bg-hl" />
              <span className="h-1.5 w-1.5 rounded-full bg-hl" />
              <span className="h-1.5 w-1.5 rounded-full bg-hl" />
            </span>
            Hazırlanıyor
          </span>
          <h1 className="mt-4 font-serif text-[34px] font-bold leading-tight md:text-[40px]">Pratik çok yakında</h1>
          <p className="mt-3 text-[16px] leading-relaxed opacity-95">
            Okuma ve dinleme alıştırmalarının pasajları her gün biraz daha hazırlanıyor. Hepsi hazır olduğunda bu bölüm herkese açılacak.
          </p>
          {progress && (progress.passages > 0 || progress.sentences > 0) && (
            <div className="mt-5 grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-white/15 px-4 py-3">
                <p className="font-serif text-[30px] font-bold leading-none tabular-nums">{passages}</p>
                <p className="mt-1 text-[13px] opacity-90">okuma pasajı hazır</p>
              </div>
              <div className="rounded-2xl bg-white/15 px-4 py-3">
                <p className="font-serif text-[30px] font-bold leading-none tabular-nums">{sentences}</p>
                <p className="mt-1 text-[13px] opacity-90">dinleme cümlesi hazır</p>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div className="rise" style={{ animationDelay: "120ms" }}>
          <h2 className="text-[22px] font-bold">Beklerken dene</h2>
          <p className="text-[15px] text-mute">A1–A2 düzeyinde {EXAMPLE_PASSAGES.length} örnek pasaj. Eksik harfleri tamamla.</p>
        </div>
        <Link href="/practice/example" className="rise sheen btn btn-primary w-full text-[17px]" style={{ animationDelay: "180ms" }}>
          Örneklere başla
        </Link>
        <Link href="/practice/irregular" className="rise card flex min-h-[60px] items-center justify-between gap-3 px-4 hover:border-co" style={{ animationDelay: "210ms" }}>
          <span><b>Irregular verbs</b><span className="ml-2 text-[14px] text-mute">Düzensiz fiilleri çalış</span></span><Icon name="arrow" className="shrink-0 text-co" />
        </Link>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {EXAMPLE_PASSAGES.map((p, i) => (
            <li key={p.id} className="rise" style={{ animationDelay: `${240 + i * 60}ms` }}>
              <Link href={`/practice/example?id=${p.id}`} className="tap card flex min-h-[60px] items-center gap-3 px-4 hover:border-co">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-soft text-[13px] font-bold text-co">{p.cefr}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{p.title}</span>
                <Icon name="arrow" size={18} className="shrink-0 text-co" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function PracticeHome({ closed }: { closed: boolean }) {
  const { ready, developer } = useLearner();
  const [read, setRead] = useState<DetItem[] | null>(null);
  const [listen, setListen] = useState<DetItem[] | null>(null);
  const [done, setDone] = useState<DetAnswer[]>([]);

  useEffect(() => {
    remote.detItems("read_complete").then(setRead).catch(() => setRead([]));
    remote.detItems("listen_type").then(setListen).catch(() => setListen([]));
    if (ready) detAnswers().then(setDone).catch(() => setDone([]));
  }, [ready]);

  const latest = read?.[0]?.setDate ?? listen?.[0]?.setDate ?? null;
  const todayRead = useMemo(() => (read ?? []).filter((r) => r.setDate === latest), [read, latest]);
  const todayListen = useMemo(() => (listen ?? []).filter((r) => r.setDate === latest), [listen, latest]);
  const avg = (kind: DetAnswer["kind"]) => {
    const rows = done.filter((d) => d.kind === kind);
    const t = rows.reduce((n, r) => n + r.total, 0);
    return t ? Math.round((rows.reduce((n, r) => n + r.correct, 0) / t) * 100) : null;
  };

  return (
    <div className="flex flex-col gap-5 pop">
      <h1 className="headword text-[34px]">Pratik</h1>

      {developer && closed && (
        <Link href="/dev" className="tap flex items-center justify-between gap-3 rounded-2xl bg-warnbg px-5 py-4 text-warn">
          <span className="text-[15px]">Pratik herkese kapalı. Geliştirici olarak görüyorsun.</span>
          <span className="flex shrink-0 items-center gap-1 font-semibold">Panel <Icon name="arrow" size={18} /></span>
        </Link>
      )}

      <section className="rounded-2xl bg-co p-5 text-white dark:text-paper">
        <p className="text-[15px] opacity-90">Günün seti · {fmtDate(latest)}</p>
        <p className="mt-1 font-serif text-[26px] font-bold leading-tight">
          {todayRead.length} pasaj, {todayListen.length} dinleme cümlesi
        </p>
        <Link href="/practice/read-complete?set=today" className="btn btn-hl mt-4 w-full">Başla</Link>
      </section>

      <section className="grid gap-3 sm:grid-cols-2" aria-label="Pratik türleri">
        <Link href="/practice/listen-type" className="tap card flex min-h-[118px] items-center justify-between gap-3 p-5 hover:border-co">
          <div><h2 className="font-semibold">Listening</h2><p className="mt-1 text-[14px] text-mute">Dinle ve yaz{avg("listen_type") !== null ? ` · ortalaman %${avg("listen_type")}` : ""}</p></div>
          <Icon name="arrow" className="shrink-0 text-co" />
        </Link>
        <Link href="/practice/read-complete" className="tap card flex min-h-[118px] items-center justify-between gap-3 p-5 hover:border-co">
          <div><h2 className="font-semibold">Pasajlar</h2><p className="mt-1 text-[14px] text-mute">Oku ve eksik harfleri tamamla{avg("read_complete") !== null ? ` · ortalaman %${avg("read_complete")}` : ""}</p></div>
          <Icon name="arrow" className="shrink-0 text-co" />
        </Link>
        <Link href="/practice/irregular" className="tap card flex min-h-[118px] items-center justify-between gap-3 p-5 hover:border-co">
          <div><h2 className="font-semibold">Irregular verbs</h2><p className="mt-1 text-[14px] text-mute">Düzensiz fiilleri öğren ve hatırla</p></div>
          <Icon name="arrow" className="shrink-0 text-co" />
        </Link>
        <Link href="/practice/example" className="tap card flex min-h-[118px] items-center justify-between gap-3 p-5 hover:border-co">
          <div><h2 className="font-semibold">Örnek pasajlar</h2><p className="mt-1 text-[14px] text-mute">A1–A2 · {EXAMPLE_PASSAGES.length} pasaj</p></div>
          <Icon name="arrow" className="shrink-0 text-co" />
        </Link>
      </section>
    </div>
  );
}
