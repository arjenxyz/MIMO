"use client";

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
        <span
          className={`grid h-[72px] w-[64px] shrink-0 -rotate-3 place-items-center rounded-2xl border-2 border-ink ${tint} shadow-[3px_4px_0_0_rgb(var(--ink)/0.9)]`}
          style={tint ? undefined : { background: pack.color }}
          aria-hidden="true"
        >
          <span className="text-center leading-none">
            <span className="headword block text-[24px]">{ox ? level?.name : "✦"}</span>
            {ox && <span className="mt-1 block text-[12px] font-semibold">Part {ox.part}</span>}
          </span>
        </span>
        <div className="min-w-0">
          <p className="label">{level ? `Oxford 3000 · ${level.label}` : "Pack"}</p>
          <h1 className="rise headword mt-1 text-[30px] leading-tight sm:text-[34px]">{ox ? `${level?.name} · Part ${ox.part}` : pack.name}</h1>
          <p className="mm-write -rotate-1 font-hand text-[20px] leading-tight text-co">{words.length} words to look through</p>
        </div>
      </header>

      <p className="text-[15px] leading-relaxed text-mute">
        Have a look first. If you choose this pack, we&apos;ll ask which words you already know, so we don&apos;t teach those again.
      </p>

      <ol className="rise overflow-hidden rounded-[20px] border-2 border-line" style={{ animationDelay: "120ms" }}>
        {words.map((e, i) => (
          <li key={e.id} className={`flex items-baseline gap-3 px-4 py-2.5 ${i ? "border-t border-line" : ""} ${i % 2 ? "bg-soft/40" : ""}`}>
            <span className="w-6 shrink-0 text-right text-[12px] tabular-nums text-mute" aria-hidden="true">
              {i + 1}
            </span>
            <span className="min-w-0 flex-1">
              <b className="font-semibold">{e.lemma}</b> <span className="text-[13px] text-mute">{POS_LABEL[e.pos] ?? e.pos}</span>
            </span>
            <span lang="tr" className="max-w-[52%] truncate text-right text-[15px] text-mute">
              {e.senses[0].tr}
            </span>
          </li>
        ))}
      </ol>

      <div className="sticky bottom-[calc(12px+env(safe-area-inset-bottom))] z-10 -mx-1 rounded-[22px] border-2 border-ink/80 bg-paper/95 p-3 shadow-[0_-6px_24px_-12px_rgba(0,0,0,0.25)] backdrop-blur md:bottom-4">
        {note && <p className="mb-2 text-center font-hand text-[18px] leading-tight text-mute">{note}</p>}
        <button type="button" className="btn btn-primary press w-full gap-2" disabled={busy} onClick={onAction}>
          {action} <span aria-hidden="true">→</span>
        </button>
      </div>
    </section>
  );
}
