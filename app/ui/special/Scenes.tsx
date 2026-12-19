/* Hand-drawn scenes for Türkiye's national days. All drawn here, in MIMO's pen style; no outside pictures. */

const INK = "#1b1d27";
const RED = "#E30A17";
const HL = "#e8fb5a";
const CO = "#2b44d6";

type P = { year: number; years: number | null };

/** The flag on a pole. `half` lowers it to half-mast. */
function PoleFlag({ x, y, h = 70, w = 42, half = false, wave = true }: { x: number; y: number; h?: number; w?: number; half?: boolean; wave?: boolean }) {
  const fy = half ? y + h * 0.42 : y;
  const fh = w * (2 / 3);
  return (
    <g>
      <line x1={x} y1={y - 4} x2={x} y2={y + h} stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
      <circle cx={x} cy={y - 5} r="2.6" fill={HL} stroke={INK} strokeWidth="1.4" />
      <g className={wave ? "sc-flag" : undefined} style={{ transformOrigin: `${x}px ${fy + fh / 2}px` }}>
        <svg x={x} y={fy} width={w} height={fh} viewBox="0 0 1200 800" overflow="visible">
          <path d="M0 0 Q600 -40 1200 0 V800 Q600 760 0 800Z" fill={RED} stroke={INK} strokeWidth="44" strokeLinejoin="round" />
          <circle cx="425" cy="400" r="200" fill="#fff" />
          <circle cx="475" cy="400" r="160" fill={RED} />
          <path fill="#fff" d="M583.334 400l180.901 58.779-111.804-153.885v190.212l111.804-153.885z" />
        </svg>
      </g>
    </g>
  );
}

/** A firework burst that opens and fades, again and again. */
function Burst({ x, y, r = 26, color = HL, delay = 0, n = 12 }: { x: number; y: number; r?: number; color?: string; delay?: number; n?: number }) {
  return (
    <g className="sc-burst" style={{ transformOrigin: `${x}px ${y}px`, animationDelay: `${delay}ms` }}>
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        return (
          <line
            key={i}
            x1={x + Math.cos(a) * r * 0.35}
            y1={y + Math.sin(a) * r * 0.35}
            x2={x + Math.cos(a) * r}
            y2={y + Math.sin(a) * r}
            stroke={color}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        );
      })}
      <circle cx={x} cy={y} r="2.4" fill={color} />
    </g>
  );
}

function Stars({ pts, color = "#fff" }: { pts: [number, number, number][]; color?: string }) {
  return (
    <>
      {pts.map(([x, y, d], i) => (
        <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 1.8 : 1.2} fill={color} className="sc-twinkle" style={{ animationDelay: `${d}ms` }} />
      ))}
    </>
  );
}

function Waves({ y, color = "#fff", opacity = 0.7, slow = false }: { y: number; color?: string; opacity?: number; slow?: boolean }) {
  const d = "q 10 -5 20 0 t 20 0 ".repeat(12).trim();
  return (
    <g className={slow ? "sc-wave-slow" : "sc-wave"} opacity={opacity}>
      <path d={`M -40 ${y} ${d}`} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
      <path d={`M -20 ${y + 12} ${d}`} fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
    </g>
  );
}

function Kid({ x, y, shirt, delay = 0, arms = "up" }: { x: number; y: number; shirt: string; delay?: number; arms?: "up" | "out" }) {
  return (
    <g className="sc-hop" style={{ animationDelay: `${delay}ms` }}>
      <line x1={x - 5} y1={y + 30} x2={x - 7} y2={y + 46} stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
      <line x1={x + 5} y1={y + 30} x2={x + 7} y2={y + 46} stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
      <path d={`M ${x - 10} ${y + 31} L ${x} ${y + 10} L ${x + 10} ${y + 31} Z`} fill={shirt} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      {arms === "up" ? (
        <path d={`M ${x - 5} ${y + 15} L ${x - 15} ${y + 2} M ${x + 5} ${y + 15} L ${x + 15} ${y + 2}`} stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      ) : (
        <path d={`M ${x - 5} ${y + 17} L ${x - 17} ${y + 22} M ${x + 5} ${y + 17} L ${x + 17} ${y + 22}`} stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      )}
      <circle cx={x} cy={y + 2} r="8" fill="#ffe2c6" stroke={INK} strokeWidth="2" />
      <path d={`M ${x - 3} ${y + 4} q 3 3 6 0`} fill="none" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
    </g>
  );
}

function Kite({ x, y, color, delay = 0, len = 70 }: { x: number; y: number; color: string; delay?: number; len?: number }) {
  return (
    <g className="sc-sway" style={{ transformOrigin: `${x}px ${y + len}px`, animationDelay: `${delay}ms` }}>
      <path d={`M ${x} ${y + 18} q -14 ${len / 3} 6 ${len / 1.6} t -2 ${len / 2.4}`} fill="none" stroke={INK} strokeWidth="1.2" strokeDasharray="3 3" />
      <path d={`M ${x} ${y - 16} L ${x + 13} ${y} L ${x} ${y + 18} L ${x - 13} ${y} Z`} fill={color} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d={`M ${x} ${y - 16} V ${y + 18} M ${x - 13} ${y} H ${x + 13}`} stroke={INK} strokeWidth="1" opacity="0.6" />
      <path d={`M ${x - 2} ${y + 26} l 4 3 l -4 3 M ${x + 2} ${y + 36} l -4 3 l 4 3`} stroke={RED} strokeWidth="2" fill="none" strokeLinecap="round" />
    </g>
  );
}

function Carnation({ x, y, s = 1, delay = 0 }: { x: number; y: number; s?: number; delay?: number }) {
  return (
    <g className="sc-sway" style={{ transformOrigin: `${x}px ${y + 60 * s}px`, animationDelay: `${delay}ms` }}>
      <path d={`M ${x} ${y + 8 * s} Q ${x + 4 * s} ${y + 34 * s} ${x} ${y + 60 * s}`} fill="none" stroke="#2f7d4f" strokeWidth={2.4} strokeLinecap="round" />
      <path d={`M ${x + 1} ${y + 34 * s} q ${12 * s} ${-6 * s} ${16 * s} ${-14 * s}`} fill="none" stroke="#2f7d4f" strokeWidth={2} strokeLinecap="round" />
      <path
        transform={`translate(${x} ${y}) scale(${s})`}
        d="M0 -14c3 4 7 2 9 6 2 3-2 6 1 9s-2 7-5 8-6 6-8 6-4-3-7-6-7-5-4-8-1-6 1-9c2-4 6-2 9-6Z"
        fill={RED}
        stroke={INK}
        strokeWidth={2 / s}
        strokeLinejoin="round"
      />
      <path transform={`translate(${x} ${y}) scale(${s})`} d="M-6 -2q6 4 12 0M-4 4q4 3 8 0" fill="none" stroke="#a5050f" strokeWidth={1.4 / s} strokeLinecap="round" />
    </g>
  );
}

function Bunting({ y = 0, n = 13, w = 400 }: { y?: number; n?: number; w?: number }) {
  const step = w / n;
  return (
    <g className="sc-bunting">
      <path d={`M 0 ${y + 6} Q ${w / 2} ${y + 26} ${w} ${y + 6}`} fill="none" stroke={INK} strokeWidth="1.6" />
      {Array.from({ length: n }, (_, i) => {
        const cx = step * (i + 0.5);
        const t = cx / w;
        const cy = y + 6 + 4 * 20 * t * (1 - t);
        return <path key={i} d={`M ${cx - 9} ${cy} L ${cx + 9} ${cy} L ${cx} ${cy + 16} Z`} fill={i % 2 ? "#fff" : RED} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />;
      })}
    </g>
  );
}

function Bird({ x, y, delay = 0 }: { x: number; y: number; delay?: number }) {
  return (
    <path
      className="sc-bird"
      style={{ animationDelay: `${delay}ms` }}
      d={`M ${x - 8} ${y} q 4 -5 8 0 q 4 -5 8 0`}
      fill="none"
      stroke={INK}
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  );
}

function Sun({ x, y, r = 20, spin = true }: { x: number; y: number; r?: number; spin?: boolean }) {
  return (
    <g>
      <g className={spin ? "sc-spin" : undefined} style={{ transformOrigin: `${x}px ${y}px` }}>
        {Array.from({ length: 10 }, (_, i) => {
          const a = (i / 10) * Math.PI * 2;
          return (
            <line
              key={i}
              x1={x + Math.cos(a) * (r + 6)}
              y1={y + Math.sin(a) * (r + 6)}
              x2={x + Math.cos(a) * (r + 14)}
              y2={y + Math.sin(a) * (r + 14)}
              stroke={INK}
              strokeWidth="2"
              strokeLinecap="round"
            />
          );
        })}
      </g>
      <circle cx={x} cy={y} r={r} fill={HL} stroke={INK} strokeWidth="2.2" />
    </g>
  );
}

/* ——— The eleven days ——— */

function NewYear({ year }: P) {
  return (
    <>
      <rect width="400" height="200" fill="#1f2a6b" />
      <Stars pts={[[30, 30, 0], [70, 18, 600], [130, 40, 300], [180, 14, 900], [250, 30, 200], [330, 20, 700], [370, 44, 400], [210, 52, 1100]]} />
      <Burst x={90} y={62} r={30} color={HL} />
      <Burst x={310} y={56} r={34} color="#ff6b75" delay={700} n={14} />
      <Burst x={205} y={40} r={22} color="#fff" delay={1400} />
      <text x="200" y="128" textAnchor="middle" className="sc-pop font-serif" fontSize="46" fontWeight="700" fill="#fff">
        {year}
      </text>
      <path d="M0 200 V168 Q60 150 120 166 T240 160 T400 166 V200Z" fill="#fff" stroke={INK} strokeWidth="2" />
      {[60, 150, 300].map((x) => (
        <g key={x}>
          <path d={`M ${x - 14} 172 V 156 L ${x} 144 L ${x + 14} 156 V 172Z`} fill="#f4efe6" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <rect x={x - 5} y={157} width="10" height="9" fill={HL} stroke={INK} strokeWidth="1.4" className="sc-twinkle" />
        </g>
      ))}
      {Array.from({ length: 16 }, (_, i) => (
        <circle key={i} cx={(i * 29) % 400} cy={-6} r={i % 2 ? 1.6 : 2.2} fill="#fff" className="sc-snow" style={{ animationDelay: `${(i * 330) % 4000}ms`, animationDuration: `${4200 + (i % 5) * 700}ms` }} />
      ))}
    </>
  );
}

function IstiklalMarsi() {
  return (
    <>
      <rect width="400" height="200" fill="#f6f1e4" />
      <g transform="rotate(-2 200 100)">
        <rect x="46" y="34" width="308" height="132" rx="6" fill="#fffdf6" stroke={INK} strokeWidth="2.2" />
        {[78, 108, 138].map((y) => (
          <line key={y} x1="64" y1={y + 6} x2="336" y2={y + 6} stroke="#d9d3c3" strokeWidth="1" />
        ))}
        <text x="200" y="60" textAnchor="middle" fontSize="11" fill="#7a7568" letterSpacing="2">
          İSTİKLAL MARŞI
        </text>
        <clipPath id="sc-write-clip">
          <rect x="60" y="66" width="280" height="80" className="sc-write" />
        </clipPath>
        <g clipPath="url(#sc-write-clip)" className="font-serif" fill={INK} fontStyle="italic">
          <text x="200" y="98" textAnchor="middle" fontSize="13.5">
            Korkma, sönmez bu şafaklarda yüzen al sancak;
          </text>
          <text x="200" y="128" textAnchor="middle" fontSize="13.5">
            Sönmeden yurdumun üstünde tüten en son ocak.
          </text>
        </g>
        <text x="336" y="156" textAnchor="end" fontSize="11" fill="#7a7568">
          Mehmet Akif Ersoy
        </text>
      </g>
      <g className="sc-quill">
        <path d="M352 150 L 392 96 Q 384 120 356 152 Z" fill="#fff" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        <path d="M352 150 l -6 10" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      </g>
      <PoleFlag x={22} y={24} h={150} w={30} wave={false} />
    </>
  );
}

function Canakkale() {
  return (
    <>
      <rect width="400" height="200" fill="#e9edf5" />
      <circle cx="214" cy="44" r="16" fill="#f3e6c8" stroke={INK} strokeWidth="1.8" />
      <rect y="122" width="400" height="78" fill="#8fa6c9" />
      <Waves y={140} slow />
      <Waves y={168} opacity={0.5} slow />
      <path d="M0 200 V96 Q40 78 84 92 T150 120 L162 200Z" fill="#b9c4a6" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M400 200 V88 Q360 70 318 86 T250 124 L238 200Z" fill="#c9cfb5" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      {/* A small minelayer, like the Nusret. */}
      <g className="sc-bob">
        <path d="M168 150 H 238 L 230 160 H 176 Z" fill="#5a6273" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        <rect x="190" y="138" width="22" height="12" fill="#7a8396" stroke={INK} strokeWidth="1.8" />
        <rect x="214" y="132" width="6" height="18" fill="#5a6273" stroke={INK} strokeWidth="1.6" />
        <line x1="200" y1="120" x2="200" y2="138" stroke={INK} strokeWidth="1.6" />
      </g>
      <PoleFlag x={300} y={36} h={52} w={30} wave />
      {[[30, 150, 0], [56, 162, 400], [88, 152, 800], [118, 168, 200]].map(([x, y, d]) => (
        <Carnation key={x} x={x} y={y} s={0.6} delay={d} />
      ))}
    </>
  );
}

function Children() {
  return (
    <>
      <rect width="400" height="200" fill="#dceefe" />
      <Sun x={330} y={70} r={15} />
      <g className="sc-cloud">
        <path d="M40 62 q 4 -16 22 -12 q 8 -14 26 -4 q 18 -2 16 14 z" fill="#fff" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      </g>
      <Bunting y={0} />
      <Kite x={110} y={56} color={RED} />
      <Kite x={200} y={44} color={HL} delay={600} len={80} />
      <Kite x={278} y={64} color="#fff" delay={1200} />
      <path d="M0 200 V166 Q100 150 200 162 T400 158 V200Z" fill="#9fd08b" stroke={INK} strokeWidth="2.2" />
      <Kid x={120} y={118} shirt={RED} />
      <Kid x={160} y={122} shirt="#fff" delay={200} />
      <Kid x={240} y={122} shirt={CO} delay={400} />
      <Kid x={280} y={118} shirt={HL} delay={600} />
      {/* The first Grand National Assembly, small, at the back. */}
      <g transform="translate(176 128)">
        <path d="M0 34 V14 L24 2 L48 14 V34Z" fill="#f3d9b8" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        <path d="M18 34 V22 h12 V34" fill="none" stroke={INK} strokeWidth="1.6" />
        <rect x="5" y="18" width="7" height="8" fill="#fff" stroke={INK} strokeWidth="1.2" />
        <rect x="36" y="18" width="7" height="8" fill="#fff" stroke={INK} strokeWidth="1.2" />
      </g>
    </>
  );
}

function Labour() {
  return (
    <>
      <rect width="400" height="200" fill="#fdf1e2" />
      <Sun x={200} y={64} r={24} />
      <Bunting y={0} n={11} />
      <Bird x={80} y={60} />
      <Bird x={108} y={46} delay={500} />
      <Bird x={300} y={54} delay={900} />
      <path d="M0 200 V170 Q200 150 400 170 V200Z" fill="#e7d3b4" stroke={INK} strokeWidth="2.2" />
      {[60, 100, 140, 180, 220, 260, 300, 340].map((x, i) => (
        <Carnation key={x} x={x} y={112 + (i % 2) * 14} s={0.9 + (i % 3) * 0.08} delay={i * 220} />
      ))}
    </>
  );
}

function Samsun() {
  return (
    <>
      <defs>
        <linearGradient id="sc-dawn" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd9a8" />
          <stop offset="1" stopColor="#fff3df" />
        </linearGradient>
      </defs>
      <rect width="400" height="200" fill="url(#sc-dawn)" />
      <g className="sc-rise">
        <circle cx="300" cy="118" r="34" fill={HL} stroke={INK} strokeWidth="2.2" />
      </g>
      <path d="M262 132 Q300 104 340 118 T400 112 V140 H262Z" fill="#a9b98f" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <rect y="132" width="400" height="68" fill="#7fa7d6" />
      <Waves y={150} />
      <Waves y={178} opacity={0.5} />
      <Bird x={60} y={44} />
      <Bird x={90} y={30} delay={400} />
      <g className="sc-sail">
        {/* A small steamer heading for Samsun. */}
        <path d="M40 142 H 150 L 138 160 H 54 Z" fill="#2d2f3a" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        <rect x="60" y="128" width="70" height="14" fill="#f5efe2" stroke={INK} strokeWidth="1.8" />
        <rect x="88" y="104" width="12" height="24" fill="#2d2f3a" stroke={INK} strokeWidth="1.8" />
        <line x1="62" y1="96" x2="62" y2="128" stroke={INK} strokeWidth="1.8" />
        <line x1="130" y1="100" x2="130" y2="128" stroke={INK} strokeWidth="1.8" />
        <svg x="130" y="100" width="18" height="12" viewBox="0 0 1200 800" className="sc-flag-small">
          <rect width="1200" height="800" fill={RED} />
          <circle cx="425" cy="400" r="200" fill="#fff" />
          <circle cx="475" cy="400" r="160" fill={RED} />
          <path fill="#fff" d="M583.334 400l180.901 58.779-111.804-153.885v190.212l111.804-153.885z" />
        </svg>
        {[0, 700, 1400].map((d) => (
          <circle key={d} cx="94" cy="98" r="6" fill="#fff" stroke={INK} strokeWidth="1.4" className="sc-smoke" style={{ animationDelay: `${d}ms` }} />
        ))}
      </g>
      <text x="356" y="100" textAnchor="middle" className="font-hand" fontSize="17" fill={INK}>
        Samsun
      </text>
    </>
  );
}

function Democracy() {
  return (
    <>
      <rect width="400" height="200" fill="#1d2340" />
      <Stars pts={[[30, 26, 0], [80, 46, 500], [150, 20, 1000], [270, 30, 300], [340, 18, 800], [380, 54, 200]]} />
      <path d="M318 40 a 14 14 0 1 0 10 24 a 11 11 0 1 1 -10 -24Z" fill="#f2f2f2" />
      <rect y="150" width="400" height="50" fill="#27305a" />
      <Waves y={170} opacity={0.35} slow />
      {/* A bridge over the strait at night. */}
      <path d="M0 132 H 400" stroke="#cfd5ea" strokeWidth="4" />
      <path d="M100 52 V 150 M300 52 V 150" stroke="#cfd5ea" strokeWidth="5" strokeLinecap="round" />
      <path d="M0 96 Q 50 130 100 54 Q 200 150 300 54 Q 350 130 400 96" fill="none" stroke="#cfd5ea" strokeWidth="2" />
      {Array.from({ length: 19 }, (_, i) => 20 * (i + 1)).map((x) => (
        <rect key={x} x={x - 4} y="122" width="8" height="6" fill={RED} className="sc-twinkle-slow" style={{ animationDelay: `${(x * 37) % 3000}ms` }} />
      ))}
    </>
  );
}

function Victory() {
  return (
    <>
      <defs>
        <linearGradient id="sc-morning" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe7c2" />
          <stop offset="1" stopColor="#fff8ec" />
        </linearGradient>
      </defs>
      <rect width="400" height="200" fill="url(#sc-morning)" />
      <g className="sc-rise">
        <Sun x={140} y={96} r={26} spin={false} />
      </g>
      <path d="M0 200 V130 Q60 104 120 126 T250 118 T400 128 V200Z" fill="#d7c39c" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M0 200 V156 Q90 132 180 150 Q240 110 300 92 Q340 112 400 150 V200Z" fill="#b9a271" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <PoleFlag x={300} y={36} h={58} w={44} />
      <text x="300" y="186" textAnchor="middle" className="font-hand" fontSize="16" fill={INK}>
        Dumlupınar
      </text>
      <path d="M52 170 l 6 -10 l 6 10 M 72 176 l 6 -10 l 6 10" stroke="#6f5f3e" strokeWidth="1.6" fill="none" />
    </>
  );
}

function Republic({ years }: P) {
  return (
    <>
      <rect width="400" height="200" fill="#20275a" />
      <Stars pts={[[24, 20, 0], [60, 50, 700], [120, 16, 300], [290, 24, 900], [370, 40, 500]]} />
      <Burst x={70} y={60} r={30} color={RED} />
      <Burst x={330} y={58} r={32} color="#fff" delay={600} n={14} />
      <Burst x={200} y={30} r={20} color={HL} delay={1200} />
      <Burst x={140} y={44} r={16} color="#fff" delay={1800} n={10} />
      <Burst x={262} y={40} r={18} color={RED} delay={2300} n={10} />
      <text x="200" y="112" textAnchor="middle" className="sc-pop font-serif" fontSize="50" fontWeight="700" fill="#fff">
        {years ?? ""}
      </text>
      <text x="200" y="130" textAnchor="middle" fontSize="11" fill="#cfd5ea" letterSpacing="3">
        CUMHURİYET
      </text>
      <path d="M0 200 V168 H400 V200Z" fill="#141938" />
      <PoleFlag x={36} y={96} h={72} w={40} />
      <PoleFlag x={318} y={96} h={72} w={40} />
    </>
  );
}

function Remembrance() {
  return (
    <>
      <defs>
        <linearGradient id="sc-grey" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e3e6ec" />
          <stop offset="1" stopColor="#f5f6f8" />
        </linearGradient>
      </defs>
      <rect width="400" height="200" fill="url(#sc-grey)" />
      {/* Anıtkabir, as a quiet outline. */}
      <g className="sc-fade" stroke="#4a4f5c" strokeLinejoin="round">
        <path d="M60 170 H 340 L 330 160 H 70 Z" fill="#d9dce3" strokeWidth="2" />
        <path d="M86 160 H 314 V 150 H 86 Z" fill="#e6e8ee" strokeWidth="1.8" />
        <path d="M120 150 V 92 H 280 V 150" fill="#eef0f4" strokeWidth="2" />
        <path d="M112 92 H 288 V 80 H 112 Z" fill="#d9dce3" strokeWidth="2" />
        {Array.from({ length: 10 }, (_, i) => 128 + i * 16).map((x) => (
          <line key={x} x1={x} y1="96" x2={x} y2="148" strokeWidth="2.4" />
        ))}
        <path d="M60 170 V 176 H 340 V 170" fill="none" strokeWidth="1.6" />
      </g>
      <PoleFlag x={44} y={34} h={140} w={36} half wave={false} />
      <text x="200" y="194" textAnchor="middle" fontSize="11" fill="#5d6270" letterSpacing="2">
        10 KASIM 1938
      </text>
    </>
  );
}

function Teachers() {
  return (
    <>
      <rect width="400" height="200" fill="#f4ede0" />
      <rect x="40" y="22" width="320" height="128" rx="6" fill="#2f4a3a" stroke="#8a5a2b" strokeWidth="8" />
      <clipPath id="sc-chalk-clip">
        <rect x="50" y="40" width="300" height="100" className="sc-write" />
      </clipPath>
      <g clipPath="url(#sc-chalk-clip)">
        <text x="200" y="82" textAnchor="middle" className="font-hand" fontSize="30" fill="#f4f4ee">
          Teşekkürler
        </text>
        <text x="200" y="118" textAnchor="middle" className="font-hand" fontSize="30" fill="#f4f4ee">
          öğretmenim!
        </text>
      </g>
      <path d="M300 126 q 6 -8 12 0 q 6 -8 12 0 q 0 8 -12 16 q -12 -8 -12 -16Z" fill="none" stroke="#ffb3ba" strokeWidth="2" className="sc-fade" />
      <rect x="20" y="160" width="360" height="40" fill="#c9a77c" stroke={INK} strokeWidth="2" />
      <g className="sc-hop">
        <circle cx="96" cy="150" r="14" fill={RED} stroke={INK} strokeWidth="2" />
        <path d="M96 136 q 2 -6 0 -10 M 97 132 q 8 -6 12 0 q -6 4 -12 0" fill="#3a8a4e" stroke={INK} strokeWidth="1.6" />
      </g>
      <g transform="rotate(-12 300 168)">
        <rect x="250" y="162" width="80" height="10" fill={HL} stroke={INK} strokeWidth="1.8" />
        <path d="M330 162 l 14 5 l -14 5 Z" fill="#f2d4b0" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      </g>
      <rect x="140" y="150" width="20" height="4" rx="1" fill="#fff" stroke={INK} strokeWidth="1" />
    </>
  );
}

const SCENES: Record<string, (p: P) => React.ReactElement> = {
  yilbasi: NewYear,
  "12-mart": IstiklalMarsi,
  "18-mart": Canakkale,
  "23-nisan": Children,
  "1-mayis": Labour,
  "19-mayis": Samsun,
  "15-temmuz": Democracy,
  "30-agustos": Victory,
  "29-ekim": Republic,
  "10-kasim": Remembrance,
  "24-kasim": Teachers,
};

/** The day's drawing, 2:1, filling the top of its window. */
export function DayScene({ id, year, years, label }: { id: string; year: number; years: number | null; label: string }) {
  const Scene = SCENES[id];
  if (!Scene) return null;
  return (
    <svg viewBox="0 0 400 200" className="day-scene block h-auto w-full" role="img" aria-label={label}>
      <Scene year={year} years={years} />
    </svg>
  );
}
