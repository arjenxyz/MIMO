"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Modal, ModalHead } from "../ui/Modal";
import { REASONS } from "./Chat";

const WHY = ["Bad name or picture", ...REASONS];

/** Tells the moderators about a member, from their profile card. */
export function ReportMember({ user, name, onClose }: { user: string; name: string; onClose: () => void }) {
  const [reason, setReason] = useState(WHY[0]);
  const [state, setState] = useState<"ask" | "busy" | "done">("ask");
  const [problem, setProblem] = useState<string | null>(null);
  async function send() {
    if (state === "busy") return;
    setState("busy");
    setProblem(null);
    const { error } = await createClient()
      .rpc("dock_report_member", { p_user: user, p_reason: reason })
      .then((r) => r, () => ({ error: { message: "" } }));
    if (error) setProblem(error.message.includes("slow down") ? "You sent many reports. Wait a little and try again." : "That didn’t work. Check your connection and try again.");
    setState(error ? "ask" : "done");
  }
  return (
    <Modal onClose={onClose} labelledBy="report-member" width={420}>
      <ModalHead id="report-member" title={`Report ${name}`} onClose={onClose} note={state === "done" ? undefined : "They aren’t told who reported them."} />
      {state === "done" ? (
        <p role="status" className="text-[15.5px] leading-relaxed">Thanks. We will look at it.</p>
      ) : (
        <>
          {problem && (
            <p role="alert" className="mb-3 rounded-xl bg-badbg px-3.5 py-2.5 text-[14.5px] text-bad">
              {problem}
            </p>
          )}
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 text-[14px] font-semibold">What’s wrong?</legend>
            {WHY.map((r) => (
              <label key={r} className="flex min-h-[42px] cursor-pointer items-center gap-2.5 rounded-lg px-2 text-[15px] hover:bg-soft">
                <input type="radio" name="member-reason" checked={reason === r} onChange={() => setReason(r)} className="h-4 w-4 accent-[rgb(var(--co))]" />
                {r}
              </label>
            ))}
          </fieldset>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="tap min-h-[44px] rounded-xl px-4 font-semibold text-mute hover:bg-soft">
              Cancel
            </button>
            <button type="button" disabled={state === "busy"} onClick={() => void send()} className="btn btn-primary press min-h-[44px] px-4">
              {state === "busy" ? "Sending…" : "Send report"}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
