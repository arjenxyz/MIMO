import type { IrregularAttempt, IrregularFormProgress, IrregularSession } from "@/lib/engine/irregularLearning";
import * as local from "./local";
import * as remote from "./remote";

export type IrregularLearningData = { progress: IrregularFormProgress[]; attempts: IrregularAttempt[]; sessions: IrregularSession[] };

function mergeProgress(localRows: IrregularFormProgress[], remoteRows: IrregularFormProgress[]) {
  const map = new Map<string, IrregularFormProgress>();
  for (const row of [...remoteRows, ...localRows]) {
    const existing = map.get(row.id);
    if (!existing || row.updatedAt >= existing.updatedAt) map.set(row.id, row);
  }
  return [...map.values()];
}

function mergeById<T extends { id: string }>(a: T[], b: T[]) {
  const map = new Map<string, T>();
  for (const row of [...a, ...b]) map.set(row.id, { ...map.get(row.id), ...row });
  return [...map.values()];
}

export async function readIrregularLearning(userId: string | null): Promise<IrregularLearningData> {
  const [progress, attempts, sessions] = await Promise.all([
    local.irregularProgress(userId), local.irregularAttempts(userId), local.irregularSessions(userId),
  ]);
  if (!userId || !remote.hasBackend) return { progress, attempts, sessions };
  try {
    const cloud = await remote.pullIrregularLearning();
    const merged = {
      progress: mergeProgress(progress, cloud.progress),
      attempts: mergeById(attempts, cloud.attempts),
      sessions: mergeById(sessions, cloud.sessions),
    };
    await local.saveIrregularProgress(merged.progress, userId);
    await local.addRemoteIrregularAttempts(cloud.attempts, userId);
    await local.addRemoteIrregularSessions(cloud.sessions, userId);
    await uploadIrregularLearning(userId, merged);
    return merged;
  } catch {
    // Keep working offline; local progress will sync on a later visit.
    return { progress, attempts, sessions };
  }
}

export async function saveIrregularLearning(
  userId: string | null,
  rows: IrregularFormProgress[],
  newAttempts: IrregularAttempt[],
  session?: IrregularSession
) {
  const progress = rows.map((row) => ({ ...row, synced: false }));
  await local.saveIrregularProgress(progress, userId);
  for (const attempt of newAttempts) await local.addIrregularAttempt(attempt, userId);
  if (session) await local.saveIrregularSession({ ...session, synced: false }, userId);
}

/** Adds the verbs from a file: the newer state of a form wins, answers and sessions are added once. */
export async function importIrregularLearning(userId: string | null, data: IrregularLearningData) {
  const [progress, attempts, sessions] = await Promise.all([local.irregularProgress(userId), local.irregularAttempts(userId), local.irregularSessions(userId)]);
  const now = new Map(progress.map((r) => [r.id, r]));
  const newer = data.progress.filter((r) => !now.has(r.id) || r.updatedAt > now.get(r.id)!.updatedAt).map((r) => ({ ...r, synced: false }));
  await local.saveIrregularProgress(newer, userId);
  const haveAttempts = new Set(attempts.map((r) => r.id));
  for (const a of data.attempts) if (!haveAttempts.has(a.id)) await local.addIrregularAttempt(a, userId);
  const haveSessions = new Set(sessions.map((r) => r.id));
  for (const s of data.sessions) if (!haveSessions.has(s.id)) await local.saveIrregularSession(s, userId);
}

export async function flushIrregularLearning(userId: string | null) {
  if (!userId || !remote.hasBackend) return;
  const data = {
    progress: await local.irregularProgress(userId),
    attempts: await local.unsyncedIrregularAttempts(userId),
    sessions: await local.unsyncedIrregularSessions(userId),
  };
  await uploadIrregularLearning(userId, data);
}

async function uploadIrregularLearning(userId: string, data: IrregularLearningData) {
  try {
    const pushed = await remote.pushIrregularLearning(userId, data);
    await Promise.all([
      local.markIrregularAttemptsSynced(pushed.attemptIds, userId),
      local.markIrregularSessionsSynced(pushed.sessionIds, userId),
      local.saveIrregularProgress(data.progress.map((row) => ({ ...row, synced: true })), userId),
    ]);
  } catch {
    // IndexedDB is the offline queue. Keep the unsynced rows for the next visit.
  }
}
