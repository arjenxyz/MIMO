import type { ReviewEntry } from "./engine/types";
import { STAGE_THRESHOLDS, VERB_FORMS, type IrregularAttempt, type IrregularFormProgress, type IrregularSession } from "./engine/irregularLearning";
import type { DetAnswer, LocalSettings } from "./store/local";
import { cleanReview } from "./store/validate";

/** The file "Download my data" makes, and "Load my data" reads. */
export type Backup = {
  exportedAt: string | null;
  account: string | null;
  settings: { dailyNew?: number; reviewCap?: number; activePackIds: string[] };
  packIds: string[];
  answers: ReviewEntry[];
  practice: DetAnswer[];
  irregular: { progress: IrregularFormProgress[]; attempts: IrregularAttempt[]; sessions: IrregularSession[] };
};

export const MAX_BACKUP = 60 * 1024 * 1024;

const PACK_ID = /^[\w:.\-]{1,160}$/;

type Raw = Record<string, unknown>;
const isRaw = (x: unknown): x is Raw => !!x && typeof x === "object" && !Array.isArray(x);
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const text = (x: unknown, max = 200): x is string => typeof x === "string" && x.length > 0 && x.length <= max;
const num = (x: unknown, low: number, high: number): x is number => typeof x === "number" && Number.isFinite(x) && x >= low && x <= high;
const time = (x: unknown): x is string => typeof x === "string" && !Number.isNaN(Date.parse(x));
const timeOrNull = (x: unknown) => x === null || time(x);
const stage = (x: unknown) => typeof x === "string" && Object.prototype.hasOwnProperty.call(STAGE_THRESHOLDS, x);
const form = (x: unknown) => (VERB_FORMS as unknown[]).includes(x);
/** Ids of words and packs, like "sample:ice cream#1": one short line of ordinary signs. */
const ID = /^[\p{L}\p{N} _:.#'’/&+\-]{1,160}$/u;

function practiceRow(x: unknown): x is DetAnswer {
  return isRaw(x) && text(x.id) && num(x.itemId, 0, 1e12) && (x.kind === "read_complete" || x.kind === "listen_type") && num(x.correct, 0, 1e4) && num(x.total, 0, 1e4) && time(x.at);
}
function progressRow(x: unknown): x is IrregularFormProgress {
  return (
    isRaw(x) &&
    text(x.id) &&
    text(x.verb) &&
    form(x.form) &&
    isRaw(x.stages) &&
    Object.entries(x.stages).every(([k, v]) => stage(k) && isRaw(v) && num(v.attempts, 0, 1e6) && num(v.correct, 0, 1e6) && num(v.bestScore, 0, 1) && typeof v.passed === "boolean") &&
    num(x.intervalDays, 0, 1e5) &&
    num(x.repetitions, 0, 1e6) &&
    num(x.lapses, 0, 1e6) &&
    timeOrNull(x.dueAt) &&
    timeOrNull(x.lastReviewedAt) &&
    time(x.updatedAt)
  );
}
function attemptRow(x: unknown): x is IrregularAttempt {
  return (
    isRaw(x) &&
    text(x.id) &&
    text(x.sessionId) &&
    text(x.verb) &&
    stage(x.stage) &&
    form(x.form) &&
    text(x.exerciseType) &&
    typeof x.answer === "string" &&
    x.answer.length <= 400 &&
    typeof x.expected === "string" &&
    x.expected.length <= 400 &&
    typeof x.correct === "boolean" &&
    typeof x.hintUsed === "boolean" &&
    num(x.ms, 0, 2_147_483_647) &&
    time(x.at)
  );
}
function sessionRow(x: unknown): x is IrregularSession {
  return isRaw(x) && text(x.id) && stage(x.stage) && Array.isArray(x.verbIds) && x.verbIds.every((v) => text(v)) && time(x.startedAt) && timeOrNull(x.finishedAt) && num(x.correct, 0, 1e6) && num(x.total, 0, 1e6);
}

/** Reads a file and keeps only what is whole and safe. Null: this is not a MIMO file. */
export function readBackup(file: string, now = Date.now()): Backup | null {
  let raw: unknown;
  try {
    raw = JSON.parse(file);
  } catch {
    return null;
  }
  if (!isRaw(raw) || raw.app !== "MIMO" || !Array.isArray(raw.answers)) return null;
  const seen = new Set<string>();
  const answers: ReviewEntry[] = [];
  for (const x of raw.answers) {
    const r = cleanReview(x);
    // An answer from the future would push its word far away.
    if (!r || seen.has(r.id) || !ID.test(r.senseId) || Date.parse(r.reviewedAt) > now + 86_400_000) continue;
    seen.add(r.id);
    answers.push({ ...r, deviceId: r.deviceId.slice(0, 80) });
  }
  const s = isRaw(raw.settings) ? raw.settings : {};
  const irregular = isRaw(raw.irregular) ? raw.irregular : {};
  const ids = (x: unknown[]) => [...new Set(x.filter((v): v is string => typeof v === "string" && PACK_ID.test(v)))].slice(0, 200);
  return {
    exportedAt: time(raw.exportedAt) ? raw.exportedAt : null,
    account: text(raw.account, 320) ? raw.account : null,
    settings: {
      ...(num(s.dailyNew, 0, 100) ? { dailyNew: Math.round(s.dailyNew) } : {}),
      ...(num(s.reviewCap, 20, 500) ? { reviewCap: Math.round(s.reviewCap) } : {}),
      activePackIds: ids(list(s.activePackIds)),
    },
    packIds: ids(list(raw.packs).map((p) => (isRaw(p) ? p.id : null))),
    answers,
    practice: list(raw.practice).filter(practiceRow),
    irregular: {
      progress: list(irregular.progress).filter(progressRow),
      attempts: list(irregular.attempts).filter(attemptRow),
      sessions: list(irregular.sessions).filter(sessionRow),
    },
  };
}

type Saved = {
  account: string | null;
  settings: LocalSettings;
  packs: { id: string; name: string; count: number }[];
  answers: ReviewEntry[];
  practice: DetAnswer[];
  irregular: Backup["irregular"];
};

export function writeBackup(s: Saved, now = new Date()): string {
  return JSON.stringify(
    {
      app: "MIMO",
      exportedAt: now.toISOString(),
      account: s.account,
      settings: s.settings,
      packs: s.packs.map((p) => ({ id: p.id, name: p.name, words: p.count })),
      answers: s.answers,
      practice: s.practice,
      irregular: s.irregular,
    },
    null,
    2,
  );
}
