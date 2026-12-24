"use client";

import { useMemo, useState } from "react";
import { MAX_LENGTH, wordDiff, type ChatMessage, type Correction } from "@/lib/chat";
import { speak } from "@/lib/speak";
import { Icon } from "../ui/Icon";
import { Modal, ModalHead } from "../ui/Modal";

/**
 * One sentence, marked like a teacher does: the wrong words struck out, the right ones next to them.
 * When most of it changed, the marks would be hard to read, so the old and the new sentence stand one under the other.
 */
function Marked({ from, to }: { from: string; to: string }) {
  const parts = useMemo(() => wordDiff(from, to), [from, to]);
  const size = (kind: string) => parts.filter((p) => p.kind === kind).reduce((n, p) => n + p.text.split(" ").length, 0);
  const apart = parts.length > 7 || (size("gone") > 0 && size("gone") > size("same") + 1);
  const line = (list: typeof parts) =>
    list.map((p, i) => (
      <span key={i}>
        {i > 0 && " "}
        {p.kind === "gone" ? (
          <s className="text-bad decoration-2">{p.text}</s>
        ) : p.kind === "added" ? (
          <ins className="font-semibold text-ok decoration-ok/60 decoration-wavy decoration-[1.5px] underline-offset-[5px]">{p.text}</ins>
        ) : (
          p.text
        )}
      </span>
    ));
  // A very long word breaks anywhere, so the card never grows out of the chat.
  const look = "text-[16.5px] leading-[1.75] [overflow-wrap:anywhere]";
  return apart ? (
    <div className="flex flex-col gap-1">
      <p className="text-[15px] leading-[1.55] text-mute [overflow-wrap:anywhere]">{line(parts.filter((p) => p.kind !== "added"))}</p>
      <p className={look}>{line(parts.filter((p) => p.kind !== "gone"))}</p>
    </div>
  ) : (
    <p className={look}>{line(parts)}</p>
  );
}

/** A correction in the thread. Only the person who wrote the sentence can say thank you. */
export function CorrectionCard({ c, body, canThank, onThank }: { c: Correction; body: string; canThank: boolean; onThank: () => void }) {
  return (
    <div className="mt-1.5 w-fit min-w-[min(100%,260px)] max-w-[min(100%,480px)] overflow-hidden rounded-2xl bg-paper ring-1 ring-line">
      <div className="px-4 pb-3 pt-3">
        <div className="flex items-center gap-2 text-[13.5px] font-semibold text-co">
          <Icon name="edit" size={16} className="shrink-0 max-[359px]:hidden" />
          <span className="whitespace-nowrap">A small correction</span>
          <button type="button" onClick={() => void speak(body)} aria-label="Listen to the correct sentence" title="Listen" className="tap -my-2 -mr-2.5 ml-auto grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-soft md:h-9 md:w-9">
            <Icon name="sound" size={18} />
          </button>
        </div>
        <div className="mt-1.5">
          <Marked from={c.from} to={body} />
        </div>
      </div>
      {(c.note || c.thanked || canThank) && (
        <div className="flex flex-col items-start gap-2.5 bg-soft px-4 py-3">
          {c.note && <p className="whitespace-pre-wrap text-[15px] leading-[1.5] [overflow-wrap:anywhere]">{c.note}</p>}
          {c.thanked ? (
            <p className="flex items-center gap-1.5 text-[13.5px] text-mute">
              <span aria-hidden="true">🙏</span>
              The writer said thank you
            </p>
          ) : canThank ? (
            <button type="button" onClick={onThank} className="press tap inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full bg-co px-4 text-[15px] font-semibold text-white md:min-h-[38px] md:px-4 md:text-[14.5px]">
              <span aria-hidden="true">🙏</span>
              Say thank you
            </button>
          ) : null}
        </div>
      )}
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
          <div className="max-h-[30vh] overflow-y-auto rounded-2xl px-4 py-3 ring-1 ring-line">
            <Marked from={m.body} to={text} />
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
