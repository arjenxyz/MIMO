"use client";

import { useMemo, useState } from "react";
import { MAX_LENGTH, wordDiff, type ChatMessage, type Correction } from "@/lib/chat";
import { Icon } from "../ui/Icon";
import { Modal, ModalHead } from "../ui/Modal";

/** What was written, crossed out where it was wrong, and under it the better way: that is the line to learn, so it stands out. */
function Compare({ from, to }: { from: string; to: string }) {
  const parts = useMemo(() => wordDiff(from, to), [from, to]);
  const line = (skip: "gone" | "added") =>
    parts
      .filter((p) => p.kind !== skip)
      .map((p, i) => (
        <span key={i}>
          {i > 0 && " "}
          {p.kind === "gone" ? (
            <s className="text-bad decoration-bad/70 decoration-2">{p.text}</s>
          ) : p.kind === "added" ? (
            <strong className="rounded-[5px] bg-ok/15 box-decoration-clone px-1 py-px font-bold text-ok">{p.text}</strong>
          ) : (
            p.text
          )}
        </span>
      ));
  // The sentences may have very long words or none that fit: they break anywhere, so the card never grows out of the chat.
  const row = "grid grid-cols-[18px_minmax(0,1fr)] gap-x-2.5 px-3";
  const words = "min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]";
  return (
    <dl className="flex flex-col gap-2">
      <div className={`${row} text-[15px] leading-[1.5] text-mute`}>
        <dt className="grid h-[22px] place-items-center text-bad">
          <Icon name="close" size={15} />
          <span className="sr-only">Before</span>
        </dt>
        <dd className={words}>{line("added")}</dd>
      </div>
      <div className={`${row} rounded-xl bg-okbg py-2.5 text-[16.5px] font-medium leading-[1.5] text-ink`}>
        <dt className="grid h-[25px] place-items-center text-ok">
          <Icon name="check" size={18} />
          <span className="sr-only">Better</span>
        </dt>
        <dd className={words}>{line("gone")}</dd>
      </div>
    </dl>
  );
}

/** A correction in the thread. Only the person who wrote the sentence can say thank you. */
export function CorrectionCard({ c, body, canThank, onThank }: { c: Correction; body: string; canThank: boolean; onThank: () => void }) {
  return (
    <div className="mt-1.5 w-full max-w-[480px] rounded-2xl bg-paper p-2 ring-1 ring-line">
      <p className="flex items-center gap-2.5 px-3 pb-2 pt-1.5 text-[14px] font-semibold text-co">
        <Icon name="edit" size={18} className="shrink-0" />
        A small correction
      </p>
      <Compare from={c.from} to={body} />
      {c.note && (
        <p className="whitespace-pre-wrap px-3 pb-1 pt-2.5 text-[15px] leading-[1.5] [overflow-wrap:anywhere]">
          <span className="font-semibold">Why?</span> {c.note}
        </p>
      )}
      {c.thanked ? (
        <p className="flex items-center gap-2.5 px-3 pb-1.5 pt-2 text-[14px] text-mute">
          <span aria-hidden="true" className="w-[18px] shrink-0 text-center">🙏</span>
          The writer said thank you
        </p>
      ) : canThank ? (
        <button type="button" onClick={onThank} className="press tap mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-co px-4 text-[15px] font-semibold text-white sm:w-auto">
          <span aria-hidden="true">🙏</span>
          Say thank you
        </button>
      ) : null}
    </div>
  );
}

/** Write the better version; the changes show as you type. */
export function CorrectionModal({ m, onSend, onClose }: { m: ChatMessage; onSend: (body: string, note: string) => Promise<string | null>; onClose: () => void }) {
  const [text, setText] = useState(m.body);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const changed = text.trim() !== "" && text.trim() !== m.body.trim();
  return (
    <Modal onClose={onClose} label="Suggest a correction" width={500}>
      <ModalHead id="correct-title" title="Suggest a correction" onClose={onClose} note={`${m.author_name} gets a note. It goes in the thread, so the channel stays calm.`} />
      <form
        className="flex flex-col gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!changed || busy) return;
          setBusy(true);
          const problem = await onSend(text.trim(), note.trim());
          setBusy(false);
          setErr(problem);
        }}
      >
        <label className="flex flex-col gap-1">
          <span className="text-[14px] font-semibold">Change the sentence</span>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={MAX_LENGTH} className="rounded-xl border-2 border-line bg-paper px-3 py-2 text-[16px] outline-none focus:border-co" />
        </label>
        {changed && (
          <div className="rounded-2xl p-2 pt-3 ring-1 ring-line">
            <Compare from={m.body} to={text} />
          </div>
        )}
        <label className="flex flex-col gap-1">
          <span className="text-[14px] font-semibold">Why? (optional)</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="For example: the past of go is went" className="min-h-[46px] rounded-xl border-2 border-line bg-paper px-3 text-[16px] outline-none placeholder:text-mute focus:border-co" />
        </label>
        {err && (
          <p role="alert" className="rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad">
            {err}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="tap min-h-[44px] rounded-xl px-4 font-semibold text-mute hover:bg-soft">
            Cancel
          </button>
          <button type="submit" disabled={!changed || busy} className="press tap inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-co px-4 font-semibold text-white disabled:opacity-40">
            <Icon name="check" size={17} />
            Send it
          </button>
        </div>
      </form>
    </Modal>
  );
}
