import { useId } from "react";
import { Eyes, G, INK, Limb, Lips, joint, paint, type Face, type Mouth, type Tone } from "./kit";

/**
 * The cast as comic drawings. Every figure stands on (x, y), its feet, and looks to the right;
 * `flip` turns it round. Arms are [shoulder angle, elbow angle]: 0 points right, 90 down.
 */
type Base = { x: number; y: number; s?: number; r?: number; flip?: boolean; face?: Face; mouth?: Mouth; look?: [number, number]; tone?: Tone };
type Arm = [number, number];
const pen = { stroke: INK, strokeWidth: 11, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const MIMO_BODY = "M-122 -180 C-128 -272 -96 -304 -54 -304 C-24 -304 -7 -288 0 -266 C7 -288 24 -304 54 -304 C96 -304 128 -272 122 -180 L122 -96 L-122 -96 Z";

/** `legs`: degrees that the legs swing back (in the air) ; `scarf`: seconds, for the wind in it. */
export function Mimo({ x, y, s = 1, r = 0, flip, face = "calm", mouth = "smile", look, tone, arms = [[120, 80], [60, 100]], legs = 0, glow = 0, scarf, fists = false }: Base & { arms?: [Arm, Arm]; legs?: number; glow?: number; scarf?: number; fists?: boolean }) {
  const f = paint(tone);
  const id = useId().replace(/:/g, "");
  const back = joint(-104, -170, arms[0][0], arms[0][1], 62, 58);
  const front = joint(100, -170, arms[1][0], arms[1][1], 62, 58);
  const leaf = glow > 0 ? "#f6ffc0" : f("#e9ff5e");
  const hand = (p: { x: number; y: number }) => <circle cx={p.x} cy={p.y} r={fists ? 38 : 27} fill={f(fists ? "#bcc8ff" : "#9aabff")} {...pen} />;
  const wave = (k: number) => Math.sin((scarf ?? 0) * 7 + k) * 16;
  return (
    <G x={x} y={y} s={s} r={0} flip={flip}>
      <g transform={`rotate(${r} 0 -180)`}>
        {glow > 0 && <circle cx={0} cy={-350} r={420} fill="url(#g-lime)" opacity={glow} />}
        {scarf !== undefined && <path d={`M-60 -120 C-140 ${-150 + wave(0)} -210 ${-90 + wave(1)} -330 ${-140 + wave(2)} L-318 ${-70 + wave(2)} C-220 ${-30 + wave(1)} -140 ${-70 + wave(0)} -60 -76Z`} fill={f("#e8503f")} {...pen} />}
        <Limb d={back.d} w={34} fill={f("#7086f2")} line={10} />
        {hand(back)}
        {[-92, 0, 92].map((lx, i) => {
          const k = legs * (0.8 + i * 0.12);
          const j = joint(lx, -104, 90 + k * 0.6, 90 + k, 44, 34);
          return <Limb key={lx} d={j.d} w={46} fill={f(i === 1 ? "#5f75e6" : "#7086f2")} line={10} />;
        })}
        <clipPath id={id}>
          <path d={MIMO_BODY} />
        </clipPath>
        <path d={MIMO_BODY} fill={f("#9aabff")} {...pen} strokeWidth={13} />
        <g clipPath={`url(#${id})`}>
          <path d="M-140 -320 H-84 C-112 -190 -60 -120 130 -120 V-80 H-140Z" fill={f("#7086f2")} />
          <path d="M66 -286 C92 -282 104 -262 107 -232" fill="none" stroke={f("#dfe5ff")} strokeWidth={13} strokeLinecap="round" />
        </g>
        <path d="M0 -272 C2 -300 0 -314 -8 -332" fill="none" stroke={INK} strokeWidth={30} strokeLinecap="round" />
        <path d="M0 -268 C2 -300 0 -314 -8 -332" fill="none" stroke={f("#a5bc2a")} strokeWidth={12} strokeLinecap="round" />
        <path d="M-8 -332 C-32 -388 -84 -396 -126 -372 C-102 -330 -56 -316 -8 -332Z M-8 -332 C-8 -380 22 -408 68 -404 C70 -358 40 -324 -8 -332Z" fill={leaf} {...pen} />
        <Eyes x1={-26} x2={56} y={-196} r={29} face={face} look={look} />
        <path d="M-74 -150 l-20 9 M96 -150 l16 8" stroke={f("#ff8a70")} strokeWidth={11} strokeLinecap="round" />
        <Lips x={18} y={-142} w={mouth === "shout" ? 30 : 20} mouth={mouth} />
        {scarf !== undefined && <path d="M-126 -112 C-60 -84 60 -84 126 -112 L122 -72 C60 -44 -60 -44 -122 -72Z" fill={f("#e8503f")} {...pen} />}
        <Limb d={front.d} w={34} fill={f("#9aabff")} line={10} />
        {hand(front)}
      </g>
    </G>
  );
}

const JUSTO_BODY = "M-150 -330 C-120 -372 120 -372 150 -330 C172 -260 150 -150 112 -96 L-112 -96 C-150 -150 -172 -260 -150 -330Z";
/** The badger: big, quiet and strong. `hood`: under a cloak, so nobody can see who it is. */
export function Justo({ x, y, s = 1, r = 0, flip, face = "calm", mouth = "flat", look, tone, arms = [[105, 85], [75, 95]], scarf = true, hood = false, eyes, wind = 0 }: Base & { arms?: [Arm, Arm]; scarf?: boolean; hood?: boolean; eyes?: string; wind?: number }) {
  const f = paint(tone);
  const back = joint(-140, -300, arms[0][0], arms[0][1], 104, 96);
  const front = joint(140, -300, arms[1][0], arms[1][1], 104, 96);
  const fist = (p: { x: number; y: number }) => <circle cx={p.x} cy={p.y} r={46} fill={f("#3a4056")} {...pen} />;
  const w = Math.sin(wind * 5) * 14;
  return (
    <G x={x} y={y} s={s} flip={flip}>
      <g transform={`rotate(${r} 0 -220)`}>
        <Limb d={back.d} w={66} fill={f("#6d7690")} />
        {fist(back)}
        <Limb d="M-66 -110 V-30" w={70} fill={f("#3a4056")} />
        <Limb d="M66 -110 V-30" w={70} fill={f("#3a4056")} />
        <path d={JUSTO_BODY} fill={f("#8d95ad")} {...pen} strokeWidth={13} />
        <path d="M-60 -330 C-86 -240 -76 -150 -50 -104 H50 C76 -150 86 -240 60 -330Z" fill={f("#fbfaf4")} />
        <path d="M-144 -322 C-166 -250 -146 -160 -108 -102 L-70 -102 C-110 -170 -120 -250 -104 -340Z" fill={f("#6d7690")} />
        {/* head */}
        <circle cx={-104} cy={-520} r={30} fill={f("#8d95ad")} {...pen} />
        <circle cx={104} cy={-520} r={30} fill={f("#8d95ad")} {...pen} />
        <path d="M-124 -460 C-128 -556 -70 -582 0 -582 C70 -582 128 -556 124 -460 C122 -404 74 -350 10 -350 C-60 -350 -120 -404 -124 -460Z" fill={f("#fbfaf4")} {...pen} strokeWidth={13} />
        <path d="M-94 -536 C-60 -546 -26 -536 -22 -500 C-18 -452 -40 -412 -74 -400 C-108 -420 -116 -490 -94 -536Z M104 -536 C70 -546 46 -536 42 -500 C38 -452 56 -412 86 -400 C112 -420 122 -490 104 -536Z" fill={f("#3a4056")} />
        <Eyes x1={-52} x2={70} y={-462} r={25} face={face} look={look} white={eyes ?? "#ffffff"} pupil={eyes ? eyes : INK} line={7} />
        <ellipse cx={14} cy={-420} rx={22} ry={15} fill={INK} />
        <Lips x={14} y={-392} w={22} mouth={mouth} />
        {/* cap */}
        {hood ? (
          <path d="M-150 -330 C-190 -470 -130 -640 20 -690 C130 -640 180 -470 150 -330 L128 -420 C120 -520 60 -566 0 -566 C-70 -566 -124 -520 -128 -420Z M-150 -340 C-230 -220 -230 -90 -210 -20 L-60 -60 V-300Z" fill={f("#1a1c30")} {...pen} />
        ) : (
          <>
        <path d="M-112 -530 C-118 -640 -60 -668 0 -668 C60 -668 118 -640 112 -530 C60 -556 -60 -556 -112 -530Z" fill={f("#2f56d8")} {...pen} />
        <path d="M-120 -526 C-60 -560 70 -560 150 -516 C120 -496 80 -508 40 -512 C-20 -516 -70 -510 -120 -526Z" fill={f("#1c3795")} {...pen} />
        <path d="M6 -642 l11 23 25 3 -18 18 5 25 -23 -12 -23 12 5 -25 -18 -18 25 -3Z" fill={f("#ffd23d")} {...pen} strokeWidth={6} />
          </>
        )}
        {scarf && (
          <>
            <path d={`M-90 -330 C-150 ${-320 + w} -190 ${-280 - w} -250 ${-300 + w} L-240 ${-232 + w} C-180 ${-220 - w} -130 ${-260 + w} -80 -276Z`} fill={f("#b93a2e")} {...pen} />
            <path d="M-128 -362 C-60 -326 70 -326 132 -362 L128 -300 C60 -268 -60 -268 -124 -300Z" fill={f("#e8503f")} {...pen} />
          </>
        )}
        <Limb d={front.d} w={66} fill={f("#8d95ad")} />
        {fist(front)}
      </g>
    </G>
  );
}

export function Hopo({ x, y, s = 1, r = 0, flip, face = "calm", mouth = "smile", look, tone, arms = [[130, 60], [50, 120]] }: Base & { arms?: [Arm, Arm] }) {
  const f = paint(tone);
  const back = joint(-84, -96, arms[0][0], arms[0][1], 48, 44);
  const front = joint(84, -96, arms[1][0], arms[1][1], 48, 44);
  return (
    <G x={x} y={y} s={s} flip={flip}>
      <g transform={`rotate(${r} 0 -90)`}>
        <Limb d={back.d} w={22} fill={f("#4f9f57")} line={9} />
        <path d="M-60 -14 H-128 M60 -14 H128" stroke={INK} strokeWidth={44} strokeLinecap="round" />
        <path d="M-60 -14 H-128 M60 -14 H128" stroke={f("#4f9f57")} strokeWidth={24} strokeLinecap="round" />
        <circle cx={-56} cy={-186} r={42} fill={f("#86d275")} {...pen} />
        <circle cx={62} cy={-186} r={42} fill={f("#86d275")} {...pen} />
        <path d="M-116 -90 C-120 -170 -70 -186 0 -186 C70 -186 120 -170 116 -90 C112 -24 70 -4 0 -4 C-70 -4 -112 -24 -116 -90Z" fill={f("#86d275")} {...pen} strokeWidth={13} />
        <path d="M-62 -40 C-60 -76 60 -76 66 -40 C58 -12 -54 -12 -62 -40Z" fill={f("#e2f5b4")} />
        <path d="M-104 -86 C-106 -40 -80 -16 -44 -12 C-74 -40 -84 -90 -72 -160 C-96 -146 -104 -120 -104 -86Z" fill={f("#4f9f57")} opacity=".55" />
        <Eyes x1={-52} x2={64} y={-188} r={27} face={face} look={look} brow={face === "angry" || face === "scared"} />
        <Lips x={10} y={-120} w={mouth === "shout" ? 34 : 34} mouth={mouth} />
        <path d="M-86 -116 l-10 6 M96 -116 l10 6" stroke={f("#ff8a70")} strokeWidth={13} strokeLinecap="round" />
        <Limb d={front.d} w={22} fill={f("#86d275")} line={9} />
      </g>
    </G>
  );
}

export function Duko({ x, y, s = 1, r = 0, flip, face = "calm", mouth = "smile", look, tone, wing = 0 }: Base & { wing?: number }) {
  const f = paint(tone);
  const open = mouth === "open" || mouth === "shout";
  return (
    <G x={x} y={y} s={s} r={r} flip={flip}>
      <path d="M-30 -30 V-6 h26 M30 -30 V-6 h26" fill="none" stroke={INK} strokeWidth={26} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M-30 -30 V-6 h26 M30 -30 V-6 h26" fill="none" stroke={f("#ff8a4c")} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M-150 -130 C-128 -96 -96 -104 -70 -118 C-30 -150 90 -140 98 -84 C102 -34 50 -20 0 -20 C-80 -20 -140 -50 -150 -130Z" fill={f("#ffd84f")} {...pen} strokeWidth={13} />
      <path d="M-130 -84 C-90 -40 20 -36 92 -66 C80 -30 40 -22 0 -22 C-70 -22 -114 -44 -130 -84Z" fill={f("#f0ac2e")} />
      <circle cx={44} cy={-184} r={72} fill={f("#ffd84f")} {...pen} strokeWidth={13} />
      <path d="M20 -254 C10 -286 34 -290 40 -262 C52 -290 76 -278 58 -250" fill={f("#ffd84f")} {...pen} strokeWidth={9} />
      {open && <path d="M92 -160 C116 -112 152 -124 158 -146Z" fill={f("#d9602a")} {...pen} strokeWidth={9} />}
      <path d="M90 -196 C126 -204 170 -190 178 -168 C150 -156 116 -152 90 -160Z" fill={f("#ff8a4c")} {...pen} strokeWidth={9} />
      <Eyes x1={28} x2={78} y={-206} r={19} face={face} look={look} line={7} brow={face !== "calm"} />
      <g transform={`rotate(${wing} -50 -96)`}>
        <path d="M-56 -112 C-10 -120 36 -96 30 -70 C10 -46 -60 -46 -96 -76Z" fill={f("#ffe98c")} {...pen} strokeWidth={9} />
      </g>
    </G>
  );
}

export function Lento({ x, y, s = 1, r = 0, flip, face = "calm", mouth = "flat", look, tone }: Base) {
  const f = paint(tone);
  return (
    <G x={x} y={y} s={s} r={r} flip={flip}>
      <path d="M96 -120 C104 -170 108 -200 112 -226 M146 -120 C156 -170 166 -196 176 -214" fill="none" stroke={INK} strokeWidth={34} strokeLinecap="round" />
      <path d="M96 -120 C104 -170 108 -200 112 -226 M146 -120 C156 -170 166 -196 176 -214" fill="none" stroke={f("#9fd8c0")} strokeWidth={14} strokeLinecap="round" />
      <path d="M-190 -4 C-150 -50 -60 -60 40 -50 C60 -90 70 -140 120 -146 C172 -148 186 -100 176 -60 C170 -20 140 -4 100 -4Z" fill={f("#9fd8c0")} {...pen} strokeWidth={13} />
      <circle cx={-30} cy={-130} r={104} fill={f("#ff9f7a")} {...pen} strokeWidth={13} />
      <path d="M-110 -70 C-60 -20 40 -40 68 -110 C70 -60 30 -30 -30 -30 C-70 -30 -96 -46 -110 -70Z" fill={f("#d9654e")} />
      <path d="M-30 -130 C-30 -156 8 -152 8 -122 C8 -84 -56 -78 -74 -122 C-84 -176 -20 -204 26 -176" fill="none" {...pen} stroke={f("#8c2f34")} strokeWidth={13} />
      <Eyes x1={112} x2={178} y={-236} r={27} face={face} look={look} brow={face !== "calm"} />
      <Lips x={136} y={-84} w={18} mouth={mouth} />
    </G>
  );
}

/** ODA the turtle, the oldest of the Old Guard. */
export function Oda({ x, y, s = 1, r = 0, flip, face = "calm", mouth = "flat", look, tone, crack = 0 }: Base & { crack?: number }) {
  const f = paint(tone);
  return (
    <G x={x} y={y} s={s} r={r} flip={flip}>
      <Limb d="M-110 -60 V-20 M90 -60 V-20" w={60} fill={f("#5d8a6a")} />
      <path d="M100 -120 C150 -150 160 -210 176 -240" fill="none" stroke={INK} strokeWidth={92} strokeLinecap="round" />
      <path d="M100 -120 C150 -150 160 -210 176 -240" fill="none" stroke={f("#7fb08a")} strokeWidth={68} strokeLinecap="round" />
      <circle cx={190} cy={-262} r={70} fill={f("#7fb08a")} {...pen} strokeWidth={13} />
      <path d="M-206 -70 C-206 -260 -90 -320 0 -320 C90 -320 150 -240 146 -70Z" fill={f("#3f5f86")} {...pen} strokeWidth={13} />
      <path d="M-206 -70 C-200 -130 -190 -170 -170 -210 C-150 -130 -60 -100 146 -100 V-70Z" fill={f("#2b4366")} />
      <path d="M-120 -250 L-60 -190 L-90 -90 M-60 -190 H50 L90 -90 M50 -190 L86 -270" fill="none" stroke={INK} strokeWidth={9} strokeLinejoin="round" />
      {crack > 0 && <path d="M20 -316 L-10 -250 L34 -220 L-14 -160 L30 -120 L6 -72 M-10 -250 L-70 -240 M34 -220 L92 -206" fill="none" stroke="#fff6d8" strokeWidth={9 * crack} strokeLinejoin="bevel" />}
      <path d="M-216 -70 H156" stroke={INK} strokeWidth={30} strokeLinecap="round" />
      <path d="M-216 -70 H156" stroke={f("#d8c48a")} strokeWidth={12} strokeLinecap="round" />
      <Eyes x1={176} x2={228} y={-276} r={20} face={face} look={look} line={7} />
      <Lips x={210} y={-236} w={17} mouth={mouth} />
      <path d="M170 -206 C180 -150 200 -140 214 -120 C226 -150 240 -180 240 -212 C220 -196 190 -196 170 -206Z" fill={f("#f0f0ea")} {...pen} strokeWidth={8} />
    </G>
  );
}

/** VELA the heron. */
export function Vela({ x, y, s = 1, r = 0, flip, face = "calm", mouth = "flat", look, tone, wings = 0 }: Base & { wings?: number }) {
  const f = paint(tone);
  return (
    <G x={x} y={y} s={s} flip={flip}>
      <g transform={`rotate(${r} 0 -260)`}>
        <path d="M-20 -190 V-8 h34 M30 -190 V-8 h34" fill="none" stroke={INK} strokeWidth={26} strokeLinecap="round" strokeLinejoin="round" />
        <path d="M-20 -190 V-8 h34 M30 -190 V-8 h34" fill="none" stroke={f("#d6a24a")} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
        <path d="M40 -300 C110 -350 0 -400 60 -470" fill="none" stroke={INK} strokeWidth={62} strokeLinecap="round" />
        <path d="M40 -300 C110 -350 0 -400 60 -470" fill="none" stroke={f("#e9ecf7")} strokeWidth={38} strokeLinecap="round" />
        <path d="M-150 -170 C-110 -300 10 -350 86 -290 C110 -230 60 -170 -10 -170 C-60 -170 -110 -180 -150 -170Z" fill={f("#b9c3e6")} {...pen} strokeWidth={13} />
        <path d="M110 -500 L250 -474 L108 -460Z" fill={f("#f2b23d")} {...pen} strokeWidth={9} />
        <circle cx={76} cy={-486} r={50} fill={f("#e9ecf7")} {...pen} strokeWidth={13} />
        <path d="M60 -532 C10 -560 -30 -550 -70 -520 C-30 -520 0 -514 32 -500Z" fill={f("#33407c")} {...pen} strokeWidth={9} />
        <Eyes x1={64} x2={104} y={-494} r={15} face={face} look={look} line={6} brow={face !== "calm"} />
        {mouth === "shout" && <path d="M112 -458 L210 -440 L112 -438Z" fill="#5a1030" {...pen} strokeWidth={8} />}
        <g transform={`rotate(${-wings} -10 -280)`}>
          <path d={wings ? "M10 -290 C-80 -330 -190 -330 -300 -260 L-240 -250 L-270 -210 L-200 -216 L-210 -176 L-130 -200 C-60 -200 0 -230 10 -290Z" : "M50 -290 C-20 -300 -110 -250 -160 -176 C-90 -190 20 -190 50 -290Z"} fill={f("#8391c9")} {...pen} />
        </g>
      </g>
    </G>
  );
}

/** BRISK the otter, the quick one. */
export function Brisk({ x, y, s = 1, r = 0, flip, face = "calm", mouth = "flat", look, tone, arms = [[110, 70], [70, 100]] }: Base & { arms?: [Arm, Arm] }) {
  const f = paint(tone);
  const back = joint(-62, -220, arms[0][0], arms[0][1], 62, 56);
  const front = joint(62, -220, arms[1][0], arms[1][1], 62, 56);
  return (
    <G x={x} y={y} s={s} flip={flip}>
      <g transform={`rotate(${r} 0 -170)`}>
        <Limb d="M-40 -60 C-110 -40 -150 -60 -190 -20" w={36} fill={f("#6b4430")} />
        <Limb d={back.d} w={32} fill={f("#6b4430")} />
        <Limb d="M-36 -70 V-16 M36 -70 V-16" w={40} fill={f("#6b4430")} />
        <path d="M-74 -240 C-60 -270 60 -270 74 -240 C92 -170 88 -100 62 -56 H-62 C-88 -100 -92 -170 -74 -240Z" fill={f("#9a6845")} {...pen} strokeWidth={13} />
        <path d="M-36 -240 C-46 -170 -44 -100 -30 -62 H30 C46 -100 46 -170 38 -240Z" fill={f("#e8c9a0")} />
        <circle cx={-66} cy={-352} r={20} fill={f("#6b4430")} {...pen} />
        <circle cx={66} cy={-352} r={20} fill={f("#6b4430")} {...pen} />
        <ellipse cx={0} cy={-312} rx={84} ry={70} fill={f("#9a6845")} {...pen} strokeWidth={13} />
        <ellipse cx={14} cy={-288} rx={50} ry={34} fill={f("#e8c9a0")} />
        <Eyes x1={-24} x2={48} y={-332} r={18} face={face} look={look} line={7} />
        <ellipse cx={14} cy={-306} rx={15} ry={10} fill={INK} />
        <Lips x={14} y={-286} w={17} mouth={mouth} />
        <path d="M-78 -246 C-30 -222 40 -222 78 -246 L76 -210 C40 -190 -30 -190 -76 -210Z" fill={f("#2f9e8f")} {...pen} />
        <Limb d={front.d} w={32} fill={f("#9a6845")} />
      </g>
    </G>
  );
}
