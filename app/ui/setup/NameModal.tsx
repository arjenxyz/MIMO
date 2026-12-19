"use client";

import { useId, useRef, useState } from "react";
import { NAME_MESSAGE, nameProblem, onlyLetters } from "@/lib/name";
import { Icon } from "../Icon";
import { Modal } from "../Modal";
import { Squiggle } from "../Scribble";
import { HoldToConfirm } from "./HoldToConfirm";
import { NO_FILL } from "@/lib/noFill";

/**
 * The learner's name, asked once. It can't be changed later, so it is confirmed by holding a
 * fingerprint pad (a mouse pad on a computer) for five seconds rather than by one quick tap.
 */
export function NameModal({ onSave, onClose }: { onSave: (name: string) => void; onClose: () => void }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const hold = useRef<HTMLButtonElement>(null);
  const [name, setName] = useState("");
  const [tried, setTried] = useState(false);
  const clean = name;
  const problem = clean ? nameProblem(clean) : "length";
  const ok = !problem;

  return (
    <Modal onClose={onClose} labelledBy={`${id}-t`} describedBy={`${id}-d`} initialFocus={input} width={460} className="sm:px-8 sm:pb-7 sm:pt-7">
      <form
        autoComplete="off"
        noValidate
        onSubmit={(e) => {
          // Enter in the box moves on to the hold pad; the name is only saved by holding.
          e.preventDefault();
          setTried(true);
          if (ok) hold.current?.focus();
          else input.current?.focus();
        }}
      >
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="-rotate-1 font-hand text-[21px] leading-none text-co">before we start</p>
            <h2 id={`${id}-t`} className="headword mt-1.5 text-[30px] leading-[1.1]">
              What’s your <Squiggle delay={500}>name</Squiggle>?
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
          MIMO says hello with it every day.
        </p>

        <label className="mt-6 flex items-end gap-4">
          <span
            className={`grid h-14 w-14 shrink-0 -rotate-3 place-items-center rounded-2xl border-2 font-serif text-[24px] font-bold uppercase transition-colors duration-200 ${
              clean ? "border-ink bg-hl text-ink" : "border-line bg-soft text-mute"
            }`}
            aria-hidden="true"
          >
            {Array.from(clean)[0] ?? "?"}
          </span>
          <span className="min-w-0 flex-1">
            <span className="sr-only">What should we call you?</span>
            <input
              {...NO_FILL}
              ref={input}
              value={name}
              onChange={(e) => setName(onlyLetters(e.target.value))}
              autoCapitalize="words"
              enterKeyHint="next"
              maxLength={16}
              placeholder="e.g. Ayşe"
              aria-invalid={tried && !!problem}
              className={`w-full border-b-2 bg-transparent pb-2 font-serif text-[28px] font-bold leading-tight outline-none transition-colors placeholder:font-sans placeholder:text-[20px] placeholder:font-normal placeholder:text-mute ${
                tried && problem ? "border-bad" : "border-ink focus:border-co"
              }`}
            />
          </span>
        </label>
        <p
          className={`mt-2 min-h-[20px] pl-[72px] text-[14px] ${tried && problem && clean ? "font-semibold text-bad" : "text-mute"}`}
          role={tried && problem && clean ? "alert" : undefined}
        >
          {tried && problem && clean ? NAME_MESSAGE[problem] : `${[...clean].length} / 16 · letters only`}
        </p>

        {/* The pad sits on dotted notebook paper, like the welcome screen. */}
        <div className="mt-4 rounded-[22px] border-2 border-dashed border-line bg-soft/30 px-4 pb-4 pt-5 [background-image:radial-gradient(rgb(var(--line))_1.1px,transparent_1.1px)] [background-size:16px_16px]">
          <HoldToConfirm ref={hold} what="name" disabled={!ok} onDone={() => onSave(clean)} />
          <p className="mt-1 flex items-center justify-center gap-2 text-center text-[14px] text-mute">
            <Icon name="lock" size={14} />
            <span>
              You <b className="text-ink">can’t change</b> your name later.
            </span>
          </p>
        </div>
      </form>
    </Modal>
  );
}
