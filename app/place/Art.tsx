/** Pictures for the pixel wall page, in the app's hand-drawn style. Decoration only. */

const HEART = [
  "..xx...xx..",
  ".xxxx.xxxx.",
  "xxxxxxxxxxx",
  "xxxxxxxxxxx",
  ".xxxxxxxxx.",
  "..xxxxxxx..",
  "...xxxxx...",
  "....xxx....",
  ".....x.....",
];

/** A wall of squares with a heart that friends are filling in. */
export function WallArt({ className = "" }: { className?: string }) {
  const s = 14;
  const x0 = 103,
    y0 = 58;
  const cells: { x: number; y: number; on: boolean; tone: string }[] = [];
  HEART.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch !== "x") return;
      const i = y * 11 + x;
      const on = (i * 7) % 10 < 7;
      cells.push({ x, y, on, tone: y < 2 ? "#ff99aa" : "#e50000" });
    }),
  );
  return (
    <svg
      viewBox="0 0 360 250"
      className={`text-ink ${className}`}
      aria-hidden="true"
    >
      <path
        className="fill-soft"
        d="M58 70c26-44 98-58 150-50 58 9 116 34 128 86 12 50-22 104-80 122-62 19-150 16-198-20C14 178 32 114 58 70Z"
      />
      <g transform="rotate(-3 180 125)">
        <rect
          x="86"
          y="40"
          width="188"
          height="168"
          rx="14"
          className="fill-paper"
          stroke="currentColor"
          strokeWidth="2.6"
        />
        <g stroke="currentColor" strokeOpacity=".08" strokeWidth="1">
          {Array.from({ length: 12 }, (_, i) => (
            <path
              key={`v${i}`}
              d={`M${x0 + i * s} ${y0 - 6}V${y0 + 9 * s + 6}`}
            />
          ))}
          {Array.from({ length: 10 }, (_, i) => (
            <path
              key={`h${i}`}
              d={`M${x0 - 6} ${y0 + i * s}H${x0 + 11 * s + 6}`}
            />
          ))}
        </g>
        {cells.map((c, i) =>
          c.on ? (
            <rect
              key={i}
              x={x0 + c.x * s}
              y={y0 + c.y * s}
              width={s}
              height={s}
              fill={c.tone}
            />
          ) : (
            <rect
              key={i}
              x={x0 + c.x * s + 4.5}
              y={y0 + c.y * s + 4.5}
              width={5}
              height={5}
              rx="1"
              fill={c.tone}
              opacity=".55"
            />
          ),
        )}
        <rect
          x={x0 + 9 * s}
          y={y0 + 5 * s}
          width={s}
          height={s}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          className="tb-twinkle"
        />
      </g>
      {/* a hand placing a pixel */}
      <g className="tb-sway" style={{ transformOrigin: "300px 180px" }}>
        <rect
          x="262"
          y="150"
          width="22"
          height="22"
          rx="3"
          fill="#3690ea"
          stroke="currentColor"
          strokeWidth="2.4"
          transform="rotate(12 273 161)"
        />
        <path
          d="M300 236c-6-18-4-34 4-46l10-16c3-5 10-4 11 2l-4 18 18-6c6-2 10 5 6 10l-10 12c-6 8-10 16-12 26"
          className="fill-paper"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      <g fill="#ffd635" stroke="currentColor" strokeWidth="2">
        <rect
          x="52"
          y="160"
          width="16"
          height="16"
          rx="2"
          transform="rotate(-10 60 168)"
        />
      </g>
      <rect
        x="66"
        y="128"
        width="12"
        height="12"
        rx="2"
        fill="#7eed56"
        stroke="currentColor"
        strokeWidth="2"
        transform="rotate(8 72 134)"
      />
    </svg>
  );
}
