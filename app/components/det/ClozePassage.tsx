"use client";

import { KeyboardEvent, useEffect, useMemo, useRef } from "react";
import { extractGaps, isClozeAnswerCorrect, normalizeClozeLetter, parseClozePassage, type ClozeGap } from "@/lib/detCloze";
import { NO_FILL } from "@/lib/noFill";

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
      <div className="break-words font-serif text-[19px] leading-[2.1] text-ink sm:text-[20px] lg:text-[21px]">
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
          return (
            <span key={gap.id} className="inline whitespace-nowrap">
              {prefix ? <span className="text-ink">{prefix}</span> : null}
              {chars.map((display, letterIndex) => {
                const filled = Boolean(display);
                const revealed = showResults && status === "bad";
                const tone =
                  status === "ok"
                    ? "text-ok"
                    : revealed
                      ? "text-bad"
                      : "text-co";
                const line = !filled
                  ? "border-mute"
                  : status === "ok"
                    ? "border-ok"
                    : revealed
                      ? "border-bad"
                      : "border-co/60";
                return (
                  <span key={`${gap.id}-${letterIndex}`} className="relative inline-block align-baseline">
                    <input {...NO_FILL}
                      ref={(el) => {
                        if (!inputRefs.current[gap.id]) inputRefs.current[gap.id] = [];
                        inputRefs.current[gap.id][letterIndex] = el;
                      }}
                      type="text"
                      inputMode="text"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      enterKeyHint="next"
                      maxLength={2}
                      disabled={disabled}
                      value={display}
                      readOnly={Boolean(showResults)}
                      aria-label={`${gap.answer.slice(0, gap.shown)}…, letter ${letterIndex + 1}`}
                      onChange={(e) => setLetter(gap, letterIndex, e.target.value)}
                      onKeyDown={(e) => onKeyDown(gap, letterIndex, e)}
                      className="peer absolute inset-0 z-10 h-full w-full cursor-text appearance-none border-0 bg-transparent p-0 text-[16px] text-transparent caret-transparent opacity-0 outline-none"
                    />
                    <span
                      aria-hidden="true"
                      className={`block border-b-2 text-center leading-[1.2] transition-colors duration-100 peer-focus:rounded-t peer-focus:border-co peer-focus:bg-co/15 ${line} ${
                        filled ? `px-[0.02em] ${tone}` : "mx-[0.05em] w-[0.62em]"
                      }`}
                    >
                      {filled ? (display === "İ" ? "i" : display.toLowerCase()) : "\u00a0"}
                    </span>
                  </span>
                );
              })}
            </span>
          );
        })}
      </div>

      {showResults && reviewGaps.length > 0 && (
        <div className="mt-6 rounded-xl border border-line bg-soft px-4 py-3 text-left">
          <p className="text-[13px] font-medium text-mute">
            The right words
          </p>
          <ul className="mt-2 space-y-1.5">
            {reviewGaps.map(({ gap, ok, userMissing }) => {
              const userWord = `${gap.answer.slice(0, gap.shown)}${userMissing}`;
              return (
                <li key={`review-${gap.id}`} className="flex flex-wrap items-baseline gap-x-2 text-[15px]">
                  <span className={`font-semibold ${ok ? "text-ok" : "text-bad"}`}>{gap.answer}</span>
                  {ok ? (
                    <span className="text-[13px] text-ok">right</span>
                  ) : userMissing ? (
                    <span className="text-[13px] text-mute">
                      you typed: <span className="line-through">{userWord}</span>
                    </span>
                  ) : (
                    <span className="text-[13px] text-mute">left blank</span>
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
