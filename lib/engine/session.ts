import { createEmptyCard, type FSRS } from "ts-fsrs";
import { facetsFor, openFacets } from "./facets";
import { createScheduler } from "./scheduler";
import { isVerificationDue, type AssessmentState } from "./assessment";
import { cardKey, FACETS, type CardKey, type CardState, type Facet } from "./types";

export type SessionItem =
  | { kind: "intro"; senseId: string }
  | { kind: "question"; senseId: string; facet: Facet; isNew: boolean; recap?: boolean }
  | { kind: "verification"; senseId: string; confirmation: number };

export type SenseRef = { senseId: string; hasRecall: boolean };

export type SessionSettings = {
  dailyNew: number;
  reviewCap: number;
  /** Kept between days so new words stay paused until the backlog is small. */
  catchUpActive: boolean;
  /** New words added for today on top of dailyNew ("Yine de devam et"). */
  extraNew?: number;
  /** Today the learner chose to go on, so reviews are not capped. */
  reviewCapOff?: boolean;
};

export type TodayCounts = { newDone: number; reviewsDone: number };

export const SESSION_LENGTH = { full: 40, short: 12 } as const;
export const BACKLOG_PAUSE = 150;
export const BACKLOG_RESUME = 30;
export const UNLOCK_DELAY_MS = 20 * 3600 * 1000;
/** Other items between a new word's card and its first question. */
export const FIRST_QUESTION_GAP = 3;

export type Plan = {
  items: SessionItem[];
  dueTotal: number;
  dueToday: number;
  newToday: number;
  catchUpActive: boolean;
  /** Days needed to clear the backlog at the daily cap. */
  daysToClear: number;
  /** Nothing left today only because a daily limit was reached; more is waiting. */
  limitReached: boolean;
};

/** Nothing harder than an open facet, and the lower facet goes first. */
function facetRank(f: Facet) {
  return FACETS.indexOf(f);
}

export function planSession(opts: {
  cards: Map<CardKey, CardState>;
  /** Senses from active packs, in study order. */
  queue: SenseRef[];
  now: Date;
  settings: SessionSettings;
  today: TodayCounts;
  mode?: "full" | "short";
  scheduler?: FSRS;
  assessment?: Map<string, AssessmentState>;
  /**
   * Whether a sense's entry is on the device. Cards of senses whose pack was
   * removed wait quietly (their progress is kept) and come back with the pack.
   */
  available?: (senseId: string) => boolean;
  /** The word a sense belongs to. Used to teach one new meaning of a word per session. */
  wordOf?: (senseId: string) => string | undefined;
}): Plan {
  const { cards, queue, now, settings, today } = opts;
  const scheduler = opts.scheduler ?? createScheduler();
  const limit = SESSION_LENGTH[opts.mode ?? "full"];
  const hasRecall = new Map(queue.map((s) => [s.senseId, s.hasRecall]));

  // 1. Due cards, with facets that are not open yet left out.
  const due: { state: CardState; r: number }[] = [];
  for (const state of cards.values()) {
    if (state.card.due.getTime() > now.getTime()) continue;
    if (opts.available && !opts.available(state.senseId)) continue;
    const open = openFacets(cards, state.senseId, hasRecall.get(state.senseId) ?? true);
    if (!open.includes(state.facet)) continue;
    due.push({ state, r: scheduler.get_retrievability(state.card, now, false) });
  }

  // Unopened facets of seen senses that just became available are due now too.
  // They wait at least a day after the facet below was last answered.
  for (const s of queue) {
    if (opts.available && !opts.available(s.senseId)) continue;
    if (!cards.has(cardKey(s.senseId, facetsFor(s.hasRecall)[0]))) continue;
    const order = openFacets(cards, s.senseId, s.hasRecall);
    for (let k = 1; k < order.length; k++) {
      const f = order[k];
      const below = cards.get(cardKey(s.senseId, order[k - 1]))?.card.last_review;
      const ready = below ? below.getTime() + UNLOCK_DELAY_MS <= now.getTime() : false;
      if (ready && !cards.has(cardKey(s.senseId, f))) {
        due.push({
          state: { senseId: s.senseId, facet: f, card: createEmptyCard(now), lapses: 0, leech: false },
          r: 1,
        });
      }
    }
  }

  const verifications = [...(opts.assessment ?? [])]
    .filter(([senseId, state]) => (opts.available ? opts.available(senseId) : true) && isVerificationDue(state, now))
    .sort((a, b) => Date.parse(a[1].dueAt!) - Date.parse(b[1].dueAt!));
  const dueTotal = due.length + verifications.length;
  const catchUpActive =
    dueTotal > BACKLOG_PAUSE ? true : dueTotal < BACKLOG_RESUME ? false : settings.catchUpActive;
  const reviewRoom = settings.reviewCapOff ? Infinity : Math.max(0, settings.reviewCap - today.reviewsDone);
  const verificationItems: SessionItem[] = verifications
    .slice(0, Math.min(reviewRoom, limit))
    .map(([senseId, state]) => ({ kind: "verification", senseId, confirmation: state.confirmations + 1 }));

  // Salvageable first: the cards still most likely to be remembered.
  // For one sense, only the lowest due facet is asked today.
  due.sort((a, b) => b.r - a.r || facetRank(a.state.facet) - facetRank(b.state.facet));
  const seenSense = new Set<string>();
  const lowestFirst = [...due].sort((a, b) => facetRank(a.state.facet) - facetRank(b.state.facet));
  const allowed = new Set<string>();
  for (const d of lowestFirst) {
    if (seenSense.has(d.state.senseId)) continue;
    seenSense.add(d.state.senseId);
    allowed.add(cardKey(d.state.senseId, d.state.facet));
  }
  const reviews = due
    .filter((d) => allowed.has(cardKey(d.state.senseId, d.state.facet)))
    .slice(0, Math.min(Math.max(0, reviewRoom - verificationItems.length), limit - verificationItems.length))
    .map((d) => ({ kind: "question", senseId: d.state.senseId, facet: d.state.facet, isNew: false }) as SessionItem);
  const reviewItems = [...verificationItems, ...reviews];

  // 2. New senses, unless catching up.
  const newRoom = catchUpActive ? 0 : Math.max(0, settings.dailyNew + (settings.extraNew ?? 0) - today.newDone);
  // A word with several meanings is taught one meaning per session, in order:
  // the next meaning waits for a later session.
  const started = (s: SenseRef) => cards.has(cardKey(s.senseId, facetsFor(s.hasRecall)[0]));
  const wordTaken = new Set<string>();
  const assessmentWords = new Set(
    [...(opts.assessment ?? [])]
      .filter(([, state]) => state.status === "review" || state.status === "known")
      .map(([senseId]) => opts.wordOf?.(senseId))
      .filter((word): word is string => word !== undefined)
  );
  // Words marked "Emin değilim" in the scan, or that failed a check, are taught
  // first, with their teaching card, and count toward the daily new words.
  const toLearn: SenseRef[] = [];
  const untouched: SenseRef[] = [];
  for (const s of queue) {
    const word = opts.wordOf?.(s.senseId);
    if (started(s)) continue;
    if (word !== undefined && assessmentWords.has(word)) continue;
    const state = opts.assessment?.get(s.senseId);
    if (state?.status === "review" || state?.status === "known") continue;
    (state?.status === "learning" ? toLearn : untouched).push(s);
  }
  const fresh: (SenseRef & { isNew: boolean })[] = [];
  for (const s of [...toLearn, ...untouched]) {
    if (fresh.length >= newRoom) break;
    const word = opts.wordOf?.(s.senseId);
    if (word !== undefined) {
      if (wordTaken.has(word)) continue;
      wordTaken.add(word);
    }
    fresh.push({ ...s, isNew: true });
  }
  // A new sense takes three places: its card, its first question and, at the end, a written recall.
  const perNew = (s: SenseRef & { isNew: boolean }) => (s.isNew ? 2 : 1) + (s.hasRecall ? 1 : 0);
  const picked: (SenseRef & { isNew: boolean })[] = [];
  let room = limit - reviewItems.length;
  for (const s of fresh) {
    if (perNew(s) > room) break;
    picked.push(s);
    room -= perNew(s);
  }

  // 3. Interleave: one new sense after every three reviews. The first question about a new
  // word waits a few places after its card, so it is answered from memory, not from the card.
  const items: SessionItem[] = [];
  const waiting: { at: number; item: SessionItem }[] = [];
  const push = (item: SessionItem) => {
    items.push(item);
    for (let w = waiting.findIndex((x) => x.at <= items.length); w >= 0; w = waiting.findIndex((x) => x.at <= items.length)) {
      items.push(waiting[w].item);
      waiting.splice(w, 1);
    }
  };
  let ri = 0;
  let ni = 0;
  while (ri < reviewItems.length || ni < picked.length) {
    for (let k = 0; k < 3 && ri < reviewItems.length; k++) push(reviewItems[ri++]);
    if (ni < picked.length) {
      const s = picked[ni++];
      const question: SessionItem = { kind: "question", senseId: s.senseId, facet: facetsFor(s.hasRecall)[0], isNew: s.isNew };
      if (s.isNew) {
        push({ kind: "intro", senseId: s.senseId });
        waiting.push({ at: items.length + FIRST_QUESTION_GAP, item: question });
      } else push(question);
    }
  }
  for (const w of waiting) items.push(w.item);

  // 4. To close the session, today's new words once more, written this time (Turkish to English).
  for (const s of picked) {
    if (s.isNew && s.hasRecall) items.push({ kind: "question", senseId: s.senseId, facet: "recall", isNew: false, recap: true });
  }

  return {
    items,
    dueTotal,
    dueToday: Math.min(dueTotal, reviewRoom),
    newToday: catchUpActive ? 0 : fresh.length,
    catchUpActive,
    daysToClear: settings.reviewCap > 0 ? Math.ceil(dueTotal / settings.reviewCap) : 0,
    limitReached:
      items.length === 0 &&
      ((!catchUpActive && newRoom === 0 && toLearn.length + untouched.length > 0) || (reviewRoom === 0 && dueTotal > 0)),
  };
}

/** Wrong answers come back after this many other questions. */
export const RETRY_GAP = 4;
/** A question is asked at most this many times in one session, so a hard word can't keep the session going. */
export const MAX_TRIES = 3;

export function requeueAfterMiss(items: SessionItem[], index: number): SessionItem[] {
  const item = items[index];
  if (!item || item.kind !== "question") return items;
  const same = items.filter((x) => x.kind === "question" && x.senseId === item.senseId && x.facet === item.facet).length;
  if (same >= MAX_TRIES) return items;
  const copy = [...items];
  const at = Math.min(copy.length, index + 1 + RETRY_GAP);
  copy.splice(at, 0, { ...item, isNew: false });
  return copy;
}
