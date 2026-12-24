const PIN = [".......ab...", ".......aab..", "......alaab.", ".....alaaaab", ".aaaalaaabb.", ".baalaaab...", "..baaaab....", "...baaab....", "..nnbaab....", ".nn..bab....", "nn....b....."];
const COLOURS: Record<string, string> = { a: "#ff6a5c", b: "#cf4540", l: "#ffc9c0", n: "currentColor" };

/** A little pin in pixels, like the coin of the Market. */
export function PinIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true" className="shrink-0">
      {PIN.flatMap((row, y) => [...row].map((c, x) => c !== "." && <rect key={`${x}.${y}`} x={x} y={y + 0.5} width={1.02} height={1.02} fill={COLOURS[c]} />))}
    </svg>
  );
}
