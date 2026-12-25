"use client";

import type { User } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { senseIndex, type Entry, type Pack, type Sense } from "@/lib/content/types";
import { applyReview, mergeReviews, replay } from "@/lib/engine/replay";
import { assessmentStates, isAssessmentReview, isScreeningReview, isVerificationReview, LEGACY_LEVEL_CHECK } from "@/lib/engine/assessment";
import type { AssessmentState } from "@/lib/engine/assessment";
import { createScheduler } from "@/lib/engine/scheduler";
import { studyDay } from "@/lib/engine/day";
import { planSession, type Plan, type SenseRef, type TodayCounts } from "@/lib/engine/session";
import { cardKey, type CardKey, type CardState, type Facet, type Grade, type ReviewEntry } from "@/lib/engine/types";
import { RETIRED_SAMPLES, SAMPLE_PACK } from "@/lib/content/sample";
import * as local from "./local";
import * as remote from "./remote";
import { firstName } from "@/lib/name";
import { knowsMimo } from "@/lib/tours";
import type { Backup } from "@/lib/backup";
import { flushIrregularLearning, importIrregularLearning } from "./irregularLearning";

export const LEVEL_CHECK = LEGACY_LEVEL_CHECK;

export type SenseInfo = { entry: Entry; sense: Sense };

type Ctx = {
  ready: boolean;
  error: string | null;
  user: User | null;
  /** True once we know whether someone is signed in (false offline or with no backend). */
  authKnown: boolean;
  /** The server says the signed-in account is a developer. */
  developer: boolean;
  settings: local.LocalSettings;
  packs: Pack[];
  reviews: ReviewEntry[];
  cards: Map<CardKey, CardState>;
  assessment: Map<string, AssessmentState>;
  senses: Map<string, SenseInfo>;
  queue: SenseRef[];
  today: TodayCounts;
  plan: (mode?: "full" | "short") => Plan;
  record: (r: { senseId: string; facet: Facet; grade: Grade; correct: boolean; answer?: string; ms: number }) => Promise<void>;
  updateSettings: (patch: Partial<local.LocalSettings>) => Promise<void>;
  recordMany: (entries: ReviewEntry[]) => Promise<void>;
  /** Lift today's limits after the learner reached them and chose to go on. */
  keepGoing: () => Promise<void>;
  /** Whether the account's setup has been looked up (always true without a backend). */
  setupChecked: boolean;
  addPack: (pack: Pack, activate?: boolean) => Promise<void>;
  removePack: (id: string) => Promise<void>;
  /** Puts a word in "My words", first in line for the next sessions. Signed-in only. */
  saveWord: (entry: Entry) => Promise<void>;
  removeWord: (entryId: string) => Promise<void>;
  sync: () => Promise<void>;
  /** Adds what is in a file to this device (and, with the next sync, to the account). Nothing here is removed. Returns how many answers were new. */
  loadBackup: (b: Backup) => Promise<number>;
  deviceId: string;
  /** Packs the developer has locked for now: not studied until they open again. */
  lockedPacks: Map<string, PackLock>;
  /** True once we know the learner's name, or know there is none to find (then it is asked). */
  nameChecked: boolean;
  /** Set the learner's name once, on this device and on the account when signed in. */
  saveName: (name: string) => Promise<void>;
};

/** The learner's own list, made from words they tap in the chat. Its words are kept on the account. */
export const MY_WORDS = "my-words";

function myWordsPack(entries: Entry[]): Pack {
  const senseIds = entries.flatMap((e) => e.senses.map((s) => s.id));
  return {
    id: MY_WORDS,
    name: "My words",
    description: "Words you saved from the community chat.",
    color: "#3b5bdb",
    kind: "user",
    version: 1,
    count: senseIds.length,
    updatedAt: new Date().toISOString(),
    senseIds,
    entries,
  };
}

export type PackLock = { reason: string | null; note: string | null };

const LearnerContext = createContext<Ctx | null>(null);

export function useLearner(): Ctx {
  const ctx = useContext(LearnerContext);
  if (!ctx) throw new Error("useLearner must be used inside LearnerProvider");
  return ctx;
}

/** New words one "Yine de devam et" adds: about one session's worth. */
export const EXTRA_ROUND = 20;

function extraToday(settings: local.LocalSettings, now: Date) {
  const on = settings.extraDay === studyDay(now);
  return { ...settings, extraNew: on ? (settings.extraNew ?? 0) : 0, reviewCapOff: on };
}

export function countToday(reviews: ReviewEntry[], now = new Date()): TodayCounts {
  const today = studyDay(now);
  const firstSeen = new Map<string, string>();
  let reviewsDone = 0;
  const newToday = new Set<string>();
  for (const r of reviews) {
    if (isScreeningReview(r)) continue;
    const key = `${r.senseId}::${r.facet}`;
    const day = studyDay(new Date(r.reviewedAt));
    if (isVerificationReview(r)) {
      if (day === today) reviewsDone++;
      continue;
    }
    if (!firstSeen.has(key)) {
      firstSeen.set(key, day);
      if (day === today && r.facet === "recognize") newToday.add(r.senseId);
    } else if (day === today) {
      reviewsDone++;
    }
  }
  return { newDone: newToday.size, reviewsDone };
}

export function LearnerProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authKnown, setAuthKnown] = useState(false);
  const [developer, setDeveloper] = useState(false);
  const [lockedPacks, setLockedPacks] = useState<Map<string, PackLock>>(() => new Map());
  // False until we know whether a signed-in account already has a setup to bring to this device.
  const [setupChecked, setSetupChecked] = useState(!remote.hasBackend);
  const userId = useRef<string | null>(null);
  const [nameChecked, setNameChecked] = useState(!remote.hasBackend);
  const [settings, setSettings] = useState<local.LocalSettings>(local.DEFAULT_SETTINGS);
  const [packs, setPacks] = useState<Pack[]>([]);
  const [reviews, setReviews] = useState<ReviewEntry[]>([]);
  const [cards, setCards] = useState<Map<CardKey, CardState>>(new Map());
  const [device, setDevice] = useState("");
  const scheduler = useMemo(() => createScheduler(), []);
  const syncing = useRef(false);
  const syncAgain = useRef(false);
  /** The account a sign-in or sign-out brought while a sync was running; undefined: nothing changed. */
  const nextUser = useRef<string | null | undefined>(undefined);
  const started = useRef(false);
  const syncRef = useRef<() => Promise<void>>(async () => {});

  // A signed-in learner opening MIMO on a new device or browser gets the packs and
  // numbers from their account. Accounts from before this was saved get their packs
  // back from the words they have already answered.
  const restoreSetup = useCallback(async (uid: string) => {
    const account = await remote.pullSetup(uid);
    let wanted = account.packs;
    if (!wanted.length) {
      const answered = [...new Set((await local.allReviews()).map((r) => r.senseId))];
      if (!answered.length) return;
      wanted = (await remote.packsForSenses(answered)).map((id) => ({ id, active: true }));
    }
    if (!wanted.length) return;
    const offered = await remote.officialPacks({ includeHidden: true });
    const have = new Set((await local.localPacks()).map((p) => p.id));
    const restored: string[] = [];
    for (const w of wanted) {
      const meta = offered.find((m) => m.id === w.id);
      if (!meta) continue;
      if (!have.has(w.id)) await local.savePack(await remote.downloadPack(meta));
      restored.push(w.id);
    }
    if (!restored.length) return;
    const s = await local.getSettings();
    if (s.onboarded) return;
    const active = wanted.filter((w) => w.active && restored.includes(w.id)).map((w) => w.id);
    const next: local.LocalSettings = {
      ...s,
      onboarded: true,
      activePackIds: [...new Set([...s.activePackIds, ...(active.length ? active : restored)])],
      ...(account.packs.length && account.dailyNew ? { dailyNew: account.dailyNew } : {}),
      ...(account.packs.length && account.reviewCap ? { reviewCap: account.reviewCap } : {}),
    };
    await local.saveSettings(next);
    setSettings(next);
    setPacks(await local.localPacks());
  }, []);

  const pushSetup = useCallback(async () => {
    const uid = userId.current;
    if (!uid) return;
    try {
      const s = await local.getSettings();
      if (!s.onboarded) return;
      const packs = (await local.localPacks())
        .filter((p) => p.kind === "official" && p.id !== SAMPLE_PACK.id)
        .map((p) => ({ id: p.id, active: s.activePackIds.includes(p.id) }));
      await remote.pushSetup(uid, { dailyNew: s.dailyNew, reviewCap: s.reviewCap, packs });
    } catch {
      // Offline: the next sync sends it.
    }
  }, []);

  // The account's name comes first. An account with no name takes the one chosen on this
  // device, or else the first name its Google sign-in gave. With none of these, the app asks.
  const syncName = useCallback(async (u: User) => {
    const s = await local.getSettings();
    let name = await remote.myName(u.id);
    if (!name) {
      const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
      const google = [meta.full_name, meta.name].find((v) => typeof v === "string" && v.trim()) as string | undefined;
      const pick = s.name ?? firstName(google);
      if (pick) {
        try {
          name = await remote.setMyName(pick);
        } catch {
          // A name the account won't take (from before the letters-only rule) stays on this device only.
        }
      }
    }
    if (name && name !== s.name) {
      const next = { ...(await local.getSettings()), name };
      await local.saveSettings(next);
      setSettings(next);
    }
  }, []);

  const saveName = useCallback(async (name: string) => {
    const next = { ...(await local.getSettings()), name };
    await local.saveSettings(next);
    setSettings(next);
    if (userId.current) {
      try {
        const kept = await remote.setMyName(name);
        if (kept !== name) {
          const fixed = { ...(await local.getSettings()), name: kept };
          await local.saveSettings(fixed);
          setSettings(fixed);
        }
      } catch {
        // Offline: the next sync gives the account this device's name.
      }
    }
  }, []);

  // The account decides what is in "My words"; the device keeps a copy for offline study.
  const syncMyWords = useCallback(async () => {
    const ids = await remote.savedWordIds();
    if (!ids) return;
    const old = await local.getPack(MY_WORDS);
    const have = new Map((old?.entries ?? []).map((e) => [e.id, e]));
    if (old && old.entries.length === ids.length && ids.every((id, i) => old.entries[i].id === id)) return;
    if (!ids.length) {
      if (old) await local.deletePack(MY_WORDS);
    } else {
      const entries: Entry[] = [];
      for (const id of ids) {
        const e = have.get(id) ?? (await remote.entryById(id));
        if (e) entries.push(e);
      }
      if (!entries.length) return;
      await local.savePack(myWordsPack(entries));
      const s = await local.getSettings();
      if (!old && !s.activePackIds.includes(MY_WORDS)) await local.saveSettings({ ...s, activePackIds: [MY_WORDS, ...s.activePackIds] });
    }
    setPacks(await local.localPacks());
    setSettings(await local.getSettings());
  }, []);

  const sync = useCallback(async () => {
    if (!remote.hasBackend) return;
    // A sign-in can land while an earlier sync is still running; run once more after it.
    if (syncing.current) {
      syncAgain.current = true;
      return;
    }
    syncing.current = true;
    try {
      const u = await remote.currentUser();
      const same = u !== null && userId.current === u.id;
      userId.current = u?.id ?? null;
      // Know the developer flag before saying auth is known, so gated pages don't bounce.
      const dev = u ? await remote.isDeveloper() : false;
      // Without an answer the same account keeps what it had.
      setDeveloper((had) => dev ?? (same && had));
      setUser(u);
      setAuthKnown(true);
      if (!u) {
        setNameChecked(true);
        return;
      }
      try {
        await syncName(u);
      } catch {
        // Offline: the device's name, if any, stays in use.
      }
      setNameChecked(true);
      const outgoing = await local.unsyncedReviews();
      const pushed = await remote.pushReviews(u.id, outgoing);
      await local.markSynced(pushed);
      const since = await local.lastPulledAt();
      const pulled = await remote.pullReviews(since);
      if (!since) {
        const mine = new Set(outgoing.map((r) => r.id));
        if (pulled.some((r) => !mine.has(r.id))) knowsMimo();
      }
      if (pulled.length) {
        await local.addRemoteReviews(pulled);
        await local.setLastPulledAt(new Date().toISOString());
        const merged = mergeReviews(await local.allReviews(), []);
        setReviews(merged);
        setCards(replay(merged, scheduler));
      } else if (!since) {
        await local.setLastPulledAt(new Date().toISOString());
      }
      if (!(await local.getSettings()).onboarded) await restoreSetup(u.id);
      setSetupChecked(true);
      await syncMyWords().catch(() => undefined);
      await pushSetup();
    } catch {
      // Offline or signed out: local data is still complete; try again later.
    } finally {
      syncing.current = false;
      setSetupChecked(true);
      setNameChecked(true);
      const other = nextUser.current !== undefined && nextUser.current !== userId.current;
      nextUser.current = undefined;
      if (syncAgain.current || other) {
        syncAgain.current = false;
        void syncRef.current();
      }
    }
  }, [scheduler, restoreSetup, pushSetup, syncName, syncMyWords]);
  syncRef.current = sync;

  // Official packs grow as new words go live. Download a newer version once
  // per visit; the device copy keeps working offline in between. Packs of a
  // retired list are removed; review history stays, as with any removed pack.
  const refreshOfficial = useCallback(async () => {
    try {
      let installed = (await local.localPacks()).filter((p) => p.kind === "official");
      if (installed.some((p) => RETIRED_SAMPLES.includes(p.id))) {
        for (const p of installed) {
          if (!RETIRED_SAMPLES.includes(p.id)) continue;
          const s = await local.getSettings();
          await local.savePack(SAMPLE_PACK);
          if (s.activePackIds.includes(p.id) && !s.activePackIds.includes(SAMPLE_PACK.id)) {
            await local.saveSettings({ ...s, activePackIds: [...s.activePackIds, SAMPLE_PACK.id] });
          }
          await local.deletePack(p.id);
        }
        installed = (await local.localPacks()).filter((p) => p.kind === "official");
        setPacks(await local.localPacks());
        setSettings(await local.getSettings());
      }
      if (!installed.length || !remote.hasBackend) return;
      const served = installed.filter((p) => p.id !== SAMPLE_PACK.id);
      const existing = await remote.existingOfficialIds(served.map((p) => p.id));
      const retired = served.filter((p) => !existing.has(p.id));
      if (retired.length) {
        for (const p of retired) await local.deletePack(p.id);
        installed = installed.filter((p) => !retired.includes(p));
        setPacks((prev) => prev.filter((p) => !retired.some((r) => r.id === p.id)));
        setSettings(await local.getSettings());
      }
      if (!installed.length) return;
      const latest = await remote.officialPacks({ includeHidden: true });
      setLockedPacks(new Map(latest.filter((m) => m.locked).map((m) => [m.id, { reason: m.lockReason ?? null, note: m.lockNote ?? null }])));
      for (const old of installed) {
        const meta = latest.find((m) => m.id === old.id);
        if (!meta || meta.version <= old.version) continue;
        const fresh = await remote.downloadPack(meta);
        await local.savePack(fresh);
        setPacks((prev) => prev.map((p) => (p.id === fresh.id ? fresh : p)));
      }
    } catch {
      // Offline: try again next visit.
    }
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        // Answers a reload or a closed tab left half-written are saved first.
        await local.recoverOutbox().catch(() => 0);
        const [s, p, r, d] = await Promise.all([local.getSettings(), local.localPacks(), local.allReviews(), local.deviceId()]);
        if (!alive) return;
        const sorted = mergeReviews(r, []);
        // Setup that stopped after the packs were added still counts as done.
        if (!s.onboarded && s.activePackIds.some((id) => id !== MY_WORDS && p.some((x) => x.id === id))) {
          s.onboarded = true;
          await local.saveSettings(s);
        }
        setSettings(s);
        setPacks(p);
        setReviews(sorted);
        setCards(replay(sorted, scheduler));
        setDevice(d);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Saved data on this device couldn't be read.");
      } finally {
        if (alive) setReady(true);
      }
      if (!alive) return;
      started.current = true;
      void sync();
      void refreshOfficial();
    })();
    const onOnline = () => void sync();
    window.addEventListener("online", onOnline);
    // Sign-in finishes in the page (ArjenHub) or in another tab, so listen for it instead of
    // waiting for a reload. Only a change of account counts; token refreshes are ignored.
    const listener = remote.supabase()?.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION") return;
      const id = session?.user?.id ?? null;
      // Supabase asks that no auth call is awaited inside this callback.
      setTimeout(() => {
        // The first sync is still to come and finds this account by itself.
        if (!started.current) return;
        // It is running: afterwards it looks if this is another account.
        if (syncing.current) nextUser.current = id;
        else if (id !== userId.current) void sync();
      }, 0);
    });
    return () => {
      alive = false;
      window.removeEventListener("online", onOnline);
      listener?.data.subscription.unsubscribe();
    };
  }, [scheduler, sync, refreshOfficial]);

  const senses = useMemo(() => senseIndex(packs.flatMap((p) => p.entries)), [packs]);
  const assessment = useMemo(() => assessmentStates(reviews), [reviews]);

  const queue = useMemo<SenseRef[]>(() => {
    const seen = new Set<string>();
    const out: SenseRef[] = [];
    const active = settings.activePackIds.map((id) => packs.find((p) => p.id === id)).filter((p): p is Pack => !!p);
    for (const p of active) {
      if (lockedPacks.has(p.id)) continue;
      for (const id of p.senseIds) {
        if (seen.has(id) || !senses.has(id)) continue;
        seen.add(id);
        out.push({ senseId: id, hasRecall: senses.get(id)!.sense.hasRecall });
      }
    }
    return out;
  }, [packs, senses, settings.activePackIds, lockedPacks]);

  const today = useMemo(() => countToday(reviews), [reviews]);

  const plan = useCallback(
    (mode: "full" | "short" = "full") =>
      planSession({
        cards,
        queue,
        now: new Date(),
        settings: extraToday(settings, new Date()),
        today,
        mode,
        scheduler,
        assessment,
        available: (id) => senses.has(id),
        wordOf: (id) => senses.get(id)?.entry.id,
      }),
    [cards, queue, settings, today, scheduler, senses, assessment],
  );

  const updateSettings = useCallback(
    async (patch: Partial<local.LocalSettings>) => {
      const next = { ...(await local.getSettings()), ...patch };
      await local.saveSettings(next);
      setSettings(next);
      if ("dailyNew" in patch || "reviewCap" in patch || "activePackIds" in patch || "onboarded" in patch) void pushSetup();
    },
    [pushSetup],
  );

  // "Yine de devam et": one more round of new words today, and no review cap today.
  const keepGoing = useCallback(async () => {
    const s = await local.getSettings();
    const day = studyDay(new Date());
    const before = s.extraDay === day ? (s.extraNew ?? 0) : 0;
    await updateSettings({ extraDay: day, extraNew: before + EXTRA_ROUND });
  }, [updateSettings]);

  const record = useCallback<Ctx["record"]>(
    async (r) => {
      const entry: ReviewEntry = {
        id: crypto.randomUUID(),
        senseId: r.senseId,
        facet: r.facet,
        grade: r.grade,
        correct: r.correct,
        answer: r.answer,
        ms: Math.round(r.ms),
        reviewedAt: new Date().toISOString(),
        deviceId: device,
      };
      await local.addReview(entry);
      setReviews((prev) => [...prev, entry]);
      setCards((prev) => {
        const next = new Map(prev);
        if (!isAssessmentReview(entry)) applyReview(next, entry, scheduler);
        return next;
      });
    },
    [device, scheduler],
  );

  const recordMany = useCallback(
    async (entries: ReviewEntry[]) => {
      for (const e of entries) await local.addReview(e);
      const merged = mergeReviews(await local.allReviews(), []);
      setReviews(merged);
      setCards(replay(merged, scheduler));
    },
    [scheduler],
  );

  const addPack = useCallback(
    async (pack: Pack, activate = true) => {
      await local.savePack(pack);
      setPacks((prev) => [...prev.filter((p) => p.id !== pack.id), pack]);
      if (activate) {
        const s = await local.getSettings();
        if (!s.activePackIds.includes(pack.id)) await updateSettings({ activePackIds: [...s.activePackIds, pack.id] });
      }
    },
    [updateSettings],
  );

  const saveWord = useCallback(async (entry: Entry) => {
    await remote.saveWordId(entry.id);
    const old = await local.getPack(MY_WORDS);
    await local.savePack(myWordsPack([entry, ...(old?.entries ?? []).filter((e) => e.id !== entry.id)]));
    const s = await local.getSettings();
    await local.saveSettings({ ...s, activePackIds: [MY_WORDS, ...s.activePackIds.filter((x) => x !== MY_WORDS)] });
    setPacks(await local.localPacks());
    setSettings(await local.getSettings());
  }, []);

  const removeWord = useCallback(async (entryId: string) => {
    await remote.removeWordIds([entryId]);
    const left = ((await local.getPack(MY_WORDS))?.entries ?? []).filter((e) => e.id !== entryId);
    if (left.length) await local.savePack(myWordsPack(left));
    else await local.deletePack(MY_WORDS);
    setPacks(await local.localPacks());
    setSettings(await local.getSettings());
  }, []);

  const removePack = useCallback(async (id: string) => {
    // Taken off the account first, or the next sync would bring the list back.
    if (id === MY_WORDS && userId.current) await remote.removeWordIds(((await local.getPack(id))?.entries ?? []).map((e) => e.id)).catch(() => undefined);
    await local.deletePack(id);
    if (userId.current) void remote.forgetPack(userId.current, id).catch(() => undefined);
    setPacks((prev) => prev.filter((p) => p.id !== id));
    setSettings(await local.getSettings());
  }, []);

  const loadBackup = useCallback(
    async (b: Backup) => {
      const added = await local.importReviews(b.answers);
      await local.importDetAnswers(b.practice);
      await importIrregularLearning(userId.current, b.irregular);

      // Packs of the file that aren't here yet are downloaded; without internet they are left out.
      const have = new Set((await local.localPacks()).map((p) => p.id));
      const wanted = [...new Set([...b.settings.activePackIds, ...b.packIds])].filter((id) => !have.has(id) && id !== MY_WORDS);
      try {
        const offered = wanted.length ? await remote.officialPacks({ includeHidden: true }) : [];
        for (const id of wanted) {
          const meta = offered.find((m) => m.id === id);
          if (!meta || meta.locked) continue;
          await local.savePack(await remote.downloadPack(meta));
          have.add(id);
        }
      } catch {
        // Offline.
      }
      const s = await local.getSettings();
      const active = [...new Set([...s.activePackIds, ...b.settings.activePackIds.filter((id) => have.has(id))])];
      // A new device takes the daily numbers too; one that is in use keeps its own.
      const numbers = s.onboarded ? {} : { ...(b.settings.dailyNew !== undefined ? { dailyNew: b.settings.dailyNew } : {}), ...(b.settings.reviewCap !== undefined ? { reviewCap: b.settings.reviewCap } : {}) };
      const next = { ...s, ...numbers, activePackIds: active, onboarded: s.onboarded || active.length > 0 };
      await local.saveSettings(next);

      const merged = mergeReviews(await local.allReviews(), []);
      setReviews(merged);
      setCards(replay(merged, scheduler));
      setPacks(await local.localPacks());
      setSettings(next);
      void sync();
      void flushIrregularLearning(userId.current).catch(() => undefined);
      return added;
    },
    [scheduler, sync],
  );

  const value: Ctx = {
    loadBackup,
    ready,
    error,
    user,
    authKnown,
    setupChecked,
    developer,
    settings,
    packs,
    reviews,
    cards,
    assessment,
    senses,
    queue,
    today,
    plan,
    record,
    recordMany,
    updateSettings,
    keepGoing,
    addPack,
    removePack,
    saveWord,
    removeWord,
    sync,
    deviceId: device,
    lockedPacks,
    nameChecked,
    saveName,
  };

  return <LearnerContext.Provider value={value}>{children}</LearnerContext.Provider>;
}

export { cardKey };
