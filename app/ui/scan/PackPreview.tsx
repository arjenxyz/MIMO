"use client";

import type { Pack } from "@/lib/content/types";
import { POS_LABEL } from "@/lib/content/types";
import { oxford, LEVELS } from "@/app/drill/source";
import { useLearner } from "@/lib/store/LearnerProvider";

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
  // Phones show the tab bar once the app is set up; the button sits above it.
  const { settings } = useLearner();
  const ox = oxford(pack.id);
  const level = ox ? LEVELS.find((l) => l.id === ox.level) : null;
  // Same order as the scan that follows: the pack's own order.
  const byId = new Map(pack.entries.flatMap((e) => e.senses.map((s) => [s.id, e] as const)));
  const seen = new Set<string>();
  const words = (pack.senseIds.length ? pack.senseIds.map((id) => byId.get(id)) : pack.entries).filter(
    (e): e is (typeof pack.entries)[number] => Boolean(e && e.senses.length && !seen.has(e.id) && seen.add(e.id))
  );
  return (
    <section className="flex flex-col gap-4">
      <header className="card relative overflow-hidden p-5 pl-6">
        <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: pack.color }} aria-hidden="true" />
        <p className="label">{level ? `Oxford 3000 · ${level.name} · ${level.label}` : "Pack"}</p>
        <h1 className="headword mt-1 text-[32px] leading-tight">{ox ? `${level?.name} · Part ${ox.part}` : pack.name}</h1>
        <p className="mt-1 text-mute">{words.length} words</p>
      </header>

      <p className="text-[15px] text-mute">
        Look through the words. If you choose this pack, we&apos;ll first ask which ones you know, so we don&apos;t teach you those again.
      </p>

      <ul className="divide-y divide-line rounded-2xl border border-line">
        {words.map((e) => (
          <li key={e.id} className="flex items-baseline gap-3 px-4 py-2.5">
            <span className="min-w-0 flex-1">
              <b className="font-semibold">{e.lemma}</b>{" "}
              <span className="text-[13px] text-mute">{POS_LABEL[e.pos] ?? e.pos}</span>
            </span>
            <span lang="tr" className="max-w-[55%] truncate text-right text-[15px] text-mute">{e.senses[0].tr}</span>
          </li>
        ))}
      </ul>

      <div className={`sticky ${settings.onboarded ? "bottom-[calc(66px+env(safe-area-inset-bottom))]" : "bottom-[calc(12px+env(safe-area-inset-bottom))]"} z-10 -mx-1 rounded-2xl border border-line bg-paper/95 p-3 shadow-[0_-6px_24px_-12px_rgba(0,0,0,0.25)] backdrop-blur md:bottom-4`}>
        {note && <p className="mb-2 text-center text-[13px] text-mute">{note}</p>}
        <button type="button" className="btn btn-primary w-full" disabled={busy} onClick={onAction}>
          {action}
        </button>
      </div>
    </section>
  );
}
