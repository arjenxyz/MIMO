import { CountUp } from "../CountUp";
import type { ScanAnswers } from "./shared";
import { countAnswers } from "./shared";

/** What happens to the words after a scan: one bar for the split, then three rows. */
export function ScanSummary({ answers, total }: { answers: ScanAnswers; total: number }) {
  const c = countAnswers(answers);
  const skipped = Math.max(0, total - c.know - c.unsure - c.unknown);
  const rows = [
    { n: c.know, dot: "bg-hl", title: "I know it", text: "Not taught. In a few days a few quick questions check them, and then they stay out of your way." },
    { n: c.unsure, dot: "bg-co/50", title: "Not sure", text: "Taught first." },
    { n: c.unknown + skipped, dot: "bg-co", title: "Don't know", text: "Taught from the start when their turn comes." },
  ];
  const sum = Math.max(1, rows.reduce((a, r) => a + r.n, 0));
  return (
    <div className="overflow-hidden rounded-[22px] border-2 border-line bg-paper">
      <div className="px-4 pb-3 pt-4">
        <p className="flex items-baseline gap-2">
          <span className="headword text-[34px] tabular-nums leading-none">
            <CountUp value={total} />
          </span>
          <span className="text-[15px] text-mute">words</span>
        </p>
        <div
          className="mt-3 flex h-2.5 gap-[3px] overflow-hidden rounded-full"
          role="img"
          aria-label={rows.map((r) => `${r.title} ${r.n}`).join(", ")}
        >
          {rows
            .filter((r) => r.n > 0)
            .map((r, i) => (
              <span
                key={r.title}
                className={`scan-seg h-full basis-0 rounded-full ${r.dot}`}
                style={{ flexGrow: r.n / sum, animationDelay: `${150 + i * 120}ms` }}
              />
            ))}
        </div>
      </div>
      <ul className="stagger divide-y divide-line border-t border-line">
        {rows.map((r) => (
          <li key={r.title} className="flex items-start gap-3 px-4 py-3">
            <span className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${r.dot}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{r.title}</p>
              <p className="text-[14px] leading-snug text-mute">{r.text}</p>
            </div>
            <span className="headword text-[26px] tabular-nums">
              <CountUp value={r.n} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
