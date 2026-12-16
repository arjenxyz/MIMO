import type { ScanAnswers } from "./shared";
import { countAnswers } from "./shared";

/** What happens to the words after a scan, in three rows. */
export function ScanSummary({ answers, total }: { answers: ScanAnswers; total: number }) {
  const c = countAnswers(answers);
  const skipped = Math.max(0, total - c.know - c.unsure - c.unknown);
  const rows = [
    { n: c.know, dot: "bg-hl", title: "Biliyorum", text: "Öğretilmez. Birkaç gün içinde kısa sorularla kontrol edilir, bildiklerin seni bir daha meşgul etmez." },
    { n: c.unsure, dot: "bg-co/60", title: "Emin değilim", text: "Önce bunlar öğretilir." },
    { n: c.unknown + skipped, dot: "bg-co", title: "Bilmiyorum", text: "Sırası gelince baştan öğretilir." },
  ];
  return (
    <ul className="card divide-y divide-line">
      {rows.map((r) => (
        <li key={r.title} className="flex items-start gap-3 px-4 py-3">
          <span className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${r.dot}`} aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{r.title}</p>
            <p className="text-[14px] leading-snug text-mute">{r.text}</p>
          </div>
          <span className="headword text-[26px] tabular-nums">{r.n}</span>
        </li>
      ))}
    </ul>
  );
}
