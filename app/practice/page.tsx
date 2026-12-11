"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { DetItem } from "@/lib/content/sample";
import { useLearner } from "@/lib/store/LearnerProvider";
import { detAnswers, type DetAnswer } from "@/lib/store/local";
import * as remote from "@/lib/store/remote";
import { Icon } from "../ui/Icon";

function fmtDate(d: string | null) {
  if (!d) return "Hazır set";
  return new Date(`${d}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
}

export default function PracticePage() {
  const { ready } = useLearner();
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
  const doneIds = new Set(done.map((d) => d.itemId));
  const avg = (kind: DetAnswer["kind"]) => {
    const rows = done.filter((d) => d.kind === kind);
    const t = rows.reduce((n, r) => n + r.total, 0);
    return t ? Math.round((rows.reduce((n, r) => n + r.correct, 0) / t) * 100) : null;
  };

  return (
    <div className="flex flex-col gap-5 pop">
      <div>
        <h1 className="headword text-[34px]">Pratik</h1>
        <p className="mt-1 text-mute">DET tarzı okuma ve dinleme alıştırmaları. Her gün yeni bir set gelir.</p>
      </div>

      <section className="rounded-2xl bg-co p-5 text-white dark:text-paper">
        <p className="text-[15px] opacity-90">Günün seti · {fmtDate(latest)}</p>
        <p className="mt-1 font-serif text-[26px] font-bold leading-tight">
          {todayRead.length} pasaj, {todayListen.length} dinleme cümlesi
        </p>
        <Link href="/practice/read-complete?set=today" className="btn btn-hl mt-4 w-full">Başla</Link>
      </section>

      <Link href="/practice/read-complete" className="tap card flex items-center justify-between gap-3 px-5 py-4 hover:border-co">
        <div>
          <h2 className="font-semibold">Read and Complete</h2>
          <p className="text-[14px] text-mute">Pasajdaki eksik harfleri tamamla · yaklaşık 3 dk{avg("read_complete") !== null ? ` · ortalaman %${avg("read_complete")}` : ""}</p>
        </div>
        <Icon name="arrow" className="shrink-0 text-co" />
      </Link>
      <Link href="/practice/listen-type" className="tap card flex items-center justify-between gap-3 px-5 py-4 hover:border-co">
        <div>
          <h2 className="font-semibold">Listen and Type</h2>
          <p className="text-[14px] text-mute">Cümleyi dinle, duyduğunu yaz{avg("listen_type") !== null ? ` · ortalaman %${avg("listen_type")}` : ""}</p>
        </div>
        <Icon name="arrow" className="shrink-0 text-co" />
      </Link>

      <p className="text-[14px] text-mute">
        Havuzda {(read?.length ?? 0) + (listen?.length ?? 0)} alıştırma var, {doneIds.size} tanesini çözdün. Bu modül Duolingo ile bağlantılı değildir; sınav biçimine benzer alıştırmalar sunar.
      </p>
    </div>
  );
}
