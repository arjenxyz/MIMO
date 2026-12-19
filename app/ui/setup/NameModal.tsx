"use client";

import { useId, useRef, useState } from "react";
import { NICK_MESSAGE, nickProblem } from "@/lib/live/nick";
import { Icon } from "../Icon";
import { Modal } from "../Modal";

/** First step of setup: the learner's name. It is asked once and can't be changed, so the window says so. */
export function NameModal({ onSave, onClose }: { onSave: (name: string) => void; onClose: () => void }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [tried, setTried] = useState(false);
  const clean = name.trim().replace(/\s+/g, " ");
  const problem = clean ? nickProblem(clean) : "length";

  function save(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (problem) return input.current?.focus();
    onSave(clean);
  }

  return (
    <Modal onClose={onClose} labelledBy={`${id}-t`} describedBy={`${id}-d`} initialFocus={input} width={440}>
      <form onSubmit={save} noValidate>
        <NameTag name={clean} />
        <h2 id={`${id}-t`} className="headword mt-3 text-center text-[28px] leading-tight">
          What’s your name?
        </h2>
        <p id={`${id}-d`} className="mt-1 text-center text-[16px] text-mute">
          MIMO says hello with it every day.
        </p>
        <label className="mt-5 flex flex-col gap-1.5">
          <span className="font-hand text-[20px] leading-none text-co">your first name</span>
          <input
            ref={input}
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, 16))}
            autoComplete="given-name"
            autoCapitalize="words"
            enterKeyHint="done"
            maxLength={16}
            placeholder="e.g. Ayşe"
            aria-invalid={tried && !!problem}
            className="min-h-[60px] rounded-[20px] border-2 border-ink bg-paper px-4 text-[22px] font-semibold shadow-[3px_4px_0_0_rgb(var(--ink)/0.9)] outline-none placeholder:font-normal placeholder:text-mute focus:ring-4 focus:ring-co/20"
          />
        </label>
        {tried && problem && (
          <p className="mt-2 text-[15px] font-semibold text-bad" role="alert">
            {NICK_MESSAGE[problem]}
          </p>
        )}
        <p className="mt-4 flex items-start gap-3 rounded-2xl border-2 border-dashed border-warn/60 bg-hl/25 px-3.5 py-3 text-[15px] leading-snug">
          <span className="mt-0.5 shrink-0 text-warn" aria-hidden="true">
            <Icon name="lock" size={18} />
          </span>
          <span>
            <b>You can’t change it later.</b> Check the spelling before you go on.
          </span>
        </p>
        <button type="submit" className="btn btn-primary cta-sheen press mt-5 min-h-[56px] w-full gap-2 text-[18px]">
          {clean && !problem ? `I’m ${clean}` : "Save my name"} <span aria-hidden="true">→</span>
        </button>
      </form>
    </Modal>
  );
}

/** A drawn "hello, my name is" sticker that fills in while the learner types. */
function NameTag({ name }: { name: string }) {
  return (
    <div
      className="mx-auto w-[220px] -rotate-2 overflow-hidden rounded-[18px] border-2 border-ink bg-paper shadow-[3px_4px_0_0_rgb(var(--ink)/0.9)]"
      aria-hidden="true"
    >
      <div className="bg-co px-3 py-1.5 text-center text-white">
        <span className="block text-[15px] font-bold uppercase tracking-[0.18em]">hello</span>
        <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] opacity-85">my name is</span>
      </div>
      <div className="grid h-[58px] place-items-center px-3">
        <span className={`max-w-full truncate font-hand text-[30px] leading-none ${name ? "text-ink" : "text-line"}`}>{name || "…"}</span>
      </div>
    </div>
  );
}
