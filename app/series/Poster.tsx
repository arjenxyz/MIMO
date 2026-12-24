import { Justo, Mimo } from "./stage/cast";
import { Defs, Fill, INK, Rays } from "./stage/kit";

/** The picture for the episode: Mimo in front and Justo, its teacher, behind it. It must not give the end away. */
export function Poster() {
  return (
    <svg viewBox="0 0 1600 900" className="block w-full" aria-hidden="true">
      <Defs />
      <Fill c="#2b43d8" />
      <Rays x={1090} y={420} colors={["#5f7cff", "#1c2fa8"]} o={0.8} />
      <Justo x={1130} y={1420} s={2.05} tone={{ c: "#2b43d8", k: 0.35 }} mouth="smile" look={[-0.4, 0]} flip />
      <Mimo x={1060} y={960} s={1.55} face="angry" mouth="grit" glow={0.15} scarf={1.2} fists arms={[[130, 60], [50, 120]]} />
      <g strokeLinejoin="round" fontSize={270} style={{ fontFamily: "var(--font-comic)", letterSpacing: 8 }}>
        <text x={70} y={352} fill={INK} stroke={INK} strokeWidth={46}>SPROUT</text>
        <text x={60} y={340} fill="#e9ff5e" stroke="#e8264f" strokeWidth={16} paintOrder="stroke">SPROUT</text>
      </g>
    </svg>
  );
}
