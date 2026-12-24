import { memo } from "react";
import { pixelFrame, pixelSize, pixelStrips, type PixelLook, type PixelName } from "@/lib/pixelFriends";
import { H, W, rnd } from "./kit";

/** The first part of the episode is pixels, like MIMO's home page. One pixel is 10 units. */
export const PX = 10;
const snap = (v: number) => Math.round(v / PX) * PX;

/** Mimo or a friend, standing with its feet on (x, y). */
export function Sprite({ who, x, y, k = PX, t, act = "stand", flip = false, rot = 0 }: { who: PixelName; x: number; y: number; k?: number; t: number; act?: PixelLook["act"]; flip?: boolean; rot?: number }) {
  const { rows, colors } = pixelFrame(who, { act, tick: Math.floor(t * 7) + 1 });
  const { w, h } = pixelSize(who);
  return (
    <g transform={`translate(${snap(x)} ${snap(y)}) rotate(${rot} 0 ${(-h * k) / 2}) scale(${flip ? -k : k} ${k}) translate(${-w / 2} ${-h})`} shapeRendering="crispEdges">
      {pixelStrips(rows).map((s, i) => (
        <rect key={i} x={s.x} y={s.y} width={s.w + 0.04} height={1.04} fill={colors[s.c]} />
      ))}
    </g>
  );
}

function Steps({ base, high, wave, seed, fill }: { base: number; high: number; wave: number; seed: number; fill: string }) {
  let d = `M-100 ${H + 50}`;
  for (let x = -100; x <= W + 100; x += 20) {
    const y = snap(base - high * (0.5 + 0.5 * Math.sin(x / wave + seed)) - high * 0.3 * Math.sin(x / (wave * 0.37) + seed * 2));
    d += ` L${x} ${y} L${x + 20} ${y}`;
  }
  return <path d={`${d} L${W + 120} ${H + 50}Z`} fill={fill} />;
}
/** Sky, hills and water. `line`: where the water starts. */
export const PixelPond = memo(function PixelPond({ grey = false }: { grey?: boolean }) {
  const sky = grey ? ["#5c6ea8", "#7687b8", "#94a2c6", "#b4bcd2"] : ["#5fa4ff", "#7db8ff", "#a0cfff", "#cbe7ff"];
  return (
    <g shapeRendering="crispEdges">
      {sky.map((c, i) => (
        <rect key={c} x={-200} y={i * 140 - (i ? 0 : 200)} width={W + 400} height={i ? 150 : 350} fill={c} />
      ))}
      {!grey && <path d="M1240 90h80v20h30v30h20v80h-20v30h-30v20h-80v-20h-30v-30h-20v-80h20v-30h30Z" fill="#fff3a6" />}
      {[[180, 130], [760, 90], [1080, 230]].map(([x, y]) => (
        <path key={x} d={`M${x} ${y}h60v-20h70v-20h60v20h40v20h50v40h-280Z`} fill="#ffffff" opacity={grey ? 0.4 : 0.9} />
      ))}
      <Steps base={560} high={130} wave={170} seed={1} fill={grey ? "#5f86a0" : "#8fcfae"} />
      <Steps base={600} high={80} wave={120} seed={4} fill={grey ? "#477a78" : "#5fb585"} />
      <rect x={-200} y={590} width={W + 400} height={500} fill={grey ? "#3f62b0" : "#3f7df0"} />
      <rect x={-200} y={590} width={W + 400} height={20} fill={grey ? "#7f9bd0" : "#8fc0ff"} />
      {Array.from({ length: 26 }, (_, i) => (
        <rect key={i} x={snap(rnd(i) * 1600)} y={snap(640 + rnd(i + 40) * 250)} width={40 + snap(rnd(i + 9) * 90)} height={10} fill={grey ? "#5877c0" : "#6aa2ff"} />
      ))}
    </g>
  );
});
export const PixelPad = ({ x, y, w = 260 }: { x: number; y: number; w?: number }) => (
  <g shapeRendering="crispEdges">
    <rect x={x - w / 2} y={y} width={w} height={30} fill="#3f9a5c" />
    <rect x={x - w / 2 + 20} y={y - 10} width={w - 40} height={20} fill="#6cc47c" />
    <rect x={x - w / 2 + 20} y={y + 30} width={w - 40} height={10} fill="#2a4fb0" />
  </g>
);
/** Steps of grey stone from the bottom of the picture up to `y`. */
export const PixelStone = ({ x, y, w, c = ["#a6adc4", "#7d86a3", "#626b8a"] }: { x: number; y: number; w: number; c?: string[] }) => (
  <g shapeRendering="crispEdges">
    <rect x={x} y={y} width={w} height={H - y + 100} fill={c[1]} />
    <rect x={x + 10} y={y - 10} width={w - 20} height={30} fill={c[0]} />
    <rect x={x - 20} y={y + 70} width={w + 40} height={H - y + 100} fill={c[1]} />
    {Array.from({ length: 9 }, (_, i) => (
      <rect key={i} x={snap(x + rnd(i + x) * (w - 60))} y={snap(y + 50 + rnd(i * 3 + x) * (H - y))} width={50} height={20} fill={c[2]} />
    ))}
  </g>
);
export const PixelBoulder = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${snap(x)} ${snap(y)})`} shapeRendering="crispEdges">
    <path d="M-130 -180h260v30h40v50h30v200h-30v50h-40v30h-260v-30h-40v-50h-30v-200h30v-50h40Z" fill="#7d86a3" />
    <path d="M-130 -180h200v30h-160v40h-50v120h-60v-110h30v-50h40Z" fill="#a6adc4" />
    <path d="M200 -10v110h-30v50h-40v30h-260v-30h200v-50h60v-60h40v-50Z" fill="#525a78" />
    <path d="M-40 -60h60v40h40v60h-20v-40h-60v-40h-20Z" fill="#525a78" />
  </g>
);
