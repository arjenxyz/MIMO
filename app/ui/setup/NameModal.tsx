"use client";

import { useId, useRef, useState } from "react";
import { NICK_MESSAGE, nickProblem } from "@/lib/live/nick";
import { Icon } from "../Icon";
import { Modal } from "../Modal";
import { Squiggle } from "../Scribble";

/** First step of setup: the learner's name. It is asked once and can't be changed, so the window says so. */
export function NameModal({ onSave, onClose }: { onSave: (name: string) => void; onClose: () => void }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [tried, setTried] = useState(false);
  const clean = name.trim().replace(/\s+/g, " ");
  const problem = clean ? nickProblem(clean) : "length";
  const ok = !problem;

  function save(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (problem) return input.current?.focus();
    onSave(clean);
  }

  return (
    <Modal onClose={onClose} labelledBy={`${id}-t`} describedBy={`${id}-d`} initialFocus={input} width={460} className="sm:px-8 sm:pb-8 sm:pt-7">
      <form onSubmit={save} noValidate>
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-hand text-[20px] leading-none text-co">before we start</p>
            <h2 id={`${id}-t`} className="headword mt-1.5 text-[30px] leading-[1.1]">
              What’s your name?
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="tap -mr-2 -mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-xl text-mute hover:bg-soft hover:text-ink"
          >
            <Icon name="close" size={18} />
          </button>
        </div>
        <p id={`${id}-d`} className="mt-2 text-[16px] leading-relaxed text-mute">
          MIMO greets you with it on the home page.
        </p>

        <label className="mt-7 flex items-end gap-4">
          <span
            className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl border-2 font-serif text-[24px] font-bold uppercase transition-colors duration-200 ${
              clean ? "border-ink bg-hl text-ink" : "border-line bg-soft text-mute"
            }`}
            aria-hidden="true"
          >
            {Array.from(clean)[0] ?? "?"}
          </span>
          <span className="min-w-0 flex-1">
            <span className="sr-only">Your first name</span>
            <input
              ref={input}
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, 16))}
              autoComplete="given-name"
              autoCapitalize="words"
              enterKeyHint="done"
              maxLength={16}
              placeholder="Your first name"
              aria-invalid={tried && !!problem}
              aria-describedby={`${id}-lock`}
              className={`w-full border-b-2 bg-transparent pb-2 font-serif text-[28px] font-bold leading-tight outline-none transition-colors placeholder:font-sans placeholder:text-[20px] placeholder:font-normal placeholder:text-mute ${
                tried && problem ? "border-bad" : "border-ink focus:border-co"
              }`}
            />
          </span>
        </label>
        <p
          className={`mt-2 min-h-[20px] pl-[72px] text-[14px] ${tried && problem ? "font-semibold text-bad" : "text-mute"}`}
          role={tried && problem ? "alert" : undefined}
        >
          {tried && problem ? NICK_MESSAGE[problem] : `${[...clean].length} / 16`}
        </p>

        <p id={`${id}-lock`} className="mt-5 flex items-center gap-2.5 border-t border-line pt-4 text-[15px] font-medium leading-snug">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-warnbg text-warn" aria-hidden="true">
            <Icon name="lock" size={16} />
          </span>
          <span>
            You <Squiggle delay={400}>can’t change</Squiggle> your name later.
          </span>
        </p>

        <button type="submit" disabled={tried && !ok} className="btn btn-primary press mt-5 min-h-[54px] w-full gap-2 text-[17px]">
          {ok ? `Continue as ${clean}` : "Continue"} <span aria-hidden="true">→</span>
        </button>
      </form>
    </Modal>
  );
}
