"use client";

import { KeyboardEvent, useEffect, useMemo, useRef } from "react";
import { extractGaps, isClozeAnswerCorrect, normalizeClozeLetter, parseClozePassage, type ClozeGap } from "@/lib/detCloze";

type Props = {
  questionText: string;
  fallbackAnswer?: string;
  values: Record<string, string>;
  onChange: (gapId: string, value: string) => void;
  disabled?: boolean;
  showResults?: boolean;
};

function readChars(serialized: string, length: number) {
  return Array.from({ length }, (_, i) => {
    const c = serialized[i];
    return c && c !== "·" ? c : "";
  });
}

function writeChars(chars: string[]) {
  return chars.map((c) => c || "·").join("");
}

export function ClozePassage({
  questionText,
  fallbackAnswer,
  values,
  onChange,
  disabled,
  showResults,
}: Props) {
  const parts = useMemo(
    () => parseClozePassage(questionText, fallbackAnswer),
    [fallbackAnswer, questionText]
  );
  const gaps = useMemo(() => extractGaps(parts), [parts]);
  const inputRefs = useRef<Record<string, Array<HTMLInputElement | null>>>({});

  function focusCell(gapId: string, letterIndex: number) {
    // Move focus at once so fast typing doesn't drop letters; retry next frame in case the box isn't mounted yet.
    const go = () => {
      const el = inputRefs.current[gapId]?.[letterIndex];
      if (!el) return false;
      el.focus();
      el.select();
      return true;
    };
    if (!go()) requestAnimationFrame(go);
  }

  useEffect(() => {
    const first = gaps[0];
    if (!first || disabled) return;
    focusCell(first.id, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only autofocus when passage changes
  }, [disabled, questionText]);

  function focusNext(gap: ClozeGap, letterIndex: number) {
    if (letterIndex < gap.missing.length - 1) {
      focusCell(gap.id, letterIndex + 1);
      return;
    }
    const gi = gaps.findIndex((g) => g.id === gap.id);
    const nextGap = gaps[gi + 1];
    if (nextGap) focusCell(nextGap.id, 0);
  }

  function focusPrev(gap: ClozeGap, letterIndex: number) {
    if (letterIndex > 0) {
      focusCell(gap.id, letterIndex - 1);
      return;
    }
    const gi = gaps.findIndex((g) => g.id === gap.id);
    const prevGap = gaps[gi - 1];
    if (prevGap) focusCell(prevGap.id, prevGap.missing.length - 1);
  }

  function setLetter(gap: ClozeGap, letterIndex: number, raw: string) {
    const ch = normalizeClozeLetter(raw);
    const chars = readChars(values[gap.id] || "", gap.missing.length);
    chars[letterIndex] = ch;
    onChange(gap.id, writeChars(chars));
    if (ch) focusNext(gap, letterIndex);
  }

  function onKeyDown(gap: ClozeGap, letterIndex: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      focusNext(gap, letterIndex);
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusPrev(gap, letterIndex);
      return;
    }
    if (event.key !== "Backspace") return;

    const chars = readChars(values[gap.id] || "", gap.missing.length);
    if (chars[letterIndex]) {
      event.preventDefault();
      chars[letterIndex] = "";
      onChange(gap.id, writeChars(chars));
      return;
    }
    event.preventDefault();
    if (letterIndex > 0) {
      chars[letterIndex - 1] = "";
      onChange(gap.id, writeChars(chars));
      focusCell(gap.id, letterIndex - 1);
      return;
    }
    focusPrev(gap, letterIndex);
  }

  function gapStatus(gap: ClozeGap) {
    if (!showResults) return "plain" as const;
    const filled = (values[gap.id] || "").replace(/·/g, "");
    return isClozeAnswerCorrect(filled, gap.missing) ? ("ok" as const) : ("bad" as const);
  }

  const reviewGaps = showResults
    ? gaps.map((gap) => {
        const filled = (values[gap.id] || "").replace(/·/g, "");
        const ok = isClozeAnswerCorrect(filled, gap.missing);
        return { gap, ok, userMissing: filled };
      })
    : [];

  return (
    <div className="min-w-0 overflow-x-hidden">
      <div className="break-words text-[17px] font-semibold leading-[2.15] text-ink sm:text-[18px] sm:leading-[2.05] lg:text-[20px] lg:leading-[2.1]">
        {parts.map((part, index) => {
          if (part.kind === "text") {
            return (
              <span key={`t-${index}`} className="whitespace-pre-wrap">
                {part.value}
              </span>
            );
          }

          const { gap } = part;
          const prefix = gap.answer.slice(0, gap.shown);
          const status = gapStatus(gap);
          // After check: reveal the correct letters so the learner can study them.
          const chars =
            showResults && status === "bad"
              ? gap.missing.split("")
              : readChars(values[gap.id] || "", gap.missing.length);
          const ring =
            status === "ok"
              ? "border-[#58cc02] bg-[#ecfce5]"
              : status === "bad"
                ? "border-co bg-soft"
                : "border-mute bg-paper";

          return (
            <span
              key={gap.id}
              className="inline-flex max-w-full flex-wrap items-baseline gap-x-0.5 gap-y-1 align-baseline"
            >
              {prefix ? (
                <span className="shrink-0 text-[1em] font-semibold leading-[inherit] text-ink">
                  {prefix}
                </span>
              ) : null}
              {chars.map((display, letterIndex) => {
                const filled = Boolean(display);
                const revealed = showResults && status === "bad";
                const letterWidth = ["m", "w"].includes(display.toLowerCase()) ? "w-[0.95em]" : "w-[0.72em]";
                const sizeClass = filled
                  ? `h-[1em] ${letterWidth} border-0 border-b border-mute bg-transparent p-0 text-[1em] leading-[1em]`
                  : `h-[1.4em] w-[1.15em] rounded-lg border text-[0.9em] leading-none ${ring}`;
                return (
                  <input
                    key={`${gap.id}-${letterIndex}`}
                    ref={(el) => {
                      if (!inputRefs.current[gap.id]) inputRefs.current[gap.id] = [];
                      inputRefs.current[gap.id][letterIndex] = el;
                    }}
                    type="text"
                    inputMode="text"
                    autoComplete="off"
                    maxLength={1}
                    disabled={disabled}
                    value={display}
                    readOnly={Boolean(showResults)}
                    aria-label={`${gap.answer} letter ${letterIndex + 1}`}
                    onChange={(e) => setLetter(gap, letterIndex, e.target.value)}
                    onKeyDown={(e) => onKeyDown(gap, letterIndex, e)}
                    className={`inline-block shrink-0 appearance-none border-solid text-center font-semibold lowercase text-ink outline-none transition-colors duration-150 align-baseline focus:border-co focus:ring-1 focus:ring-co/25 disabled:opacity-90 ${sizeClass} ${
                      filled && status === "ok"
                        ? "border-b-ok text-ok"
                        : revealed
                          ? "border-b-[rgb(var(--co))] text-bad"
                          : filled && status === "bad"
                            ? "border-b-bad text-bad"
                            : ""
                    }`}
                  />
                );
              })}
            </span>
          );
        })}
      </div>

      {showResults && reviewGaps.length > 0 && (
        <div className="mt-6 rounded-xl border border-line bg-soft px-4 py-3 text-left">
          <p className="text-[13px] font-medium text-mute">
            Doğru kelimeler
          </p>
          <ul className="mt-2 space-y-1.5">
            {reviewGaps.map(({ gap, ok, userMissing }) => {
              const userWord = `${gap.answer.slice(0, gap.shown)}${userMissing}`;
              return (
                <li key={`review-${gap.id}`} className="text-sm font-semibold">
                  <span className={ok ? "text-ok" : "text-bad"}>
                    {gap.answer}
                  </span>
                  {!ok && userMissing ? (
                    <span className="ml-2 text-xs font-bold text-mute line-through">
                      senin: {userWord}
                    </span>
                  ) : !ok ? (
                    <span className="ml-2 text-xs font-bold text-mute">boş bıraktın</span>
                  ) : (
                    <span className="ml-2 text-xs font-bold text-ok">doğru</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

export function scoreCloze(gaps: ClozeGap[], values: Record<string, string>) {
  let correct = 0;
  for (const gap of gaps) {
    const filled = (values[gap.id] || "").replace(/·/g, "");
    if (isClozeAnswerCorrect(filled, gap.missing)) correct += 1;
  }
  return { correct, total: gaps.length, wrong: gaps.length - correct };
}
