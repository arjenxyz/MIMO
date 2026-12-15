"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import * as remote from "@/lib/store/remote";

const FIELD_TR: Record<string, string> = {
  tr: "Türkçe anlam",
  example: "Örnek cümle",
  collocations: "Kalıplar",
  other: "Başka bir şey",
};

function when(iso: string) {
  return new Date(iso).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** MIMO error reports: open ones first, tap to read, mark resolved. Hidden until the database has the inbox. */
export function ReportsPanel({ delay = 0 }: { delay?: number }) {
  const [open, setOpen] = useState(true);
  const [rows, setRows] = useState<remote.DevReport[] | null | undefined>(undefined);
  const [busy, setBusy] = useState<number | null>(null);
  const [shown, setShown] = useState<number | null>(null);

  const load = useCallback(async () => setRows(await remote.devReports(open)), [open]);
  useEffect(() => {
    void load();
  }, [load]);

  if (rows === null) return null;

  const toggle = async (r: remote.DevReport) => {
    setBusy(r.id);
    try {
      await remote.resolveReport(r.id, !r.resolved_at);
      setRows((list) => list?.filter((x) => x.id !== r.id) ?? list);
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="rise card p-5" style={{ animationDelay: `${delay}ms` }}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-semibold">Hata bildirimleri</h2>
        <div role="radiogroup" aria-label="Bildirim durumu" className="flex gap-1 rounded-full bg-soft p-1 text-[13px] font-semibold">
          {[
            [true, "Açık"],
            [false, "Çözüldü"],
          ].map(([v, l]) => (
            <button
              key={String(v)}
              type="button"
              role="radio"
              aria-checked={open === v}
              onClick={() => setOpen(v as boolean)}
              className={`tap min-h-[32px] rounded-full px-3 ${open === v ? "bg-paper text-co shadow-sm" : "text-mute"}`}
            >
              {l as string}
            </button>
          ))}
        </div>
      </div>
      {rows === undefined ? (
        <p className="text-[14px] text-mute">Yükleniyor…</p>
      ) : rows.length === 0 ? (
        <p className="text-[14px] text-mute">{open ? "Açık bildirim yok." : "Henüz çözülen yok."}</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {rows.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                aria-expanded={shown === r.id}
                onClick={() => setShown(shown === r.id ? null : r.id)}
                className="tap flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14px]"
              >
                <span className={`h-2 w-2 shrink-0 rounded-full ${r.resolved_at ? "bg-ok" : "bg-warn"}`} aria-hidden />
                <span className="min-w-0 flex-1 truncate">
                  <b>{r.lemma}</b> <span className="text-mute">· {FIELD_TR[r.field] ?? r.field}</span>
                </span>
                <span className="shrink-0 text-[12px] text-mute">{when(r.created_at)}</span>
              </button>
              {shown === r.id && (
                <div className="flex flex-col gap-2 px-3 pb-3 text-[14px]">
                  <p><span className="text-mute">Anlam:</span> {r.tr}</p>
                  {r.reason ? <p className="rounded-lg bg-soft px-3 py-2">{r.reason}</p> : <p className="text-mute">Açıklama yazılmamış.</p>}
                  <p className="text-[13px] text-mute">
                    {r.cefr ?? ""} · bu anlam için {r.same_sense} bildirim{r.lexeme_status === "hidden" ? " · kelime gizlendi" : ""}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={busy === r.id} onClick={() => void toggle(r)} className="btn btn-primary min-h-[40px] px-4 text-[14px]">
                      {r.resolved_at ? "Tekrar aç" : "Çözüldü olarak işaretle"}
                    </button>
                    <Link href={`/w/${encodeURIComponent(r.lemma)}`} className="btn btn-ghost min-h-[40px] px-4 text-[14px]">Kelimeyi aç</Link>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
