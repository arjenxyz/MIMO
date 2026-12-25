"use client";

import { spell } from "@/lib/content/spell";
import type { Pack } from "@/lib/content/types";
import { POS_LABEL } from "@/lib/content/types";
import { oxford, LEVELS } from "@/app/drill/source";
import { LEVEL_TINT } from "../setup/SetupBits";

/** The words in a pack before the learner picks it. */
export function PackPreview({
  pack,
  action,
  onAction,
  busy,
  note,
}: {
  pack: Pack;
  action: string;
  onAction: () => void;
  busy?: boolean;
  note?: string;
}) {
  const ox = oxford(pack.id);
  const level = ox ? LEVELS.find((l) => l.id === ox.level) : null;
  // Same order as the scan that follows: the pack's own order.
  const byId = new Map(pack.entries.flatMap((e) => e.senses.map((s) => [s.id, e] as const)));
  const seen = new Set<string>();
  const words = (pack.senseIds.length ? pack.senseIds.map((id) => byId.get(id)) : pack.entries).filter((e): e is (typeof pack.entries)[number] =>
    Boolean(e && e.senses.length && !seen.has(e.id) && seen.add(e.id)),
  );
  const tint = ox ? LEVEL_TINT[ox.level] : "";
  return (
    <section className="flex flex-col gap-4">
      <header className="flex items-center gap-4">
        <span className={`grid h-[60px] w-[56px] shrink-0 place-items-center rounded-2xl ${tint}`} style={tint ? undefined : { background: pack.color }} aria-hidden="true">
          <span className="text-center leading-none">
            <span className="headword block text-[22px]">{ox ? level?.name : "✦"}</span>
            {ox && <span className="mt-1 block text-[12px] font-semibold">Part {ox.part}</span>}
          </span>
        </span>
        <div className="min-w-0">
          <h2 className="headword text-[24px] leading-tight">{words.length} words</h2>
          <p className="mt-0.5 text-[16px] text-mute">{level ? `Oxford 3000, ${level.label}` : pack.name}</p>
        </div>
      </header>

      <ol className="rise overflow-hidden rounded-[22px] border border-line" style={{ animationDelay: "120ms" }}>
        {words.map((e, i) => (
          <li key={e.id} className={`flex items-baseline gap-3 px-4 py-2.5 ${i ? "border-t border-line" : ""} ${i % 2 ? "bg-soft/40" : ""}`}>
            <span className="w-6 shrink-0 text-right text-[12px] tabular-nums text-mute" aria-hidden="true">
              {i + 1}
            </span>
            <span className="min-w-0 flex-1">
              <b className="font-semibold">{spell(e.lemma)}</b> <span className="text-[13px] text-mute">{POS_LABEL[e.pos] ?? e.pos}</span>
            </span>
            <span lang="tr" className="max-w-[52%] truncate text-right text-[15px] text-mute">
              {e.senses[0].tr}
            </span>
          </li>
        ))}
      </ol>

      <div className="sticky bottom-[calc(12px+env(safe-area-inset-bottom))] z-10 -mx-1 rounded-[22px] border-2 border-line bg-paper/95 p-3 shadow-[0_-6px_24px_-12px_rgba(0,0,0,0.25)] backdrop-blur md:bottom-4">
        {note && <p className="mb-2 text-center text-[14px] first-letter:uppercase leading-tight text-mute">{note}</p>}
        <button type="button" className="btn btn-primary press w-full gap-2" disabled={busy} onClick={onAction}>
          {action} <span aria-hidden="true">→</span>
        </button>
      </div>
    </section>
  );
}
