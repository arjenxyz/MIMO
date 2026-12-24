import { ARJENSAN, ARJENSAN_COLORS } from "@/lib/arjensan";
import { pixelStrips } from "@/lib/pixelFriends";

const STRIPS = pixelStrips(ARJENSAN);
/** `awake`: its eyes glow, for when it speaks. */
export function ArjensanFace({ className = "", awake = false }: { className?: string; awake?: boolean }) {
  return (
    <svg viewBox={`0 0 ${ARJENSAN[0].length} ${ARJENSAN.length}`} className={className} shapeRendering="crispEdges" aria-hidden="true">
      {STRIPS.map((s, i) => (
        <rect key={i} x={s.x} y={s.y} width={s.w} height={1} fill={ARJENSAN_COLORS[s.c]} className={awake && s.c === "E" ? "motion-safe:animate-pulse" : undefined} />
      ))}
    </svg>
  );
}

export function ArjensanAvatar({ awake = false }: { awake?: boolean }) {
  return (
    <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-[#8f1730] md:h-10 md:w-10" aria-hidden="true">
      <ArjensanFace awake={awake} className="h-[26px] w-auto md:h-[29px]" />
    </span>
  );
}
