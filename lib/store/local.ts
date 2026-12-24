"use client";

import type { Pack } from "@/lib/content/types";
import type { ReviewEntry } from "@/lib/engine/types";
import type { IrregularAttempt, IrregularFormProgress, IrregularSession } from "@/lib/engine/irregularLearning";
import { cleanReview } from "./validate";

/**
 * Everything a learner owns lives here first, signed in or not.
 * Signed-in learners also push it to the server (see sync.ts).
 */

const DB_NAME = "mimo";
const DB_VERSION = 2;

export type Goal = "academic" | "exam" | "faculty";

export type LocalSettings = {
  onboarded: boolean;
  goal: Goal | null;
  dailyNew: number;
  reviewCap: number;
  catchUpActive: boolean;
  activePackIds: string[];
  /** Extra new words the learner asked for on one day (Istanbul time). */
  extraDay?: string;
  extraNew?: number;
  /** The learner's first name, asked once at setup. It isn't changed after that. */
  name?: string;
};

export const DEFAULT_SETTINGS: LocalSettings = {
  onboarded: false,
  goal: null,
  dailyNew: 15,
  reviewCap: 120,
  catchUpActive: false,
  activePackIds: [],
};

export type DetAnswer = {
  id: string;
  itemId: number;
  kind: "read_complete" | "listen_type";
  correct: number;
  total: number;
  at: string;
};

type Stores = {
  reviews: ReviewEntry;
  packs: Pack;
  det: DetAnswer;
  kv: { key: string; value: unknown };
  irregularProgress: IrregularFormProgress & { ownerId: string };
  irregularAttempts: IrregularAttempt & { ownerId: string };
  irregularSessions: IrregularSession & { ownerId: string };
};

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("This browser can't save data on the device."));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("reviews")) {
        const s = db.createObjectStore("reviews", { keyPath: "id" });
        s.createIndex("synced", "synced");
      }
      if (!db.objectStoreNames.contains("packs")) db.createObjectStore("packs", { keyPath: "id" });
      if (!db.objectStoreNames.contains("det")) db.createObjectStore("det", { keyPath: "id" });
      if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv", { keyPath: "key" });
      if (!db.objectStoreNames.contains("irregularProgress")) db.createObjectStore("irregularProgress", { keyPath: "id" });
      if (!db.objectStoreNames.contains("irregularAttempts")) {
        const s = db.createObjectStore("irregularAttempts", { keyPath: "id" });
        s.createIndex("synced", "synced");
      }
      if (!db.objectStoreNames.contains("irregularSessions")) {
        const s = db.createObjectStore("irregularSessions", { keyPath: "id" });
        s.createIndex("synced", "synced");
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

/** Removes everything MIMO keeps on this device: the saved answers, packs and settings, and its small notes. */
export async function wipeDevice() {
  try {
    if (dbPromise) (await dbPromise).close();
  } catch {}
  dbPromise = null;
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith("mimo")) localStorage.removeItem(k);
    for (const k of Object.keys(sessionStorage)) if (k.startsWith("mimo")) sessionStorage.removeItem(k);
  } catch {}
  if (typeof indexedDB === "undefined") return;
  await new Promise<void>((resolve) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = req.onerror = req.onblocked = () => resolve();
  });
}

function wrap<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<K extends keyof Stores>(name: K, mode: IDBTransactionMode) {
  const db = await openDb();
  return db.transaction(name, mode).objectStore(name);
}

async function getAll<K extends keyof Stores>(name: K): Promise<Stores[K][]> {
  return wrap((await tx(name, "readonly")).getAll()) as Promise<Stores[K][]>;
}

// Writes still on their way to the disk. A reload waits for them (see whenSaved).
const pending = new Set<Promise<unknown>>();

function track<T>(p: Promise<T>): Promise<T> {
  pending.add(p);
  p.then(
    () => pending.delete(p),
    () => pending.delete(p)
  );
  return p;
}

/** Resolves once every write started so far has finished, or after `timeoutMs`. */
export async function whenSaved(timeoutMs = 4000) {
  const until = Date.now() + timeoutMs;
  // Writes can start others (an answer, then its settings); look twice.
  for (let round = 0; round < 3 && pending.size; round++) {
    const left = until - Date.now();
    if (left <= 0) return;
    await Promise.race([Promise.allSettled([...pending]), new Promise((r) => setTimeout(r, left))]);
  }
}

async function putMany<K extends keyof Stores>(name: K, rows: Stores[K][]) {
  if (!rows.length) return;
  await track(
    (async () => {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const t = db.transaction(name, "readwrite");
        const s = t.objectStore(name);
        for (const r of rows) s.put(r);
        t.oncomplete = () => resolve();
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error ?? new Error("aborted"));
      });
    })()
  );
}

// --- reviews -----------------------------------------------------------------

type StoredReview = ReviewEntry & { synced?: 0 | 1 };

function stripSynced(row: StoredReview): ReviewEntry {
  const copy = { ...row };
  delete copy.synced;
  return copy;
}

export async function allReviews(): Promise<ReviewEntry[]> {
  const rows = (await getAll("reviews")) as StoredReview[];
  return rows.map(stripSynced);
}

// An answer is first written to localStorage, which is synchronous, then to
// IndexedDB. If the page goes away in between (a reload for a new version, a
// refresh, a closed tab), the next start finishes the job. The answer's id is
// made once, so finishing twice never makes a second answer.
const OUTBOX = "mimo-outbox:";

function outbox(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export async function addReview(r: ReviewEntry) {
  const box = outbox();
  try {
    box?.setItem(OUTBOX + r.id, JSON.stringify(r));
  } catch {
    // Full or blocked storage: IndexedDB below is still the real save.
  }
  await putMany("reviews", [{ ...r, synced: 0 } as StoredReview]);
  try {
    box?.removeItem(OUTBOX + r.id);
  } catch {
    // Left behind, it is recovered once more and found already saved.
  }
}

/** Saves answers a page left half-written. Returns how many were added. */
export async function recoverOutbox(): Promise<number> {
  const box = outbox();
  if (!box) return 0;
  const keys: string[] = [];
  for (let i = 0; i < box.length; i++) {
    const k = box.key(i);
    if (k?.startsWith(OUTBOX)) keys.push(k);
  }
  if (!keys.length) return 0;
  const found: ReviewEntry[] = [];
  for (const k of keys) {
    let row: ReviewEntry | null = null;
    try {
      row = cleanReview(JSON.parse(box.getItem(k) ?? "null"));
    } catch {
      row = null;
    }
    if (row && k === OUTBOX + row.id) found.push(row);
  }
  const store = await tx("reviews", "readonly");
  const have = await Promise.all(found.map((r) => wrap(store.get(r.id))));
  const missing = found.filter((_, i) => !have[i]);
  await putMany("reviews", missing.map((r) => ({ ...r, synced: 0 }) as StoredReview));
  for (const k of keys) {
    try {
      box.removeItem(k);
    } catch {
      // Tried again next start.
    }
  }
  return missing.length;
}

export async function unsyncedReviews(): Promise<ReviewEntry[]> {
  const rows = (await getAll("reviews")) as StoredReview[];
  return rows.filter((r) => !r.synced).map(stripSynced);
}

export async function markSynced(ids: string[]) {
  const rows = (await getAll("reviews")) as StoredReview[];
  const set = new Set(ids);
  await putMany("reviews", rows.filter((r) => set.has(r.id)).map((r) => ({ ...r, synced: 1 }) as StoredReview));
}

export async function addRemoteReviews(rows: ReviewEntry[]) {
  await putMany("reviews", rows.map((r) => ({ ...r, synced: 1 }) as StoredReview));
}

/** Adds answers from a file. Those already here stay as they are; the rest go to the account with the next sync. */
export async function importReviews(rows: ReviewEntry[]): Promise<number> {
  const have = new Set((await getAll("reviews")).map((r) => r.id));
  const fresh = rows.filter((r) => !have.has(r.id));
  await putMany("reviews", fresh.map((r) => ({ ...r, synced: 0 }) as StoredReview));
  return fresh.length;
}

// --- packs -------------------------------------------------------------------

export async function localPacks(): Promise<Pack[]> {
  return getAll("packs");
}

export async function savePack(p: Pack) {
  await putMany("packs", [p]);
}

export async function getPack(id: string): Promise<Pack | undefined> {
  return wrap((await tx("packs", "readonly")).get(id)) as Promise<Pack | undefined>;
}

/** Removes the pack. Progress on its words stays, in case it is added again. */
export async function deletePack(id: string) {
  await wrap((await tx("packs", "readwrite")).delete(id));
  const s = await getSettings();
  await saveSettings({ ...s, activePackIds: s.activePackIds.filter((x) => x !== id) });
}

// --- DET answers ----------------------------------------------------------------

export async function addDetAnswer(a: DetAnswer) {
  await putMany("det", [a]);
}

export async function importDetAnswers(rows: DetAnswer[]) {
  const have = new Set((await getAll("det")).map((r) => r.id));
  await putMany("det", rows.filter((r) => !have.has(r.id)));
}

export async function detAnswers(): Promise<DetAnswer[]> {
  return getAll("det");
}

// --- irregular verb learning ---------------------------------------------------

export async function irregularProgress(ownerId: string | null = null): Promise<IrregularFormProgress[]> {
  return scopedRows(await getAll("irregularProgress"), ownerScope(ownerId));
}

export async function saveIrregularProgress(rows: IrregularFormProgress[], ownerId: string | null = null) {
  await putMany("irregularProgress", storeRows(rows, ownerScope(ownerId)));
}

export async function irregularAttempts(ownerId: string | null = null): Promise<IrregularAttempt[]> {
  const rows = scopedRows(await getAll("irregularAttempts"), ownerScope(ownerId));
  return rows.map((row) => { const copy = { ...row }; delete copy.synced; return copy; });
}

export async function addIrregularAttempt(row: IrregularAttempt, ownerId: string | null = null) {
  await putMany("irregularAttempts", storeRows([{ ...row, synced: false }], ownerScope(ownerId)));
}

export async function unsyncedIrregularAttempts(ownerId: string | null = null): Promise<IrregularAttempt[]> {
  return (await scopedRows(await getAll("irregularAttempts"), ownerScope(ownerId))).filter((row) => !row.synced);
}

export async function markIrregularAttemptsSynced(ids: string[], ownerId: string | null = null) {
  const rows = await scopedRows(await getAll("irregularAttempts"), ownerScope(ownerId));
  const selected = new Set(ids);
  await putMany("irregularAttempts", storeRows(rows.filter((row) => selected.has(row.id)).map((row) => ({ ...row, synced: true })), ownerScope(ownerId)));
}

export async function addRemoteIrregularAttempts(rows: IrregularAttempt[], ownerId: string | null = null) {
  await putMany("irregularAttempts", storeRows(rows.map((row) => ({ ...row, synced: true })), ownerScope(ownerId)));
}

export async function irregularSessions(ownerId: string | null = null): Promise<IrregularSession[]> {
  const rows = scopedRows(await getAll("irregularSessions"), ownerScope(ownerId));
  return rows.map((row) => { const copy = { ...row }; delete copy.synced; return copy; });
}

export async function saveIrregularSession(row: IrregularSession, ownerId: string | null = null) {
  await putMany("irregularSessions", storeRows([{ ...row, synced: false }], ownerScope(ownerId)));
}

export async function unsyncedIrregularSessions(ownerId: string | null = null): Promise<IrregularSession[]> {
  return (await scopedRows(await getAll("irregularSessions"), ownerScope(ownerId))).filter((row) => !row.synced);
}

export async function markIrregularSessionsSynced(ids: string[], ownerId: string | null = null) {
  const rows = await scopedRows(await getAll("irregularSessions"), ownerScope(ownerId));
  const selected = new Set(ids);
  await putMany("irregularSessions", storeRows(rows.filter((row) => selected.has(row.id)).map((row) => ({ ...row, synced: true })), ownerScope(ownerId)));
}

export async function addRemoteIrregularSessions(rows: IrregularSession[], ownerId: string | null = null) {
  await putMany("irregularSessions", storeRows(rows.map((row) => ({ ...row, synced: true })), ownerScope(ownerId)));
}

type LocalOwnerRow = { id: string; ownerId?: string };
function ownerScope(ownerId: string | null) { return ownerId ?? "guest"; }
function scopedId(ownerId: string, id: string) { return `${ownerId}::${id}`; }
function scopedRows<T extends LocalOwnerRow>(rows: T[], ownerId: string): (T & { ownerId: string })[] {
  const prefix = `${ownerId}::`;
  return rows
    .filter((row) => row.ownerId === ownerId || (ownerId === "guest" && !row.ownerId && !row.id.includes("::")))
    .map((row) => ({ ...row, id: row.id.startsWith(prefix) ? row.id.slice(prefix.length) : row.id, ownerId }));
}
function storeRows<T extends LocalOwnerRow>(rows: T[], ownerId: string) {
  return rows.map((row) => ({ ...row, id: scopedId(ownerId, row.id), ownerId }));
}

// --- key/value -------------------------------------------------------------------

async function kvGet<T>(key: string): Promise<T | undefined> {
  const row = (await wrap((await tx("kv", "readonly")).get(key))) as { value: T } | undefined;
  return row?.value;
}

async function kvSet(key: string, value: unknown) {
  await putMany("kv", [{ key, value }]);
}

export async function getSettings(): Promise<LocalSettings> {
  try {
    return { ...DEFAULT_SETTINGS, ...((await kvGet<LocalSettings>("settings")) ?? {}) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(s: LocalSettings) {
  await kvSet("settings", s);
}

export async function deviceId(): Promise<string> {
  const existing = await kvGet<string>("deviceId");
  if (existing) return existing;
  const id = crypto.randomUUID();
  await kvSet("deviceId", id);
  return id;
}

export async function lastPulledAt(): Promise<string | null> {
  return (await kvGet<string>("lastPulledAt")) ?? null;
}

export async function setLastPulledAt(at: string) {
  await kvSet("lastPulledAt", at);
}
