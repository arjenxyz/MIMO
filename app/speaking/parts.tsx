"use client";

import { Icon } from "../ui/Icon";
import type { ScoreScale } from "@/lib/speaking/link";

export type Score = { v: number; of: ScoreScale };

/** The choices for one question's score: 1–5, 1–10, or 0–100 in steps of 10. */
export function scoreChoices(scale: ScoreScale) {
  if (scale === 100) return Array.from({ length: 11 }, (_, i) => i * 10);
  return Array.from({ length: scale }, (_, i) => i + 1);
}

/** The average of a speaker's scores, on the given scale, with one decimal; null with none. */
export function average(scores: Score[], scale: ScoreScale) {
  if (scores.length === 0) return null;
  const mean = scores.reduce((a, s) => a + s.v / s.of, 0) / scores.length;
  return Math.round(mean * scale * 10) / 10;
}

/** Small score buttons. On the board they stay quiet, so the class hardly notices them. */
export function ScoreRow({
  scale,
  value,
  onPick,
  big = false,
}: {
  scale: ScoreScale;
  value: number | null;
  onPick: (v: number | null) => void;
  big?: boolean;
}) {
  return (
    <div className={`flex flex-wrap items-center justify-center ${big ? "gap-2" : "gap-1"}`} role="group" aria-label="Score">
      {!big && <span className="mr-1 font-hand text-[16px] text-mute/80">score</span>}
      {scoreChoices(scale).map((v) => {
        const on = value === v;
        return (
          <button
            key={v}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(on ? null : v)}
            className={
              big
                ? `tap min-h-[52px] min-w-[52px] rounded-2xl border-2 px-2 text-[19px] font-bold tabular-nums ${on ? "border-ink bg-hl" : "border-line bg-paper"}`
                : `tap h-8 min-w-8 rounded-lg px-1.5 text-[13px] font-semibold tabular-nums ${on ? "bg-soft text-ink ring-1 ring-ink/30" : "text-mute/70 hover:bg-soft hover:text-ink"}`
            }
          >
            {v}
          </button>
        );
      })}
    </div>
  );
}

const ROWS = ["QWERTYUIOPĞÜ", "ASDFGHJKLŞİ", "ZXCVBNMÖÇ"];

/** A big keyboard on the board, so a name can be written by touch. */
export function NameKeyboard({ onKey }: { onKey: (k: string) => void }) {
  const key = "tap press grid h-[clamp(48px,6.4vh,72px)] min-w-[clamp(40px,5.4vw,76px)] place-items-center rounded-xl border-2 border-line bg-paper text-[clamp(18px,2vw,28px)] font-bold hover:border-ink/40";
  return (
    <div className="flex select-none flex-col items-center gap-[clamp(4px,0.7vh,8px)]" aria-label="Keyboard">
      {ROWS.map((row) => (
        <div key={row} className="flex gap-[clamp(4px,0.5vw,8px)]">
          {Array.from(row).map((c) => (
            <button key={c} type="button" className={key} onClick={() => onKey(c)}>
              {c}
            </button>
          ))}
        </div>
      ))}
      <div className="flex gap-[clamp(4px,0.5vw,8px)]">
        <button type="button" className={`${key} text-[clamp(15px,1.4vw,20px)]`} style={{ minWidth: "clamp(220px, 30vw, 440px)" }} onClick={() => onKey(" ")}>
          space
        </button>
        <button type="button" className={key} style={{ minWidth: "clamp(80px, 9vw, 140px)" }} onClick={() => onKey("back")} aria-label="Delete">
          <Icon name="back" size={24} />
        </button>
      </div>
    </div>
  );
}
