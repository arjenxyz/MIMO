/*
 * Pictures for Türkiye's national days, in the same pen-and-marker style as MIMO's other pictures:
 * a soft shape behind, 2.5 px ink lines, paper, blue, yellow and green. Only the flag is its own red.
 * All drawn here; no outside pictures.
 */

const RED = "#E30A17";
const pen = { fill: "none", stroke: "currentColor", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const line = { stroke: "currentColor", strokeWidth: 2.5, strokeLinejoin: "round" } as const;

type P = { year: number; years: number | null };

function Blob({ d = 0 }: { d?: number }) {
  const shapes = [
    "M60 70c30-46 110-60 170-52 66 9 132 30 146 82 12 46-24 84-90 96-72 13-172 10-222-24C24 148 34 108 60 70Z",
    "M40 92c12-52 92-76 166-72 78 4 156 26 164 84 8 50-54 80-134 86-86 7-176-4-192-48-6-18-8-34-4-50Z",
    "M76 46c44-30 148-32 208-8 54 22 92 62 76 104-16 40-92 52-166 50-78-2-146-22-160-62-10-32 8-62 42-84Z",
  ];
  return <path className="fill-soft" d={shapes[d % shapes.length]} />;
}

function Spark({ x, y, r = 7, className = "fill-co", delay = 0 }: { x: number; y: number; r?: number; className?: string; delay?: number }) {
  const k = r * 0.28;
  return (
    <path
      className={`sc-twinkle ${className}`}
      style={{ animationDelay: `${delay}ms`, transformOrigin: `${x}px ${y}px` }}
      d={`M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z`}
    />
  );
}

/** The flag on a pole. `half` lowers it to half-mast. */
function PoleFlag({ x, y, h = 70, w = 42, half = false, wave = true }: { x: number; y: number; h?: number; w?: number; half?: boolean; wave?: boolean }) {
  const fh = w * (2 / 3);
  const fy = half ? y + h * 0.4 : y;
  return (
    <g>
      <path {...pen} d={`M${x} ${y - 2}V${y + h}`} />
      <circle cx={x} cy={y - 5} r="3" className="fill-hl" {...line} strokeWidth={1.8} />
      <g className={wave ? "sc-flag" : undefined} style={{ transformOrigin: `${x}px ${fy + fh / 2}px` }}>
        <svg x={x} y={fy} width={w} height={fh} viewBox="0 0 1200 800" overflow="visible">
          <path d="M0 0Q600-50 1200 0V800Q600 750 0 800Z" fill={RED} stroke="currentColor" strokeWidth={2.5 * (1200 / w)} strokeLinejoin="round" />
          <circle cx="425" cy="400" r="200" fill="#fff" />
          <circle cx="475" cy="400" r="160" fill={RED} />
          <path fill="#fff" d="M583.334 400l180.901 58.779-111.804-153.885v190.212l111.804-153.885z" />
        </svg>
      </g>
    </g>
  );
}

/** A firework that opens, fades and comes back. */
function Burst({ x, y, r = 24, className = "stroke-co", delay = 0, n = 10 }: { x: number; y: number; r?: number; className?: string; delay?: number; n?: number }) {
  return (
    <g className="sc-burst" style={{ transformOrigin: `${x}px ${y}px`, animationDelay: `${delay}ms` }}>
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        return (
          <line
            key={i}
            className={className}
            x1={x + Math.cos(a) * r * 0.4}
            y1={y + Math.sin(a) * r * 0.4}
            x2={x + Math.cos(a) * r}
            y2={y + Math.sin(a) * r}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        );
      })}
    </g>
  );
}

function Waves({ y, slow = false, x0 = -40, n = 12 }: { y: number; slow?: boolean; x0?: number; n?: number }) {
  const d = "q10-5 20 0t20 0".repeat(n);
  return (
    <g className={slow ? "sc-wave-slow" : "sc-wave"}>
      <path className="stroke-co" fill="none" strokeWidth="2.5" strokeLinecap="round" d={`M${x0} ${y}${d}`} />
    </g>
  );
}

function Kid({ x, y, shirt, delay = 0 }: { x: number; y: number; shirt: string; delay?: number }) {
  return (
    <g className="sc-hop" style={{ animationDelay: `${delay}ms` }}>
      <path {...pen} d={`M${x - 5} ${y + 30}l-2 15M${x + 5} ${y + 30}l2 15M${x - 5} ${y + 15}l-10-13M${x + 5} ${y + 15}l10-13`} />
      <path className={shirt} {...line} d={`M${x - 10} ${y + 31}L${x} ${y + 10}L${x + 10} ${y + 31}Z`} />
      <circle cx={x} cy={y + 2} r="8" className="fill-paper" {...line} />
      <path {...pen} strokeWidth={1.8} d={`M${x - 3} ${y + 4}q3 3 6 0`} />
    </g>
  );
}

function Kite({ x, y, fill, delay = 0, len = 64 }: { x: number; y: number; fill: string; delay?: number; len?: number }) {
  return (
    <g className="sc-sway" style={{ transformOrigin: `${x}px ${y + len}px`, animationDelay: `${delay}ms` }}>
      <path {...pen} strokeWidth={1.6} strokeDasharray="3 4" d={`M${x} ${y + 18}q-12 ${len / 3} 5 ${len / 1.7}t-2 ${len / 2.6}`} />
      <path className={fill} {...line} d={`M${x} ${y - 16}L${x + 13} ${y}L${x} ${y + 18}L${x - 13} ${y}Z`} />
      <path {...pen} strokeWidth={1.4} d={`M${x} ${y - 16}V${y + 18}M${x - 13} ${y}H${x + 13}`} />
    </g>
  );
}

function Flower({ x, y, s = 1, delay = 0 }: { x: number; y: number; s?: number; delay?: number }) {
  return (
    <g className="sc-sway" style={{ transformOrigin: `${x}px ${y + 52 * s}px`, animationDelay: `${delay}ms` }}>
      <path className="stroke-ok" fill="none" strokeWidth="2.5" strokeLinecap="round" d={`M${x} ${y + 8 * s}Q${x + 4 * s} ${y + 30 * s} ${x} ${y + 52 * s}M${x + 1} ${y + 30 * s}q${10 * s} ${-4 * s} ${14 * s} ${-12 * s}`} />
      <path
        transform={`translate(${x} ${y}) scale(${s})`}
        d="M0-13c3 4 7 2 9 6 2 3-2 6 1 9s-2 7-5 8-6 6-8 6-4-3-7-6-7-5-4-8-1-6 1-9c2-4 6-2 9-6Z"
        className="fill-bad"
        stroke="currentColor"
        strokeWidth={2.5 / s}
        strokeLinejoin="round"
      />
    </g>
  );
}

function Bunting({ x = 20, w = 360, n = 11 }: { x?: number; w?: number; n?: number }) {
  const step = w / n;
  return (
    <g className="sc-bob">
      <path {...pen} strokeWidth={1.8} d={`M${x} 14Q${x + w / 2} 34 ${x + w} 14`} />
      {Array.from({ length: n }, (_, i) => {
        const cx = x + step * (i + 0.5);
        const t = (cx - x) / w;
        const cy = 14 + 80 * t * (1 - t) * 0.5;
        return <path key={i} className={i % 2 ? "fill-paper" : "fill-co"} {...line} strokeWidth={1.8} d={`M${cx - 8} ${cy}L${cx + 8} ${cy}L${cx} ${cy + 14}Z`} />;
      })}
    </g>
  );
}

function Sun({ x, y, r = 20, spin = true }: { x: number; y: number; r?: number; spin?: boolean }) {
  return (
    <g>
      <g className={spin ? "sc-spin" : undefined} style={{ transformOrigin: `${x}px ${y}px` }}>
        <path
          {...pen}
          d={Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2;
            return `M${x + Math.cos(a) * (r + 7)} ${y + Math.sin(a) * (r + 7)}L${x + Math.cos(a) * (r + 14)} ${y + Math.sin(a) * (r + 14)}`;
          }).join("")}
        />
      </g>
      <circle cx={x} cy={y} r={r} className="fill-hl" {...line} />
    </g>
  );
}

function Moon({ x, y }: { x: number; y: number }) {
  return <path className="fill-hl" {...line} d={`M${x} ${y - 22}a24 24 0 1 0 20 36 19 19 0 0 1-20-36Z`} />;
}

/* ——— The eleven days ——— */

function NewYear({ year }: P) {
  return (
    <>
      <Blob />
      <Moon x={336} y={48} />
      <Spark x={60} y={40} r={6} className="fill-hl" />
      <Spark x={300} y={96} r={5} className="fill-co" delay={700} />
      <Burst x={92} y={66} r={26} className="stroke-co" />
      <Burst x={250} y={48} r={22} className="stroke-hl" delay={800} n={12} />
      <Burst x={160} y={36} r={16} className="stroke-bad" delay={1500} n={8} />
      <text x="200" y="132" textAnchor="middle" className="sc-pop fill-ink font-serif" fontSize="48" fontWeight="700">
        {year}
      </text>
      <path className="scribble-draw stroke-co" pathLength={1} fill="none" strokeWidth="2.6" strokeLinecap="round" d="M140 146q30 8 60 0t60 0" />
      <path {...pen} d="M30 176h340" />
      {[70, 330].map((x) => (
        <g key={x}>
          <path className="fill-paper" {...line} d={`M${x - 16} 176V158L${x} 144L${x + 16} 158V176Z`} />
          <rect x={x - 5} y={160} width="10" height="9" className="fill-hl sc-twinkle" {...line} strokeWidth={1.8} />
        </g>
      ))}
    </>
  );
}

function IstiklalMarsi() {
  return (
    <>
      <Blob d={1} />
      <g transform="rotate(-2 200 100)">
        <path className="fill-paper" {...line} d="M64 40h272v124H64Z" />
        <path {...pen} className="stroke-line" d="M80 104h240M80 134h240" />
        <text x="200" y="66" textAnchor="middle" fontSize="11" className="fill-mute" letterSpacing="2">
          İSTİKLAL MARŞI
        </text>
        <clipPath id="sc-write-clip">
          <rect x="70" y="72" width="264" height="70" className="sc-write" />
        </clipPath>
        <g clipPath="url(#sc-write-clip)" className="fill-ink font-serif" fontStyle="italic">
          <text x="200" y="98" textAnchor="middle" fontSize="13">
            Korkma, sönmez bu şafaklarda yüzen al sancak;
          </text>
          <text x="200" y="128" textAnchor="middle" fontSize="13">
            Sönmeden yurdumun üstünde tüten en son ocak.
          </text>
        </g>
        <text x="320" y="154" textAnchor="end" fontSize="10" className="fill-mute">
          Mehmet Akif Ersoy
        </text>
      </g>
      <g className="sc-quill">
        <path className="fill-paper" {...line} d="M346 150L384 98Q378 124 350 152Z" />
        <path {...pen} d="M346 150l-6 10" />
      </g>
      <PoleFlag x={36} y={30} h={140} w={30} wave={false} />
    </>
  );
}

function Canakkale() {
  return (
    <>
      <Blob d={2} />
      <circle cx="214" cy="46" r="14" className="fill-hl" {...line} />
      <path className="fill-paper" {...line} d="M30 180V100Q70 82 110 96T164 128L170 180Z" />
      <path className="fill-paper" {...line} d="M370 180V92Q336 76 300 90T240 128L232 180Z" />
      <Waves y={150} slow x0={150} n={3} />
      <Waves y={168} x0={160} n={2} />
      {/* A small minelayer, like the Nusret. */}
      <g className="sc-bob">
        <path className="fill-co" {...line} d="M176 140H224L218 150H182Z" />
        <path className="fill-paper" {...line} strokeWidth={2} d="M190 130h16v10h-16Z" />
        <path {...pen} strokeWidth={2} d="M198 116v14" />
      </g>
      <PoleFlag x={300} y={40} h={52} w={30} />
      {[
        [52, 136, 0],
        [80, 146, 400],
        [110, 140, 800],
      ].map(([x, y, d]) => (
        <Flower key={x} x={x} y={y} s={0.6} delay={d} />
      ))}
      <path {...pen} d="M20 180h360" />
    </>
  );
}

function Children() {
  return (
    <>
      <Blob />
      <Bunting />
      <Sun x={340} y={70} r={13} />
      <Kite x={106} y={64} fill="fill-bad" />
      <Kite x={196} y={56} fill="fill-hl" delay={600} len={70} />
      <Kite x={280} y={70} fill="fill-paper" delay={1200} />
      <Kid x={110} y={126} shirt="fill-bad" />
      <Kid x={150} y={130} shirt="fill-paper" delay={200} />
      <Kid x={246} y={130} shirt="fill-co" delay={400} />
      <Kid x={286} y={126} shirt="fill-hl" delay={600} />
      {/* The first Grand National Assembly building, small, at the back. */}
      <g transform="translate(176 140)">
        <path className="fill-paper" {...line} d="M0 34V14L24 2L48 14V34Z" />
        <path {...pen} strokeWidth={2} d="M18 34V22h12v12M6 18h7v7H6ZM35 18h7v7h-7Z" />
      </g>
      <path {...pen} d="M20 176h360" />
    </>
  );
}

function Labour() {
  return (
    <>
      <Blob d={1} />
      <Bunting />
      <Sun x={200} y={74} r={22} />
      <Spark x={90} y={70} r={6} className="fill-co" />
      <Spark x={316} y={64} r={5} className="fill-hl" delay={600} />
      {[70, 110, 150, 250, 290, 330].map((x, i) => (
        <Flower key={x} x={x} y={114 + (i % 2) * 12} s={0.9} delay={i * 260} />
      ))}
      <path {...pen} d="M30 176h340" />
    </>
  );
}

function Samsun() {
  return (
    <>
      <Blob d={2} />
      <g className="sc-rise">
        <circle cx="300" cy="104" r="28" className="fill-hl" {...line} />
      </g>
      <path className="fill-paper" {...line} d="M262 128Q300 104 336 116T380 112V132H262Z" />
      <text x="330" y="150" textAnchor="middle" className="fill-ink font-hand" fontSize="16">
        Samsun
      </text>
      <Waves y={154} x0={20} n={9} />
      <Waves y={172} slow x0={40} n={8} />
      <g className="sc-sail">
        {/* A small steamer heading for Samsun. */}
        <path className="fill-ink" {...line} d="M44 140H150L140 154H56Z" />
        <path className="fill-paper" {...line} strokeWidth={2} d="M62 128h68v12H62Z" />
        <path className="fill-co" {...line} strokeWidth={2} d="M88 106h12v22H88Z" />
        <path {...pen} strokeWidth={2} d="M66 98v30M128 100v28" />
        <svg x="128" y="100" width="18" height="12" viewBox="0 0 1200 800">
          <rect width="1200" height="800" fill={RED} />
          <circle cx="425" cy="400" r="200" fill="#fff" />
          <circle cx="475" cy="400" r="160" fill={RED} />
          <path fill="#fff" d="M583.334 400l180.901 58.779-111.804-153.885v190.212l111.804-153.885z" />
        </svg>
        {[0, 700, 1400].map((d) => (
          <circle key={d} cx="94" cy="98" r="6" className="fill-paper sc-smoke" {...line} strokeWidth={1.8} style={{ animationDelay: `${d}ms` }} />
        ))}
      </g>
    </>
  );
}

function Democracy() {
  return (
    <>
      <Blob />
      <Moon x={330} y={50} />
      <Spark x={70} y={44} r={6} className="fill-hl" />
      <Spark x={250} y={34} r={5} className="fill-co" delay={900} />
      {/* A bridge over the strait, with flags. */}
      <path {...pen} d="M96 56v92M304 56v92M30 128h340" />
      <path {...pen} strokeWidth={2} d="M30 98Q64 128 96 58Q200 150 304 58Q336 128 370 98" />
      {Array.from({ length: 9 }, (_, i) => 60 + i * 35).map((x, i) => (
        <rect key={x} x={x - 5} y="114" width="10" height="7" fill={RED} className="sc-twinkle-slow" style={{ animationDelay: `${i * 400}ms` }} />
      ))}
      <Waves y={160} slow x0={20} n={9} />
    </>
  );
}

function Victory() {
  return (
    <>
      <Blob d={1} />
      <g className="sc-rise">
        <Sun x={130} y={92} r={22} spin={false} />
      </g>
      <path className="fill-paper" {...line} d="M24 178V140Q80 116 140 134T250 124Q300 82 340 100T376 140V178Z" />
      <path {...pen} className="stroke-line" d="M60 160q30-8 60 0M200 156q24-6 48 0" />
      <PoleFlag x={304} y={40} h={52} w={44} />
      <text x="200" y="196" textAnchor="middle" className="fill-ink font-hand" fontSize="15">
        Dumlupınar
      </text>
    </>
  );
}

function Republic({ years }: P) {
  return (
    <>
      <Blob d={2} />
      <Burst x={86} y={58} r={26} className="stroke-co" />
      <Burst x={314} y={54} r={28} className="stroke-bad" delay={700} n={12} />
      <Burst x={200} y={30} r={16} className="stroke-hl" delay={1400} n={8} />
      <Burst x={250} y={80} r={14} className="stroke-co" delay={2000} n={8} />
      <text x="200" y="120" textAnchor="middle" className="sc-pop fill-ink font-serif" fontSize="54" fontWeight="700">
        {years ?? ""}
      </text>
      <text x="200" y="142" textAnchor="middle" fontSize="11" className="fill-mute" letterSpacing="3">
        YEARS · REPUBLIC
      </text>
      <PoleFlag x={44} y={100} h={70} w={40} />
      <PoleFlag x={316} y={100} h={70} w={40} />
      <path {...pen} d="M24 172h352" />
    </>
  );
}

function Remembrance() {
  return (
    <>
      <Blob />
      {/* Anıtkabir, as a quiet outline. */}
      <g className="sc-fade">
        <path className="fill-paper" {...line} d="M70 170H330L320 160H80Z" />
        <path className="fill-paper" {...line} d="M94 160H306V150H94Z" />
        <path className="fill-paper" {...line} d="M120 150V94H280V150" />
        <path className="fill-paper" {...line} d="M112 94H288V82H112Z" />
        <path {...pen} d={Array.from({ length: 9 }, (_, i) => `M${132 + i * 17} 98V146`).join("")} />
      </g>
      <PoleFlag x={48} y={34} h={136} w={36} half wave={false} />
      <text x="200" y="192" textAnchor="middle" fontSize="11" className="fill-mute" letterSpacing="2">
        10 NOVEMBER 1938
      </text>
    </>
  );
}

function Teachers() {
  return (
    <>
      <Blob d={1} />
      <path className="fill-ink" {...line} d="M56 28h288v112H56Z" />
      <clipPath id="sc-chalk-clip">
        <rect x="62" y="40" width="276" height="92" className="sc-write" />
      </clipPath>
      <g clipPath="url(#sc-chalk-clip)" className="fill-paper font-hand">
        <text x="200" y="78" textAnchor="middle" fontSize="28">
          Thank you,
        </text>
        <text x="200" y="112" textAnchor="middle" fontSize="28">
          teacher!
        </text>
      </g>
      <Spark x={312} y={56} r={6} className="fill-hl" delay={2600} />
      <path {...pen} d="M30 166h340" />
      <g className="sc-hop">
        <circle cx="110" cy="152" r="13" className="fill-bad" {...line} />
        <path {...pen} strokeWidth={2} d="M110 139q2-6 0-10" />
        <path className="fill-ok" {...line} strokeWidth={1.8} d="M111 134q8-6 12 0q-6 4-12 0Z" />
      </g>
      <g transform="rotate(-10 290 156)">
        <path className="fill-hl" {...line} d="M244 150h70v11h-70Z" />
        <path className="fill-paper" {...line} d="M314 150l14 5.5-14 5.5Z" />
      </g>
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

/** The day's picture, 2:1. */
export function DayScene({ id, year, years, label, className = "" }: { id: string; year: number; years: number | null; label: string; className?: string }) {
  const Scene = SCENES[id];
  if (!Scene) return null;
  return (
    <svg viewBox="0 0 400 200" className={`day-scene block h-auto w-full text-ink ${className}`} role="img" aria-label={label}>
      <Scene year={year} years={years} />
    </svg>
  );
}
