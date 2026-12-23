"use client";

import { useMemo, useState } from "react";
import { MAX_LENGTH, wordDiff, type ChatMessage, type Correction } from "@/lib/chat";
import { Icon } from "../ui/Icon";
import { Modal, ModalHead } from "../ui/Modal";

/** What was written and the better way, one under the other, with the changed words marked. */
function Compare({ from, to }: { from: string; to: string }) {
  const parts = useMemo(() => wordDiff(from, to), [from, to]);
  const line = (skip: "gone" | "added") =>
    parts
      .filter((p) => p.kind !== skip)
      .map((p, i) => (
        <span key={i}>
          {i > 0 && " "}
          {p.kind === "gone" ? <s className="rounded bg-badbg px-0.5 text-bad decoration-bad/60">{p.text}</s> : p.kind === "added" ? <strong className="rounded bg-okbg px-0.5 font-semibold text-ok">{p.text}</strong> : p.text}
        </span>
      ));
  return (
    <dl className="grid gap-1.5 text-[15.5px] leading-relaxed">
      <div className="flex gap-2">
        <dt className="w-14 shrink-0 pt-px text-[13px] font-semibold text-mute">Before</dt>
        <dd className="min-w-0 break-words">{line("added")}</dd>
      </div>
      <div className="flex gap-2">
        <dt className="w-14 shrink-0 pt-px text-[13px] font-semibold text-mute">Better</dt>
        <dd className="min-w-0 break-words">{line("gone")}</dd>
      </div>
    </dl>
  );
}

/** A correction in the thread. Only the person who wrote the sentence can say thank you. */
export function CorrectionCard({ c, body, canThank, onThank }: { c: Correction; body: string; canThank: boolean; onThank: () => void }) {
  return (
    <div className="mt-1 max-w-[560px] rounded-xl bg-soft px-3.5 py-3">
      <p className="mb-2 text-[14px] first-letter:uppercase leading-none text-co">a small correction</p>
      <Compare from={c.from} to={body} />
      {c.note && <p className="mt-2 whitespace-pre-wrap break-words border-t border-line pt-2 text-[14.5px] leading-relaxed">{c.note}</p>}
      {c.thanked ? (
        <p className="mt-2.5 text-[13.5px] font-semibold text-ok">🙏 The writer said thank you</p>
      ) : canThank ? (
        <button type="button" onClick={onThank} className="press tap mt-2.5 min-h-[40px] rounded-xl bg-co px-3.5 text-[14.5px] font-semibold text-white">
          🙏 Say thank you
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
          <div className="rounded-xl bg-soft px-3.5 py-3">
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
