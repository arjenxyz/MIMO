"use client";

import type { Pack } from "@/lib/content/types";
import type { ReviewEntry } from "@/lib/engine/types";

/**
 * Everything a learner owns lives here first, signed in or not.
 * Signed-in learners also push it to the server (see sync.ts).
 */

const DB_NAME = "mimo";
const DB_VERSION = 1;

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
};

export const DEFAULT_SETTINGS: LocalSettings = {
  onboarded: false,
  goal: null,
  dailyNew: 50,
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
};

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("Bu tarayıcı yerel depolamayı desteklemiyor."));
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
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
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

async function putMany<K extends keyof Stores>(name: K, rows: Stores[K][]) {
  if (!rows.length) return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const t = db.transaction(name, "readwrite");
    const s = t.objectStore(name);
    for (const r of rows) s.put(r);
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
  });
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

export async function addReview(r: ReviewEntry) {
  await putMany("reviews", [{ ...r, synced: 0 } as StoredReview]);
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

export async function detAnswers(): Promise<DetAnswer[]> {
  return getAll("det");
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
