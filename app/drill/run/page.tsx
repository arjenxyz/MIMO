"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  answerDrill,
  buildDrill,
  drillKey,
  drillQuestion,
  nextDrill,
  startDrill,
  type DrillDirMode,
  type DrillState,
} from "@/lib/engine/drill";
import { useLearner } from "@/lib/store/LearnerProvider";
import { clearDraft, isInt, isObj, isStr, loadDraft, saveDraft } from "@/lib/store/draft";
import { Icon } from "../../ui/Icon";
import { Loading } from "../../ui/Loading";
import { DrawnTick } from "../../ui/setup/SetupBits";
import { SpeakButton } from "../../ui/SpeakButton";
import { ROUND_SIZES, oxford, packTitle, saveRoundSize, seenSenses, sourceLabel, sourcePacks, sourceSenses, storedRoundSize, weakestFirst } from "../source";

const NEXT_AFTER_RIGHT_MS = 550;

// A round in progress, kept for this tab so a reload or maintenance does not start it over.
const DRAFT = "drill";
type DrillDraft = { state: DrillState; total: number; answeredCurrent: boolean; startedAt: number };

function isDrillDraft(x: unknown): x is DrillDraft {
  if (!isObj(x) || !isObj(x.state) || !isInt(x.total) || typeof x.answeredCurrent !== "boolean" || typeof x.startedAt !== "number") return false;
  const st = x.state;
  return (
    Array.isArray(st.queue) &&
    st.queue.length > 0 &&
    st.queue.length < 5000 &&
    st.queue.every((c) => isObj(c) && isStr(c.senseId) && (c.dir === "en-tr" || c.dir === "tr-en")) &&
    isInt(st.index) &&
    st.index < st.queue.length &&
    Array.isArray(st.missed) &&
    st.missed.every(isStr) &&
    isInt(st.answered) &&
    isInt(st.firstTry)
  );
}

export default function DrillRunPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Run />
    </Suspense>
  );
}

function Run() {
  const params = useSearchParams();
  const router = useRouter();
  const { ready, packs, cards, senses, settings, deviceId } = useLearner();
  const src = params.get("src") ?? "active";
  const dir = (["mix", "en-tr", "tr-en"].includes(params.get("dir") ?? "") ? params.get("dir") : "mix") as DrillDirMode;
  const size = params.has("n") ? Number(params.get("n")) : storedRoundSize();
  const onlySeen = params.get("seen") === "1";
  const round = params.get("r") ?? "0";

  const [state, setState] = useState<DrillState | null>(null);
  const [total, setTotal] = useState(0);
  const [picked, setPicked] = useState<{ option: string; correct: boolean } | null>(null);
  const startedAt = useRef(Date.now());
  const [elapsed, setElapsed] = useState(0);

  const pool = useMemo(() => [...senses.values()], [senses]);

  // The pack filter lives on the end screen, so the first tap starts questions straight away.
  const [nextPack, setNextPack] = useState(src.startsWith("pack:") ? src.slice(5) : "");
  const [nextSize, setNextSize] = useState(() => ((ROUND_SIZES as readonly number[]).includes(size) ? size : storedRoundSize()));
  const packChoices = useMemo(() => {
    if (!ready || !onlySeen || src.startsWith("ids:")) return [];
    const seen = seenSenses(cards);
    return sourcePacks("active", packs, settings.activePackIds)
      .map((p) => ({ id: p.id, title: packTitle(p), n: sourceSenses([p], seen).length }))
      .filter((p) => p.n > 0)
      .sort((a, b) => {
        const x = oxford(a.id), y = oxford(b.id);
        return x && y ? x.level.localeCompare(y.level) || x.part - y.part : a.title.localeCompare(b.title, "tr");
      });
  }, [ready, onlySeen, src, cards, packs, settings.activePackIds]);

  const draftKey = params.toString();
  useEffect(() => {
    if (!ready) return;
    const saved = loadDraft(DRAFT, draftKey, deviceId, isDrillDraft);
    if (saved) {
      const d = saved.data;
      // An answer already counted moves on to the next card, never counted twice.
      setState(d.answeredCurrent ? nextDrill(d.state) : d.state);
      setTotal(d.total);
      setPicked(null);
      startedAt.current = d.startedAt;
      return;
    }
    const ids = src.startsWith("ids:")
      ? src.slice(4).split(",").filter((id) => senses.has(id))
      : sourceSenses(sourcePacks(src, packs, settings.activePackIds), onlySeen ? seenSenses(cards) : null).filter((id) => senses.has(id));
    const n = size > 0 ? size : ids.length;
    const deck = buildDrill(onlySeen ? weakestFirst(ids, cards, n) : ids, dir, n);
    setState(startDrill(deck));
    setTotal(deck.length);
    setPicked(null);
    startedAt.current = Date.now();
    // Built once per round; later progress changes must not reshuffle it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, round]);

  const card = state?.queue[state.index];
  const info = card ? senses.get(card.senseId) : undefined;
  const cardKey = card ? `${state!.index}:${drillKey(card)}` : "";
  const question = useMemo(
    () => (card && info ? drillQuestion(card, info, pool) : null),
    // A new question only when the position or the card changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cardKey]
  );
  const done = !!state && state.index >= state.queue.length;

  useEffect(() => {
    if (!state || !deviceId) return;
    if (done) clearDraft(DRAFT);
    else saveDraft(DRAFT, draftKey, deviceId, { state, total, answeredCurrent: !!picked, startedAt: startedAt.current } satisfies DrillDraft);
  }, [state, total, picked, done, draftKey, deviceId]);

  useEffect(() => {
    if (done) setElapsed(Date.now() - startedAt.current);
  }, [done]);

  const advance = useCallback(() => {
    setPicked(null);
    setState((s) => (s ? nextDrill(s) : s));
  }, []);

  const pick = useCallback(
    (option: string) => {
      if (!question || picked) return;
      const correct = option === question.answer;
      setPicked({ option, correct });
      setState((s) => (s ? answerDrill(s, correct) : s));
    },
    [question, picked]
  );

  useEffect(() => {
    if (picked?.correct) {
      const t = setTimeout(advance, NEXT_AFTER_RIGHT_MS);
      return () => clearTimeout(t);
    }
  }, [picked, advance]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!question) return;
      if (picked && !picked.correct && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        advance();
        return;
      }
      const n = Number(e.key);
      if (!picked && n >= 1 && n <= question.options.length) pick(question.options[n - 1]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [question, picked, pick, advance]);

  // A card whose word left the device is passed over.
  useEffect(() => {
    if (state && card && !info) setState(nextDrill(state));
  }, [state, card, info]);

  if (!ready || !state) return <Loading />;

  const title = src.startsWith("ids:") ? "Your misses" : sourceLabel(src, packs);
  const exitHref = src.startsWith("pack:") ? `/packs/${encodeURIComponent(src.slice(5))}` : "/";

  if (total === 0)
    return (
      <div className="mx-auto flex min-h-[100dvh] max-w-[560px] flex-col justify-center gap-4 px-5 py-10">
        <h1 className="headword text-[32px] leading-tight">No words to review yet.</h1>
        <p className="text-mute">Once you learn a few words {src.startsWith("pack:") ? "from this pack" : "from your packs"}, you can review them quickly here.</p>
        <div className="flex flex-wrap gap-2">
          <Link href="/study" className="btn btn-primary">Learn words</Link>
          <Link href={exitHref} className="btn btn-ghost" onClick={() => clearDraft(DRAFT)}>Go back</Link>
        </div>
      </div>
    );

  if (done) {
    const pct = Math.round((state.firstTry / total) * 100);
    const missed = state.missed
      .map((k) => {
        const [senseId, d] = k.split("::");
        const i = senses.get(senseId);
        return i ? { key: k, senseId, dir: d, lemma: i.entry.lemma, tr: i.sense.tr } : null;
      })
      .filter(Boolean) as { key: string; senseId: string; dir: string; lemma: string; tr: string }[];
    const secs = Math.round(elapsed / 1000);
    const again = (next: Record<string, string>) => {
      const q = new URLSearchParams({ src, dir, n: String(src.startsWith("ids:") ? size : nextSize), seen: onlySeen ? "1" : "0", ...next, r: String(Number(round) + 1) });
      router.replace(`/drill/run?${q.toString()}`);
    };
    return (
      <div className="mx-auto flex min-h-[100dvh] max-w-[560px] flex-col px-5 py-10 pop">
        <DrawnTick className="mm-pop h-20 w-20" />
        <p className="mm-write mt-4 -rotate-1 font-hand text-[23px] leading-none text-co">round done · {title}</p>
        <h1 className="headword mt-2 text-[40px] leading-tight">
          {pct === 100 ? "All right the first time." : pct >= 80 ? "You're doing really well." : "It will stick as you review."}
        </h1>
        <dl className="stagger mt-8 grid grid-cols-3 gap-3">
          {[
            { k: "First try", v: `${pct}%`, tint: "bg-ok/25", tilt: "-rotate-2" },
            { k: "Words", v: String(total), tint: "bg-co/15", tilt: "rotate-1" },
            { k: "Time", v: secs >= 60 ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}` : `${secs} s`, tint: "bg-hl", tilt: "-rotate-1" },
          ].map((d) => (
            <div key={d.k} className={`rounded-[20px] border-2 border-ink p-3.5 shadow-[3px_4px_0_0_rgb(var(--ink)/0.9)] ${d.tint} ${d.tilt}`}>
              <dt className="text-[13px] font-semibold">{d.k}</dt>
              <dd className="headword mt-1 text-[28px] leading-none tabular-nums">{d.v}</dd>
            </div>
          ))}
        </dl>

        {missed.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-2 -rotate-1 font-hand text-[22px] font-semibold leading-none text-co">ones you missed · {missed.length}</h2>
            <ul className="divide-y divide-line overflow-hidden rounded-[22px] border-2 border-line">
              {missed.map((m) => (
                <li key={m.key} className="flex items-center gap-3 px-4 py-3">
                  <span className="min-w-0 flex-1 truncate"><b>{m.lemma}</b> <span lang="tr" className="text-mute">· {m.tr}</span></span>
                  <span className="chip shrink-0">{m.dir === "en-tr" ? "EN → TR" : "TR → EN"}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-8 flex flex-col gap-2">
          {missed.length > 0 && (
            <button type="button" className="btn btn-primary w-full" onClick={() => again({ src: `ids:${[...new Set(missed.map((m) => m.senseId))].join(",")}`, n: "0", seen: "0" })}>
              Review my misses
            </button>
          )}
          {packChoices.length > 1 || src.startsWith("pack:") ? (
            <label className="flex items-center justify-between gap-3 px-1 pt-2">
              <span className="text-[15px] text-mute">Next round</span>
              <select className="input w-auto max-w-[65%] min-h-[44px]" value={nextPack} onChange={(e) => setNextPack(e.target.value)}>
                <option value="">All packs</option>
                {packChoices.map((c) => (
                  <option key={c.id} value={c.id}>{c.title} · {c.n}</option>
                ))}
              </select>
            </label>
          ) : null}
          {!src.startsWith("ids:") && (
            <div className="flex items-center justify-between gap-3 px-1 pb-1">
              <span id="round-size" className="text-[15px] text-mute">Questions</span>
              <div role="group" aria-labelledby="round-size" className="flex rounded-xl border border-line p-1">
                {ROUND_SIZES.map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={nextSize === n}
                    onClick={() => {
                      setNextSize(n);
                      saveRoundSize(n);
                    }}
                    className={`tap min-h-[40px] min-w-[52px] rounded-lg px-3 text-[15px] font-semibold tabular-nums transition-colors ${
                      nextSize === n ? "bg-co text-white dark:text-paper" : "text-mute hover:text-ink"
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          )}
          <button
            type="button"
            className={`btn w-full ${missed.length ? "btn-ghost" : "btn-primary"}`}
            onClick={() => again(src.startsWith("ids:") ? {} : { src: nextPack ? `pack:${nextPack}` : "active" })}
          >
            New round
          </button>
          <Link href={exitHref} className="btn btn-ghost w-full" onClick={() => clearDraft(DRAFT)}>Finish</Link>
        </div>
        <p className="mt-6 text-[14px] text-mute">Quick review doesn&apos;t change your daily review plan. Words still come up when they&apos;re due.</p>
      </div>
    );
  }

  const progress = Math.min(state.index, state.queue.length) / state.queue.length;

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-[640px] flex-col px-4 pb-6 pt-3 md:pt-8">
      <header className="flex items-center gap-3">
        <Link
          href={exitHref}
          onClick={() => clearDraft(DRAFT)}
          aria-label="End round"
          className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-line bg-paper hover:border-ink/50"
        >
          <Icon name="close" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate font-hand text-[17px] leading-none text-co">quick review · {title}</p>
          <div
            className="mt-1.5 h-4 overflow-hidden rounded-full border-2 border-ink bg-paper p-[2px]"
            role="progressbar"
            aria-label="Progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
          >
            <div className="h-full min-w-[8px] rounded-full bg-co transition-[width] duration-500 ease-out" style={{ width: `${progress * 100}%` }} />
          </div>
        </div>
        <span className="shrink-0 -rotate-2 rounded-lg border-2 border-ink bg-hl px-2 py-0.5 text-[13px] font-bold tabular-nums">
          {state.firstTry} / {total}
        </span>
      </header>

      {question && (
        <div className="flex flex-1 flex-col pt-8 pop" key={cardKey}>
          <p className="mm-write -rotate-1 font-hand text-[22px] leading-none text-co">{question.dir === "en-tr" ? "English → Turkish" : "Turkish → English"}</p>
          <div className="mt-3 flex items-center justify-between gap-3 rounded-[24px] border-2 border-ink bg-paper p-5 shadow-[4px_5px_0_0_rgb(var(--ink)/0.9)]">
            <div className="min-w-0">
              <h1 lang={question.dir === "en-tr" ? "en" : "tr"} className={`headword break-words leading-tight ${question.dir === "en-tr" ? "text-[42px]" : "text-[32px]"}`}>{question.prompt}</h1>
              {question.ipa && <p className="text-mute">{question.ipa}</p>}
            </div>
            {question.dir === "en-tr" && <SpeakButton text={question.prompt} />}
          </div>
          <p className="mt-5 -rotate-1 font-hand text-[23px] leading-none">{question.ask}</p>
          <div className="mt-3 flex flex-col gap-2.5">
            {question.options.map((opt, i) => {
              const isAnswer = opt === question.answer;
              const isPicked = picked?.option === opt;
              const tone = picked
                ? isAnswer
                  ? "border-ok bg-okbg"
                  : isPicked
                    ? "border-bad bg-badbg"
                    : "border-line opacity-50"
                : "border-line hover:-translate-y-0.5 hover:border-ink/50";
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={!!picked}
                  onClick={() => pick(opt)}
                  className={`tap press flex min-h-[60px] items-center gap-3 rounded-[18px] border-2 bg-paper px-3.5 text-left text-[17px] font-medium transition-[transform,border-color,opacity] duration-200 ${tone}`}
                >
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 text-[13px] font-bold ${
                      picked && isAnswer ? "border-ok bg-ok text-white" : picked && isPicked ? "border-bad bg-bad text-white" : "border-ink bg-hl/60 text-ink"
                    } ${i % 2 ? "rotate-3" : "-rotate-3"}`}
                  >
                    {picked && isAnswer ? "✓" : picked && isPicked ? "✕" : i + 1}
                  </span>
                  <span lang={question.dir === "en-tr" ? "tr" : "en"} className="min-w-0 flex-1">
                    {opt}
                  </span>
                </button>
              );
            })}
          </div>

          {picked && !picked.correct && info && (
            <div className="mt-auto pt-6">
              <div className="rounded-[22px] border-2 border-bad/60 bg-badbg px-4 py-3.5 text-bad pop" role="status">
                <p className="flex items-center gap-2.5">
                  <span className="mm-pop grid h-8 w-8 shrink-0 -rotate-6 place-items-center rounded-full border-2 border-current bg-paper" aria-hidden="true">
                    <Icon name="close" size={16} />
                  </span>
                  <span className="mm-write font-hand text-[25px] font-semibold leading-none">The answer</span>
                </p>
                <p className="mt-2 text-ink"><b>{info.entry.lemma}</b> <span lang="tr" className="text-ink/80">{info.sense.tr}</span></p>
                <p className="mt-1 text-[14px] text-ink/70">It will come back in a few questions.</p>
              </div>
              <button type="button" autoFocus className="btn btn-primary press mt-4 w-full gap-2" onClick={advance}>
                Next <Icon name="arrow" size={18} />
              </button>
            </div>
          )}
          {picked?.correct && (
            <p className="mm-write mt-5 flex items-center gap-2 font-hand text-[26px] font-semibold leading-none text-ok" role="status">
              <span className="grid h-8 w-8 -rotate-6 place-items-center rounded-full border-2 border-current bg-okbg text-[15px]" aria-hidden="true">
                ✓
              </span>
              Right
            </p>
          )}
        </div>
      )}
    </div>
  );
}
