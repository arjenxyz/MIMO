"use client";

import { useState } from "react";
import { useLearner } from "@/lib/store/LearnerProvider";
import { reportEntry } from "@/lib/store/remote";
import { Icon } from "./Icon";
import { NO_FILL } from "@/lib/noFill";

const FIELDS = [
  ["tr", "Turkish meaning"],
  ["example", "Example sentence"],
  ["collocations", "Common phrases"],
  ["other", "Something else"],
] as const;

export function ReportButton({ senseId }: { senseId: string }) {
  const { deviceId } = useLearner();
  const [open, setOpen] = useState(false);
  const [field, setField] = useState<string>("tr");
  const [reason, setReason] = useState("");
  const [sent, setSent] = useState(false);

  if (senseId.startsWith("u:") || senseId.startsWith("sample:")) return null;
  if (sent) return <p className="text-[14px] text-mute">Thanks, we&apos;ll look into it.</p>;

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="tap inline-flex min-h-[40px] items-center gap-1.5 text-[14px] text-mute hover:text-ink">
        <Icon name="flag" size={16} /> Report a mistake
      </button>
    );

  return (
    <form
      autoComplete="off"
      data-pause-auto=""
      className="card mt-2 flex flex-col gap-3 p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        await reportEntry(senseId, field, reason, deviceId).catch(() => undefined);
        setSent(true);
      }}
    >
      <label className="label" htmlFor={`rf-${senseId}`}>What&apos;s wrong?</label>
      <select id={`rf-${senseId}`} className="input" value={field} onChange={(e) => setField(e.target.value)}>
        {FIELDS.map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
      <label className="label" htmlFor={`rr-${senseId}`}>Tell us briefly (optional)</label>
      <input {...NO_FILL} id={`rr-${senseId}`} className="input" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary flex-1">Send</button>
        <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </form>
  );
}
