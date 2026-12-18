/**
 * Hand-drawn pictures for the main pages, in the same pen-and-marker style as
 * the Taboo pictures. Plain SVG in the app's own colours, so they follow the
 * light and dark theme. All of them are decoration (aria-hidden).
 */

export const pen = { fill: "none", stroke: "currentColor", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const line = { stroke: "currentColor", strokeWidth: 2.5, strokeLinejoin: "round" } as const;

/** A four-point sparkle. */
export function Spark({ x, y, r = 7, className = "fill-co", delay = 0 }: { x: number; y: number; r?: number; className?: string; delay?: number }) {
  const k = r * 0.28;
  return (
    <path
      className={`tb-twinkle ${className}`}
      style={{ animationDelay: `${delay}ms` }}
      d={`M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z`}
    />
  );
}

/** The soft shape behind each big picture. */
function Blob({ d = 0 }: { d?: number }) {
  const shapes = [
    "M58 70c26-44 98-58 150-50 58 9 116 34 128 86 12 50-22 104-80 122-62 19-150 16-198-20C14 178 32 114 58 70Z",
    "M40 96c10-52 80-78 146-74 70 4 138 30 146 92 8 58-48 104-118 112-76 9-156-6-172-58-6-22-6-48-2-72Z",
    "M70 52c40-34 132-36 186-8 50 26 82 74 66 124-16 52-84 74-150 70-70-4-132-30-146-82-10-40 10-80 44-104Z",
  ];
  return <path className="fill-soft" d={shapes[d % shapes.length]} />;
}

function Svg({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 360 250" className={`text-ink ${className}`} aria-hidden="true">
      {children}
    </svg>
  );
}

/** Today: a desk with an open notebook, a mug and the sun (or the moon at night). */
export function TodayArt({ night = false, className = "" }: { night?: boolean; className?: string }) {
  return (
    <Svg className={className}>
      <Blob />
      {/* sun or moon */}
      <g transform="translate(-14 6)">
        <g className="tb-bob" style={{ animationDelay: "300ms" }}>
          {night ? (
            <>
              <path className="fill-hl" {...line} d="M300 28a30 30 0 1 0 26 44 24 24 0 0 1-26-44Z" />
              <Spark x={258} y={30} r={6} className="fill-hl" delay={200} />
              <Spark x={334} y={100} r={5} className="fill-co" delay={1100} />
            </>
          ) : (
            <>
              <circle cx="300" cy="54" r="22" className="fill-hl" {...line} />
              <g className="tb-twinkle" style={{ transformOrigin: "300px 54px" }}>
                <path {...pen} d="M300 18v-8M300 98v-8M264 54h-8M344 54h-8M274 28l-6-6M332 86l-6-6M326 28l6-6M268 86l6-6" />
              </g>
            </>
          )}
        </g>
      </g>

      {/* desk */}
      <path {...pen} d="M18 214h324" />

      {/* notebook */}
      <g transform="rotate(-4 150 160)">
        <path className="fill-paper" {...line} d="M60 120c30-8 60-6 88 6v86c-28-12-58-14-88-6Z" />
        <path className="fill-paper" {...line} d="M236 120c-30-8-60-6-88 6v86c28-12 58-14 88-6Z" />
        <path {...pen} className="stroke-line" d="M74 144c20-4 40-3 60 3M74 164c20-4 40-3 60 3M74 184c14-3 26-3 38 0" />
        <text x="192" y="160" textAnchor="middle" className="fill-ink font-serif" fontSize="24" fontWeight="700">
          hello
        </text>
        <path
          className="scribble-draw stroke-co"
          style={{ animationDelay: "600ms" }}
          pathLength={1}
          fill="none"
          strokeWidth="2.6"
          strokeLinecap="round"
          d="M166 168c8-3 16 2 26-1s18-2 26 1"
        />
        <path
          className="scribble-draw stroke-ok"
          style={{ animationDelay: "1100ms" }}
          pathLength={1}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M178 186l8 8 16-18"
        />
      </g>

      {/* pencil */}
      <g className="tb-write" style={{ transformOrigin: "266px 196px" }}>
        <g transform="rotate(32 266 170)">
          <rect x="258" y="120" width="16" height="70" rx="3" className="fill-hl" {...line} />
          <path className="fill-paper" {...line} d="M258 190l8 18 8-18Z" />
          <path className="fill-bad/40" {...line} d="M258 120v-6a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v6Z" />
        </g>
      </g>

      {/* mug */}
      <g transform="translate(-6 0)">
        <path className="fill-co/25" {...line} d="M28 160h44v40c0 8-6 14-14 14H42c-8 0-14-6-14-14Z" />
        <path {...pen} d="M72 170c12 0 12 22 0 22" />
        <g className="tb-bob" style={{ animationDelay: "800ms" }}>
          <path {...pen} className="stroke-mute" d="M40 148c-6-8 6-12 0-20M54 148c-6-8 6-12 0-20" />
        </g>
      </g>
      <Spark x={36} y={70} r={7} delay={500} />
      <Spark x={234} y={40} r={5} className="fill-hl" delay={1500} />
    </Svg>
  );
}

/** Packs: a shelf of word boxes that grow from A1 to B2, one coming out. */
export function PacksArt({ className = "" }: { className?: string }) {
  const boxes = [
    { x: 40, h: 70, label: "A1", c: "fill-ok/30" },
    { x: 100, h: 96, label: "A2", c: "fill-hl" },
    { x: 160, h: 122, label: "B1", c: "fill-co/30" },
  ];
  return (
    <Svg className={className}>
      <Blob d={1} />
      <path {...pen} d="M22 214h316" />
      <path {...pen} d="M40 214v14M320 214v14" />
      {boxes.map((b, i) => (
        <g key={b.label} className="tb-bob" style={{ animationDelay: `${i * 300}ms` }}>
          <rect x={b.x} y={214 - b.h} width="50" height={b.h} rx="8" className={b.c} {...line} />
          <path {...pen} className="stroke-ink/40" d={`M${b.x + 12} ${214 - b.h + 18}h26M${b.x + 12} ${214 - b.h + 28}h18`} />
          <text x={b.x + 25} y={204} textAnchor="middle" className="fill-ink" fontSize="17" fontWeight="700">
            {b.label}
          </text>
        </g>
      ))}
      {/* B2 box leaning out, with a word card popping up */}
      <g className="tb-sway" style={{ transformOrigin: "252px 214px" }}>
        <g transform="rotate(8 252 214)">
          <rect x="222" y="66" width="56" height="148" rx="8" className="fill-bad/25" {...line} />
          <path {...pen} className="stroke-ink/40" d="M234 86h30M234 96h20" />
          <text x="250" y="204" textAnchor="middle" className="fill-ink" fontSize="17" fontWeight="700">
            B2
          </text>
        </g>
      </g>
      <g className="tb-bob" style={{ animationDelay: "600ms" }}>
        <g transform="rotate(-10 300 60)">
          <rect x="262" y="30" width="78" height="52" rx="9" className="fill-paper" {...line} />
          <path className="fill-co" d="M262 39c0-5 4-9 9-9h60c5 0 9 4 9 9v3h-78Z" />
          <text x="301" y="68" textAnchor="middle" className="fill-ink font-serif" fontSize="17" fontWeight="700">
            3000
          </text>
        </g>
      </g>
      <Spark x={128} y={66} r={7} delay={400} />
      <Spark x={196} y={44} r={5} className="fill-hl" delay={1300} />
      <Spark x={30} y={110} r={5} className="fill-co" delay={900} />
    </Svg>
  );
}

/** Practice: headphones, a gap to fill and a pencil. */
export function PracticeArt({ className = "" }: { className?: string }) {
  return (
    <Svg className={className}>
      <Blob d={2} />
      {/* card with a gap */}
      <g className="tb-sway" style={{ transformOrigin: "196px 150px" }}>
        <g transform="rotate(-4 196 150)">
          <rect x="112" y="92" width="176" height="112" rx="14" className="fill-paper" {...line} />
          <path className="fill-co" d="M112 106c0-7.7 6.3-14 14-14h148c7.7 0 14 6.3 14 14v4H112Z" />
          <text x="130" y="146" className="fill-ink font-serif" fontSize="21" fontWeight="700">
            I l
          </text>
          <rect x="160" y="128" width="54" height="24" rx="6" className="fill-hl/60" />
          <path {...pen} className="stroke-co" d="M164 150h46" />
          <text x="222" y="146" className="fill-ink font-serif" fontSize="21" fontWeight="700">
            it
          </text>
          <path {...pen} className="stroke-line" d="M130 176h120M130 190h80" />
        </g>
      </g>
      {/* headphones */}
      <g className="tb-bob">
        <path {...pen} strokeWidth={4} d="M30 118c0-46 30-76 66-76s66 30 66 76" />
        <rect x="18" y="108" width="28" height="46" rx="12" className="fill-co" {...line} />
        <rect x="146" y="108" width="28" height="46" rx="12" className="fill-co" {...line} />
      </g>
      {/* sound waves */}
      <path
        className="scribble-draw stroke-co"
        style={{ animationDelay: "500ms" }}
        pathLength={1}
        fill="none"
        strokeWidth="2.6"
        strokeLinecap="round"
        d="M186 52c8 6 8 18 0 24"
      />
      <path
        className="scribble-draw stroke-co"
        style={{ animationDelay: "750ms" }}
        pathLength={1}
        fill="none"
        strokeWidth="2.6"
        strokeLinecap="round"
        d="M198 42c14 10 14 34 0 44"
      />
      {/* pencil */}
      <g className="tb-write" style={{ transformOrigin: "300px 210px" }}>
        <g transform="rotate(28 306 170)">
          <rect x="298" y="110" width="16" height="72" rx="3" className="fill-hl" {...line} />
          <path className="fill-paper" {...line} d="M298 182l8 18 8-18Z" />
          <path className="fill-bad/40" {...line} d="M298 110v-6a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v6Z" />
        </g>
      </g>
      <Spark x={262} y={52} r={7} delay={300} />
      <Spark x={40} y={210} r={6} className="fill-hl" delay={1200} />
    </Svg>
  );
}

/** Progress: a plant growing beside bars that rise to a flag. */
export function ProgressArt({ className = "" }: { className?: string }) {
  const bars = [
    { x: 170, h: 46, c: "fill-soft" },
    { x: 210, h: 78, c: "fill-hl" },
    { x: 250, h: 112, c: "fill-co/40" },
    { x: 290, h: 148, c: "fill-co" },
  ];
  return (
    <Svg className={className}>
      <Blob />
      <path {...pen} d="M20 214h320" />
      {bars.map((b, i) => (
        <rect
          key={b.x}
          x={b.x}
          y={214 - b.h}
          width="30"
          height={b.h}
          rx="6"
          className={`art-grow ${b.c}`}
          style={{ animationDelay: `${150 + i * 120}ms` }}
          {...line}
        />
      ))}
      {/* flag on the tallest bar */}
      <g className="tb-sway" style={{ transformOrigin: "305px 66px" }}>
        <path {...pen} d="M305 66V24" />
        <path className="fill-bad" {...line} d="M305 24h30l-8 10 8 10h-30Z" />
      </g>
      {/* plant */}
      <path className="fill-bad/30" {...line} d="M52 168h76l-8 46H60Z" />
      <path {...pen} d="M48 168h84" />
      <g className="tb-sway" style={{ transformOrigin: "90px 168px" }}>
        <path {...pen} className="stroke-ok" d="M90 168V82" />
        <path className="fill-ok/40" {...line} d="M90 138c-8-22-30-28-44-22 4 18 24 28 44 22Z" />
        <path className="fill-ok/40" {...line} d="M90 116c8-22 30-28 44-22-4 18-24 28-44 22Z" />
        <path className="fill-ok/40" {...line} d="M90 92c-6-16-22-22-32-16 3 14 18 20 32 16Z" />
        <circle cx="90" cy="76" r="8" className="fill-hl" {...line} />
      </g>
      <Spark x={150} y={60} r={7} delay={400} />
      <Spark x={34} y={64} r={5} className="fill-hl" delay={1100} />
      <Spark x={252} y={56} r={5} className="fill-co" delay={1700} />
    </Svg>
  );
}

/** Dictionary: an open book and a magnifying glass over a word. */
export function DictionaryArt({ className = "" }: { className?: string }) {
  return (
    <Svg className={className}>
      <Blob d={1} />
      {/* book */}
      <path className="fill-co/25" {...line} d="M34 206c48-14 96-14 146 4 50-18 98-18 146-4v12c-48-12-96-12-146 6-50-18-98-18-146-6Z" />
      <path className="fill-paper" {...line} d="M40 96c46-14 94-12 140 8v104c-46-20-94-22-140-8Z" />
      <path className="fill-paper" {...line} d="M320 96c-46-14-94-12-140 8v104c46-20 94-22 140-8Z" />
      <text x="62" y="134" className="fill-ink font-serif" fontSize="19" fontWeight="700">
        learn
      </text>
      <text x="62" y="152" className="fill-mute" fontSize="12" fontStyle="italic">
        verb
      </text>
      <path {...pen} className="stroke-line" d="M62 170c30-6 62-4 92 4M62 186c22-5 44-4 66 2" />
      <path {...pen} className="stroke-line" d="M200 128c30-8 62-8 96-2M200 146c30-8 62-8 96-2M200 164c30-8 62-8 96-2M200 182c22-6 44-6 64-2" />
      {/* magnifier */}
      <g className="tb-sway" style={{ transformOrigin: "250px 120px" }}>
        <g className="tb-bob" style={{ animationDelay: "400ms" }}>
          <circle cx="236" cy="92" r="38" className="fill-paper/70" {...line} strokeWidth={4} />
          <circle cx="236" cy="92" r="38" className="fill-hl/30" />
          <text x="236" y="100" textAnchor="middle" className="fill-ink font-serif" fontSize="22" fontWeight="700">
            word
          </text>
          <path {...pen} strokeWidth={8} d="M264 120l34 34" />
          <path className="stroke-paper" fill="none" strokeWidth="3" strokeLinecap="round" d="M216 72c6-6 14-9 22-8" />
        </g>
      </g>
      <Spark x={110} y={60} r={7} delay={300} />
      <Spark x={322} y={52} r={6} className="fill-hl" delay={1000} />
    </Svg>
  );
}

/** Settings: switches, a slider, a sun and the sound. */
export function SettingsArt({ className = "" }: { className?: string }) {
  return (
    <Svg className={className}>
      <Blob d={2} />
      {/* panel */}
      <rect x="70" y="58" width="190" height="150" rx="18" className="fill-paper" {...line} />
      {/* switch on */}
      <rect x="92" y="80" width="56" height="30" rx="15" className="fill-co" {...line} />
      <g className="tb-bob">
        <circle cx="133" cy="95" r="11" className="fill-paper" {...line} />
      </g>
      <path {...pen} className="stroke-line" d="M164 90h74M164 102h48" />
      {/* switch off */}
      <rect x="92" y="124" width="56" height="30" rx="15" className="fill-soft" {...line} />
      <circle cx="107" cy="139" r="11" className="fill-paper" {...line} />
      <path {...pen} className="stroke-line" d="M164 134h60M164 146h40" />
      {/* slider */}
      <path {...pen} strokeWidth={4} className="stroke-line" d="M92 182h146" />
      <path {...pen} strokeWidth={4} className="stroke-co" d="M92 182h84" />
      <g className="tb-sway" style={{ transformOrigin: "176px 182px" }}>
        <circle cx="176" cy="182" r="11" className="fill-hl" {...line} />
      </g>
      {/* sun */}
      <g className="tb-twinkle" style={{ transformOrigin: "292px 72px" }}>
        <path {...pen} className="stroke-ink" d="M292 34v-8M292 118v-8M254 72h-8M338 72h-8M265 45l-6-6M325 105l-6-6M265 99l-6 6M325 39l-6 6" />
        <circle cx="292" cy="72" r="22" className="fill-hl" {...line} />
      </g>
      {/* sound */}
      <g transform="translate(274 140)">
        <path className="fill-co/30" {...line} d="M0 14v18h12l14 12V2L12 14Z" />
        <path
          className="scribble-draw stroke-co"
          style={{ animationDelay: "600ms" }}
          pathLength={1}
          fill="none"
          strokeWidth="2.6"
          strokeLinecap="round"
          d="M34 12c6 6 6 16 0 22"
        />
        <path
          className="scribble-draw stroke-co"
          style={{ animationDelay: "850ms" }}
          pathLength={1}
          fill="none"
          strokeWidth="2.6"
          strokeLinecap="round"
          d="M42 4c11 10 11 28 0 38"
        />
      </g>
      <Spark x={46} y={78} r={7} delay={400} />
      <Spark x={326} y={214} r={5} className="fill-hl" delay={1300} />
    </Svg>
  );
}

/** Account: a name card with a face, a key on a ring and a little cloud for syncing. */
export function AccountArt({ className = "" }: { className?: string }) {
  return (
    <Svg className={className}>
      <Blob d={1} />
      {/* card */}
      <g className="tb-bob">
        <rect x="64" y="70" width="200" height="128" rx="18" className="fill-paper" {...line} />
        <rect x="64" y="70" width="200" height="30" rx="18" className="fill-co" {...line} />
        <path {...pen} className="stroke-paper" d="M86 85h40" />
        <circle cx="114" cy="146" r="26" className="fill-hl" {...line} />
        <circle cx="114" cy="140" r="9" className="fill-paper" {...line} />
        <path {...pen} d="M98 164c4-9 10-13 16-13s12 4 16 13" />
        <path {...pen} className="stroke-line" d="M156 130h84M156 146h62M156 162h72" />
      </g>
      {/* key */}
      <g className="tb-sway" style={{ transformOrigin: "290px 60px" }}>
        <circle cx="290" cy="60" r="16" className="fill-paper" {...line} />
        <circle cx="290" cy="60" r="5" className="fill-soft" {...line} />
        <path {...pen} d="M290 76v62M290 112h12M290 126h9" />
      </g>
      {/* sync cloud */}
      <g transform="translate(270 168)">
        <path className="fill-soft" {...line} d="M10 40h44a14 14 0 0 0 0-28 20 20 0 0 0-38-4A16 16 0 0 0 10 40Z" />
        <path
          className="scribble-draw stroke-co"
          style={{ animationDelay: "600ms" }}
          pathLength={1}
          fill="none"
          strokeWidth="2.6"
          strokeLinecap="round"
          d="M24 26a10 10 0 0 1 18-3m2 9a10 10 0 0 1-18 3"
        />
      </g>
      <Spark x={44} y={64} r={7} delay={400} />
      <Spark x={240} y={42} r={5} className="fill-hl" delay={1100} />
    </Svg>
  );
}

/** Sign in: a phone and a laptop, with a word card flying from one to the other. */
export function SignInArt({ className = "" }: { className?: string }) {
  return (
    <Svg className={className}>
      <Blob d={2} />
      {/* laptop */}
      <g>
        <rect x="196" y="92" width="126" height="84" rx="10" className="fill-paper" {...line} />
        <rect x="208" y="104" width="102" height="60" rx="5" className="fill-soft" {...line} />
        <path {...line} className="fill-paper" d="M180 176h162l-10 16H190Z" />
        <path {...pen} className="stroke-co" d="M220 122h46" />
        <path {...pen} className="stroke-line" d="M220 136h70M220 148h54" />
      </g>
      {/* phone */}
      <g className="tb-bob">
        <rect x="52" y="90" width="66" height="112" rx="14" className="fill-paper" {...line} />
        <path {...pen} d="M76 102h18" />
        <rect x="62" y="116" width="46" height="34" rx="7" className="fill-hl" {...line} />
        <path {...pen} className="stroke-line" d="M64 166h42M64 180h30" />
      </g>
      {/* the word on its way */}
      <path
        d="M104 84C128 34 182 26 214 74"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeDasharray="2 8"
        className="text-mute"
      />
      <g className="tb-sway" style={{ transformOrigin: "158px 40px" }}>
        <rect x="118" y="22" width="84" height="38" rx="9" className="fill-paper" {...line} transform="rotate(-6 160 41)" />
        <path {...pen} className="stroke-co" d="M132 40h22" transform="rotate(-6 160 41)" />
        <path {...pen} d="M162 40h8m-3-4 4 4-4 4M176 40h14" transform="rotate(-6 160 41)" />
      </g>
      <Spark x={36} y={70} r={7} delay={300} />
      <Spark x={318} y={64} r={6} className="fill-hl" delay={900} />
      <Spark x={240} y={42} r={4} delay={1400} />
    </Svg>
  );
}

/** How MIMO works: a winding path through three steps to a flag. */
export function HowArt({ className = "" }: { className?: string }) {
  return (
    <Svg className={className}>
      <Blob />
      <path
        className="scribble-draw stroke-mute"
        style={{ animationDelay: "200ms" }}
        pathLength={1}
        fill="none"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="0.02 0.025"
        d="M40 208c40 0 60-30 80-50s50-10 70-34 30-60 70-70 50 0 60-10"
      />
      {[
        { x: 60, y: 198, n: "1", c: "fill-hl" },
        { x: 150, y: 140, n: "2", c: "fill-co/40" },
        { x: 232, y: 70, n: "3", c: "fill-ok/40" },
      ].map((s, i) => (
        <g key={s.n} className="tb-bob" style={{ animationDelay: `${i * 350}ms` }}>
          <circle cx={s.x} cy={s.y} r="20" className={s.c} {...line} />
          <text x={s.x} y={s.y + 7} textAnchor="middle" className="fill-ink font-serif" fontSize="20" fontWeight="700">
            {s.n}
          </text>
        </g>
      ))}
      {/* flag */}
      <g className="tb-sway" style={{ transformOrigin: "322px 48px" }}>
        <path {...pen} d="M322 50V12" />
        <path className="fill-bad" {...line} d="M322 12h28l-8 9 8 9h-28Z" />
      </g>
      <circle cx="322" cy="50" r="5" className="fill-ink" />
      {/* small word card near step one */}
      <g transform="rotate(-8 100 214)">
        <rect x="84" y="196" width="70" height="40" rx="8" className="fill-paper" {...line} />
        <path className="fill-co" d="M84 204c0-4.4 3.6-8 8-8h54c4.4 0 8 3.6 8 8v2H84Z" />
        <text x="119" y="228" textAnchor="middle" className="fill-ink font-serif" fontSize="14" fontWeight="700">
          word
        </text>
      </g>
      <Spark x={196} y={40} r={7} delay={300} />
      <Spark x={290} y={150} r={6} className="fill-hl" delay={1100} />
      <Spark x={36} y={110} r={5} className="fill-co" delay={1600} />
    </Svg>
  );
}

/** Welcome: a friend waving with two speech bubbles. */
export function WelcomeArt({ className = "" }: { className?: string }) {
  return (
    <Svg className={className}>
      <Blob d={2} />
      <g className="tb-bob">
        <path className="fill-paper" {...line} d="M20 40c0-10 8-18 18-18h82c10 0 18 8 18 18v22c0 10-8 18-18 18H64l-14 14 2-14H38c-10 0-18-8-18-18Z" />
        <text x="79" y="60" textAnchor="middle" className="fill-ink font-serif" fontSize="22" fontWeight="700">
          hello
        </text>
      </g>
      <g className="tb-bob" style={{ animationDelay: "900ms" }}>
        <path className="fill-co" {...line} d="M216 36c0-10 8-18 18-18h90c10 0 18 8 18 18v22c0 10-8 18-18 18h-14l2 14-14-14h-64c-10 0-18-8-18-18Z" />
        <text x="279" y="56" textAnchor="middle" className="fill-paper font-serif" fontSize="20" fontWeight="700">
          merhaba
        </text>
      </g>
      {/* friend */}
      <path className="fill-co/25" {...line} d="M126 240c2-34 22-52 54-52s52 18 54 52" />
      <circle cx="180" cy="150" r="32" className="fill-hl" {...line} />
      <circle cx="170" cy="146" r="3" className="fill-ink" />
      <circle cx="190" cy="146" r="3" className="fill-ink" />
      <path {...pen} d="M168 160c7 7 17 7 24 0" />
      <path {...pen} d="M156 128c8-12 34-14 46-2" />
      {/* waving hand */}
      <g className="tb-sway" style={{ transformOrigin: "236px 210px" }}>
        <path {...pen} d="M226 214c8-14 14-30 16-46" />
        <circle cx="244" cy="160" r="11" className="fill-hl" {...line} />
      </g>
      {/* little book */}
      <g transform="rotate(-10 84 200)">
        <rect x="58" y="176" width="56" height="44" rx="6" className="fill-ok/30" {...line} />
        <path {...pen} d="M86 176v44" />
      </g>
      <Spark x={300} y={130} r={8} delay={300} />
      <Spark x={46} y={130} r={6} className="fill-hl" delay={1200} />
      <Spark x={330} y={200} r={5} className="fill-co" delay={1800} />
    </Svg>
  );
}

/* ---------- small pictures for tiles (64 × 64) ---------- */

function Small({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={`text-ink ${className}`} aria-hidden="true">
      {children}
    </svg>
  );
}
const sm = { stroke: "currentColor", strokeWidth: 2.2, strokeLinejoin: "round" } as const;
const smPen = { fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** A card with a lightning bolt: quick review. */
export function QuickSpot({ className = "" }: { className?: string }) {
  return (
    <Small className={className}>
      <rect x="12" y="8" width="40" height="50" rx="8" className="fill-paper" {...sm} transform="rotate(6 32 33)" />
      <path className="fill-hl" {...sm} d="M36 14 22 36h10l-4 16 16-24H33Z" />
    </Small>
  );
}

/** Three little Taboo cards. */
export function CardsSpot({ className = "" }: { className?: string }) {
  return (
    <Small className={className}>
      <rect x="8" y="14" width="26" height="36" rx="5" className="fill-paper" {...sm} transform="rotate(-14 21 32)" />
      <rect x="30" y="14" width="26" height="36" rx="5" className="fill-paper" {...sm} transform="rotate(14 43 32)" />
      <rect x="19" y="10" width="26" height="38" rx="5" className="fill-paper" {...sm} />
      <path className="fill-co" d="M19 15c0-2.8 2.2-5 5-5h16c2.8 0 5 2.2 5 5v2H19Z" />
      <path {...smPen} className="stroke-bad" d="M24 30h16M24 37h11" />
    </Small>
  );
}

/** Headphones. */
export function ListenSpot({ className = "" }: { className?: string }) {
  return (
    <Small className={className}>
      <path {...smPen} strokeWidth={3} d="M12 36c0-14 9-24 20-24s20 10 20 24" />
      <rect x="8" y="32" width="12" height="20" rx="5" className="fill-co" {...sm} />
      <rect x="44" y="32" width="12" height="20" rx="5" className="fill-co" {...sm} />
    </Small>
  );
}

/** A page with a gap to fill. */
export function ReadSpot({ className = "" }: { className?: string }) {
  return (
    <Small className={className}>
      <rect x="12" y="8" width="40" height="50" rx="6" className="fill-paper" {...sm} />
      <path {...smPen} className="stroke-mute" d="M19 20h26M19 28h10M19 36h26M19 44h18" />
      <rect x="31" y="24" width="14" height="8" rx="2" className="fill-hl" />
    </Small>
  );
}

/** go → went with an arrow. */
export function VerbSpot({ className = "" }: { className?: string }) {
  return (
    <Small className={className}>
      <rect x="6" y="12" width="52" height="40" rx="8" className="fill-paper" {...sm} />
      <text x="32" y="29" textAnchor="middle" className="fill-ink font-serif" fontSize="12" fontWeight="700">
        go
      </text>
      <path {...smPen} className="stroke-co" d="M32 32v6M28 35l4 4 4-4" />
      <text x="32" y="49" textAnchor="middle" className="fill-co font-serif" fontSize="12" fontWeight="700">
        went
      </text>
    </Small>
  );
}

/** An open book. */
export function BookSpot({ className = "" }: { className?: string }) {
  return (
    <Small className={className}>
      <path className="fill-paper" {...sm} d="M6 16c9-3 18-2 26 2v34c-8-4-17-5-26-2Z" />
      <path className="fill-paper" {...sm} d="M58 16c-9-3-18-2-26 2v34c8-4 17-5 26-2Z" />
      <path {...smPen} className="stroke-mute" d="M12 26c5-1 10-1 14 1M12 34c5-1 10-1 14 1M38 27c4-2 9-2 14-1M38 35c4-2 9-2 14-1" />
    </Small>
  );
}

/* ---------- closed and locked screens ---------- */

const moon = ["M300 60", "a26 26 0 1 0 22 38", "a20 20 0 0 1 -22 -38Z"].join(" ");

export type ClosedKind = "soon" | "updating" | "maintenance" | "error" | "other";

/** A door with a padlock, and something beside it that says why it is closed. */
export function ClosedArt({ kind, className = "" }: { kind: ClosedKind; className?: string }) {
  return (
    <Svg className={className}>
      <Blob d={kind === "soon" ? 0 : kind === "updating" ? 1 : 2} />
      <path {...pen} d="M24 222h312" />
      {/* door */}
      <rect x="128" y="40" width="104" height="182" rx="12" className="fill-paper" {...line} />
      <rect x="142" y="56" width="76" height="62" rx="6" className="fill-soft" {...line} />
      <rect x="142" y="132" width="76" height="76" rx="6" className="fill-soft" {...line} />
      <circle cx="214" cy="126" r="4" className="fill-ink" />
      {kind === "error" && (
        <g transform="rotate(-24 180 86)">
          <rect x="152" y="76" width="56" height="20" rx="8" className="fill-hl" {...line} />
          <path {...pen} className="stroke-ink/40" d="M174 82v8M180 82v8M186 82v8" />
        </g>
      )}
      {kind === "other" && (
        <g className="tb-sway" style={{ transformOrigin: "180px 44px" }}>
          <path {...pen} d="M162 74l18-28 18 28" />
          <rect x="146" y="72" width="68" height="30" rx="6" className="fill-bad" {...line} />
          <text x="180" y="93" textAnchor="middle" className="fill-paper" fontSize="14" fontWeight="700">
            CLOSED
          </text>
        </g>
      )}
      {/* padlock */}
      <g className="tb-sway" style={{ transformOrigin: "180px 132px", animationDelay: "400ms" }}>
        <path {...pen} strokeWidth={4} d="M166 152v-12a14 14 0 0 1 28 0v12" />
        <rect x="158" y="150" width="44" height="38" rx="9" className="fill-hl" {...line} />
        <circle cx="180" cy="165" r="4.5" className="fill-ink" />
        <path {...pen} d="M180 168v9" />
      </g>

      {kind === "soon" && (
        <>
          {/* gift box */}
          <g className="tb-bob">
            <rect x="40" y="168" width="64" height="54" rx="6" className="fill-co/30" {...line} />
            <rect x="34" y="152" width="76" height="20" rx="5" className="fill-co/50" {...line} />
            <path {...pen} d="M72 152v70" />
            <path className="fill-bad/60" {...line} d="M72 152c-10-16-30-14-26-2 3 8 18 4 26 2ZM72 152c10-16 30-14 26-2-3 8-18 4-26 2Z" />
          </g>
          {/* calendar */}
          <g transform="rotate(6 296 150)">
            <rect x="258" y="112" width="76" height="80" rx="10" className="fill-paper" {...line} />
            <path className="fill-bad" d="M258 122c0-5.5 4.5-10 10-10h56c5.5 0 10 4.5 10 10v8h-76Z" />
            <path {...pen} d="M276 104v16M316 104v16" />
            <text x="296" y="170" textAnchor="middle" className="fill-ink font-serif" fontSize="22" fontWeight="700">
              soon
            </text>
          </g>
          <Spark x={110} y={110} r={8} delay={200} />
          <Spark x={250} y={70} r={6} className="fill-hl" delay={900} />
          <Spark x={330} y={86} r={5} className="fill-co" delay={1500} />
        </>
      )}

      {kind === "updating" && (
        <>
          {/* gear */}
          <g className="art-spin" style={{ transformOrigin: "72px 150px" }}>
            <path
              className="fill-co/40"
              {...line}
              d="M66 110h12l3 10 9 4 9-5 8 8-5 9 4 9 10 3v12l-10 3-4 9 5 9-8 8-9-5-9 4-3 10H66l-3-10-9-4-9 5-8-8 5-9-4-9-10-3v-12l10-3 4-9-5-9 8-8 9 5 9-4Z"
            />
            <circle cx="72" cy="150" r="13" className="fill-paper" {...line} />
          </g>
          {/* paint roller */}
          <g className="tb-write" style={{ transformOrigin: "296px 200px" }}>
            <rect x="256" y="104" width="76" height="26" rx="10" className="fill-hl" {...line} />
            <path {...pen} d="M332 117h8v24h-44v14" />
            <rect x="289" y="154" width="14" height="52" rx="6" className="fill-bad/40" {...line} />
          </g>
          <path
            className="scribble-draw stroke-hl"
            style={{ animationDelay: "600ms" }}
            pathLength={1}
            fill="none"
            strokeWidth="12"
            strokeLinecap="round"
            d="M250 80c18-4 40-4 82 0"
          />
          <Spark x={110} y={76} r={7} delay={400} />
        </>
      )}

      {kind === "maintenance" && (
        <>
          {/* cone */}
          <g className="tb-bob">
            <path className="fill-bad/70" {...line} d="M72 120l26 92H46Z" />
            <path className="fill-paper" d="M64 150h16l4 14H60Z" />
            <path className="fill-paper" d="M57 176h30l4 14H53Z" />
            <rect x="34" y="210" width="76" height="12" rx="4" className="fill-bad/70" {...line} />
          </g>
          {/* toolbox */}
          <rect x="262" y="172" width="78" height="50" rx="8" className="fill-co/40" {...line} />
          <path {...pen} d="M284 172v-12h34v12M262 192h78" />
          <g className="tb-tilt" style={{ transformOrigin: "300px 120px" }}>
            <g transform="rotate(-35 300 120)">
              <path className="fill-paper" {...line} d="M294 86c-10 2-14 14-8 22l2 3v48a6 6 0 0 0 12 0v-48l2-3c6-8 2-20-8-22v12h-0Z" />
            </g>
          </g>
          <Spark x={118} y={84} r={7} delay={300} />
        </>
      )}

      {kind === "error" && (
        <>
          {/* magnifier over a little bug */}
          <g className="tb-bob" style={{ animationDelay: "300ms" }}>
            <ellipse cx="74" cy="196" rx="16" ry="12" className="fill-bad/60" {...line} />
            <path {...pen} d="M74 184v24M58 190l-8-4M58 200l-8 4M90 190l8-4M90 200l8 4M68 182l-4-8M80 182l4-8" />
          </g>
          <g className="tb-sway" style={{ transformOrigin: "84px 140px" }}>
            <circle cx="74" cy="140" r="30" className="fill-hl/30" {...line} strokeWidth={4} />
            <path {...pen} strokeWidth={7} d="M96 162l20 22" />
          </g>
          {/* first-aid box */}
          <rect x="262" y="160" width="72" height="62" rx="10" className="fill-paper" {...line} />
          <path className="fill-bad" d="M290 178h16v10h10v16h-10v10h-16v-10h-10v-16h10Z" />
          <Spark x={300} y={110} r={7} delay={500} />
        </>
      )}

      {kind === "other" && (
        <>
          <g className="tb-bob">
            <path className="fill-hl" {...line} d={moon} />
          </g>
          <text x="70" y="96" className="fill-co font-serif" fontSize="26" fontWeight="700">
            z
          </text>
          <text x="90" y="74" className="fill-co font-serif" fontSize="20" fontWeight="700">
            z
          </text>
          <text x="106" y="56" className="fill-co font-serif" fontSize="15" fontWeight="700">
            z
          </text>
          {/* plant */}
          <path className="fill-bad/30" {...line} d="M50 186h44l-6 36H56Z" />
          <path {...pen} className="stroke-ok" d="M72 186v-34" />
          <path className="fill-ok/40" {...line} d="M72 166c-6-14-20-16-28-12 3 10 16 16 28 12ZM72 158c6-14 20-16 28-12-3 10-16 16-28 12Z" />
          <Spark x={320} y={140} r={6} className="fill-co" delay={800} />
        </>
      )}
    </Svg>
  );
}

/** Practice is getting ready: a box of headphones and pages, with a ribbon. */
export function PracticeSoonArt({ className = "" }: { className?: string }) {
  return (
    <Svg className={className}>
      <Blob d={1} />
      <path {...pen} d="M24 222h312" />
      {/* open box */}
      <path className="fill-co/30" {...line} d="M100 140h160v82H100Z" />
      <path className="fill-co/50" {...line} d="M100 140l-26-26h160l26 26Z" />
      <path className="fill-co/20" {...line} d="M260 140l26-26-12-12-14 38Z" />
      {/* things coming out */}
      <g className="tb-bob">
        <path {...pen} strokeWidth={4} d="M126 120c0-34 22-56 48-56s48 22 48 56" />
        <rect x="114" y="110" width="22" height="34" rx="9" className="fill-co" {...line} />
        <rect x="212" y="110" width="22" height="34" rx="9" className="fill-co" {...line} />
      </g>
      <g className="tb-sway" style={{ transformOrigin: "176px 140px" }}>
        <g transform="rotate(-8 176 100)">
          <rect x="148" y="74" width="56" height="70" rx="6" className="fill-paper" {...line} />
          <path {...pen} className="stroke-mute" d="M158 92h36M158 104h14M158 116h36M158 128h24" />
          <rect x="174" y="98" width="20" height="10" rx="2" className="fill-hl" />
        </g>
      </g>
      {/* tag */}
      <g className="tb-sway" style={{ transformOrigin: "100px 170px", animationDelay: "500ms" }}>
        <path {...pen} d="M100 170l-30 10" />
        <path className="fill-hl" {...line} d="M24 172l22-16h46v34H46Z" />
        <circle cx="38" cy="173" r="4" className="fill-paper" {...line} strokeWidth={2} />
        <text x="68" y="179" textAnchor="middle" className="fill-ink" fontSize="12" fontWeight="700">
          soon
        </text>
      </g>
      <Spark x={290} y={64} r={8} delay={200} />
      <Spark x={60} y={92} r={6} className="fill-hl" delay={900} />
      <Spark x={320} y={176} r={5} className="fill-co" delay={1500} />
    </Svg>
  );
}

/** A pack box on a shelf, closed with a padlock. */
export function PackLockArt({ className = "" }: { className?: string }) {
  return (
    <Svg className={className}>
      <Blob d={2} />
      <path {...pen} d="M40 206h280" />
      <path {...pen} d="M60 206v14M300 206v14" />
      <rect x="70" y="128" width="50" height="78" rx="8" className="fill-ok/30" {...line} />
      <rect x="240" y="110" width="50" height="96" rx="8" className="fill-co/30" {...line} />
      {/* the locked box */}
      <rect x="132" y="70" width="96" height="136" rx="10" className="fill-hl" {...line} />
      <path {...pen} className="stroke-ink/40" d="M148 92h64M148 104h40" />
      <path {...pen} d="M132 150h96" />
      <g className="tb-sway" style={{ transformOrigin: "180px 140px" }}>
        <path {...pen} strokeWidth={4} d="M168 160v-10a12 12 0 0 1 24 0v10" />
        <rect x="160" y="158" width="40" height="34" rx="8" className="fill-paper" {...line} />
        <circle cx="180" cy="172" r="4" className="fill-ink" />
        <path {...pen} d="M180 175v8" />
      </g>
      <Spark x={110} y={80} r={7} delay={300} />
      <Spark x={262} y={72} r={6} className="fill-co" delay={1000} />
    </Svg>
  );
}

/** For developers: a key and a code window. */
export function DevArt({ className = "" }: { className?: string }) {
  return (
    <Svg className={className}>
      <Blob />
      <rect x="70" y="50" width="200" height="140" rx="14" className="fill-paper" {...line} />
      <path className="fill-co" d="M70 64c0-7.7 6.3-14 14-14h172c7.7 0 14 6.3 14 14v8H70Z" />
      <circle cx="88" cy="61" r="3.5" className="fill-paper" />
      <circle cx="100" cy="61" r="3.5" className="fill-paper" />
      <circle cx="112" cy="61" r="3.5" className="fill-paper" />
      <text x="96" y="114" className="fill-co font-mono" fontSize="26" fontWeight="700">
        &lt;/&gt;
      </text>
      <path {...pen} className="stroke-line" d="M96 138h120M96 156h80M96 174h100" />
      <rect x="200" y="96" width="8" height="22" className="fill-ink tb-twinkle" />
      {/* key */}
      <g className="tb-sway" style={{ transformOrigin: "290px 170px" }}>
        <g transform="rotate(-30 290 170)">
          <circle cx="262" cy="170" r="20" className="fill-hl" {...line} />
          <circle cx="262" cy="170" r="7" className="fill-paper" {...line} />
          <path className="fill-hl" {...line} d="M280 164h62v12h-8v10h-10v-10h-8v8h-10v-8h-26Z" />
        </g>
      </g>
      <Spark x={46} y={80} r={7} delay={300} />
      <Spark x={316} y={56} r={6} className="fill-co" delay={1100} />
    </Svg>
  );
}

/** About: an open notebook with a pencil, a word bubble and a small heart. */
export function AboutArt({ className = "" }: { className?: string }) {
  return (
    <Svg className={className}>
      <Blob d={0} />
      {/* notebook */}
      <g>
        <path className="fill-paper" {...line} d="M56 92c34-10 70-8 112 8v108c-42-16-78-18-112-8Z" />
        <path className="fill-paper" {...line} d="M280 92c-34-10-70-8-112 8v108c42-16 78-18 112-8Z" />
        <path {...pen} className="stroke-line" d="M74 118c22-5 46-4 74 4M74 138c22-5 46-4 74 4M74 158c22-5 46-4 74 4" />
        <path {...pen} className="stroke-co" d="M190 122c22-8 46-9 72-4" />
        <path {...pen} className="stroke-line" d="M190 142c22-8 46-9 72-4M190 162c22-8 46-9 56-6" />
        <circle cx="110" cy="182" r="9" className="fill-hl" {...line} />
      </g>
      {/* pencil */}
      <g className="tb-sway" style={{ transformOrigin: "300px 200px" }}>
        <path className="fill-hl" {...line} d="M300 214 330 120l14 5-30 94Z" />
        <path className="fill-paper" {...line} d="m300 214 14 5-12 12Z" />
        <path {...pen} d="M326 132l14 5" />
      </g>
      {/* word bubble */}
      <g className="tb-bob">
        <path
          className="fill-paper"
          {...line}
          d="M124 26h96a12 12 0 0 1 12 12v22a12 12 0 0 1-12 12h-56l-16 14v-14h-24a12 12 0 0 1-12-12V38a12 12 0 0 1 12-12Z"
        />
        <text x="172" y="56" textAnchor="middle" className="fill-ink font-serif" fontSize="18" fontWeight="700">
          merhaba
        </text>
      </g>
      {/* heart */}
      <path
        className="scribble-draw stroke-co"
        style={{ animationDelay: "700ms" }}
        pathLength={1}
        fill="none"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M268 62c-6-10-22-6-18 6 3 8 18 16 18 16s15-8 18-16c4-12-12-16-18-6Z"
      />
      <Spark x={40} y={70} r={7} delay={300} />
      <Spark x={318} y={92} r={5} className="fill-hl" delay={1000} />
      <Spark x={96} y={44} r={4} delay={1500} />
    </Svg>
  );
}

/** Feedback: a note card with a flag on it, a light bulb for ideas and a paper plane. */
export function FeedbackArt({ className = "" }: { className?: string }) {
  return (
    <Svg className={className}>
      <Blob d={1} />
      {/* note card */}
      <g className="tb-bob">
        <rect x="70" y="62" width="160" height="136" rx="16" className="fill-paper" {...line} transform="rotate(-4 150 130)" />
        <g transform="rotate(-4 150 130)">
          <path {...pen} className="stroke-co" d="M92 92h70" />
          <path {...pen} className="stroke-line" d="M92 116h112M92 136h96M92 156h104M92 176h60" />
        </g>
      </g>
      {/* flag */}
      <g className="tb-sway" style={{ transformOrigin: "214px 78px" }}>
        <path {...pen} d="M214 80V30" />
        <path className="fill-bad" {...line} d="M214 30h34l-9 10 9 10h-34Z" />
      </g>
      <circle cx="214" cy="80" r="5" className="fill-ink" />
      {/* bulb */}
      <g className="tb-bob" style={{ animationDelay: "400ms" }}>
        <path className="fill-hl" {...line} d="M286 126a24 24 0 1 0-30 0c4 4 5 8 5 14h20c0-6 1-10 5-14Z" />
        <path {...pen} d="M262 150h18M264 160h14" />
        <path {...pen} className="stroke-co" d="M271 74v-10M297 84l8-7M245 84l-8-7" />
      </g>
      {/* paper plane */}
      <path
        d="M36 214c26 6 46-2 52-18"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeDasharray="2 7"
        className="text-mute"
      />
      <g className="tb-sway" style={{ transformOrigin: "96px 186px" }}>
        <path d="M80 196 112 176l-12 34-9-11-11-3Z" className="fill-paper" stroke="currentColor" strokeWidth={2.4} strokeLinejoin="round" />
        <path d="M112 176 91 199l-2 12" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <Spark x={44} y={72} r={7} delay={300} />
      <Spark x={318} y={186} r={6} className="fill-co" delay={1000} />
    </Svg>
  );
}
