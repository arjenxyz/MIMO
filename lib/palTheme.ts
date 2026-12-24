import type { SpecialDay } from "./specialDays";

/** What Mimo wears and does on a special day, and what the pond shows then. */
export type PalTheme = {
  id: "winter" | "flag" | "sport" | "teacher" | "labour" | "remember" | "honour";
  hat?: "santa" | "cap" | "band";
  hand?: "flag" | "carnation";
  /** The cloth of the parachute. */
  silk?: "candy" | "flag";
  /** A quiet day: Mimo can be picked up, but there are no rockets and no jokes. */
  calm?: boolean;
  snow?: boolean;
  /** What stands on the water. */
  water?: "tree" | "flag";
  /** In the evening and at night. */
  fireworks?: boolean;
  /** What Mimo says first. */
  say: string[];
};

const WINTER: PalTheme = { id: "winter", hat: "santa", silk: "candy", snow: true, water: "tree", say: ["Look, it is snowing!", "Do you like my hat?", "Happy holidays!"] };
const FLAG: PalTheme = { id: "flag", hand: "flag", silk: "flag", water: "flag", say: ["Look at my flag!"] };
const REMEMBER: PalTheme = { id: "remember", hand: "flag", calm: true, say: ["Today we remember."] };

const DAYS: Record<string, PalTheme> = {
  yilbasi: { ...WINTER, fireworks: true },
  "23-nisan": FLAG,
  "19-mayis": { ...FLAG, id: "sport", hat: "band", say: ["I am ready to run!"] },
  "30-agustos": { ...FLAG, fireworks: true },
  "29-ekim": { ...FLAG, fireworks: true },
  "24-kasim": { id: "teacher", hat: "cap", say: ["Thank you, teachers!"] },
  "1-mayis": { id: "labour", hand: "carnation", say: ["Thank you, workers!"] },
  "12-mart": REMEMBER,
  "18-mart": REMEMBER,
  "15-temmuz": REMEMBER,
  "10-kasim": { ...REMEMBER, id: "honour", hand: "carnation" },
};

/** Winter clothes from 15 December to 5 January; a national day has its own. */
export function palTheme(at: { month: number; day: number }, today: SpecialDay | null): PalTheme | null {
  const own = today ? DAYS[today.id] : undefined;
  if (own) return today!.kind === "celebrate" ? { ...own, say: [today!.title, ...own.say] } : own;
  const winter = (at.month === 12 && at.day >= 15) || (at.month === 1 && at.day <= 5);
  return winter ? WINTER : null;
}
