import type { LevelId } from "@/app/drill/source";

/** The same colours the drawn level boxes use on the Packs picture. */
export const LEVEL_TINT: Record<LevelId, string> = {
  a1: "bg-ok/30",
  a2: "bg-hl",
  b1: "bg-co/30",
  b2: "bg-bad/25",
};

/** A short handwritten line for each level card. */
export const LEVEL_NOTE: Record<LevelId, string> = {
  a1: "just starting out",
  a2: "the basics are there",
  b1: "I can get by",
  b2: "fairly confident",
};

const STEPS = ["Level", "Pack", "Your words", "Go!"];

/** Four parts of one bar, so setup always shows how far along it is. */
export function SetupSteps({ at }: { at: number }) {
  return (
    <nav aria-label={`Setup, step ${at + 1} of ${STEPS.length}`} className="mb-6">
      <ol className="grid grid-cols-4 gap-1.5">
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === at ? "step" : undefined}>
            <span className={`block h-2 rounded-full transition-colors duration-500 ${i <= at ? "bg-co" : "bg-line"}`} />
            <span className={`mt-1.5 block text-center text-[14px] leading-tight ${i === at ? "font-bold text-ink" : "text-mute"}`}>{s}</span>
          </li>
        ))}
      </ol>
    </nav>
  );
}
