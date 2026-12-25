"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { watchError } from "@/lib/watch";
import type { Party } from "@/lib/watchParty";
import { Icon } from "../ui/Icon";
import { Friends } from "../ui/pond/PixelFriend";
import { Closing, CodeForm, Doors, Problem, nameField } from "./Party";

/** #make-a-room: a name makes a room, right here; the rooms are in the channel list. */
export function Lobby({
  me,
  parties,
  onSignIn,
  onOpen,
  onIn,
}: {
  /** Null: not signed in. The button then asks for that. */
  me: string | null;
  parties: Party[];
  onSignIn: () => void;
  onOpen: (id: string) => void;
  /** A new room, or one you came into with a code. */
  onIn: (id: string) => void;
}) {
  const [name, setName] = useState("");
  const [open, setOpen] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const own = parties.find((p) => p.owner_id === me);
  async function make(e: React.FormEvent) {
    e.preventDefault();
    if (!me) return onSignIn();
    if (busy) return;
    setBusy(true);
    // Friends share the controls; a room full of strangers better not. The settings can change it.
    const { data, error } = await createClient().rpc("watch_create", { p_name: name, p_shared: !open, p_open: open });
    if (!error && typeof data === "string") return onIn(data);
    setErr(watchError(error?.message));
    setBusy(false);
  }
  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6 pt-5 md:px-6 md:pt-7">
      <div className="max-w-[440px]">
        <Friends scale={3} act="hop" className="-ml-1 !justify-start" />
        <h2 className="headword mt-2 text-[23px] leading-tight md:text-[28px]">Watch together</h2>
        <p className="mt-1 text-[14px] leading-snug text-mute md:text-[15px]">Open a room, add a YouTube video and watch it with friends.</p>
        {own ? (
          <div className="mt-6">
            <p className="text-[14.5px] text-mute">Your room is open</p>
            <p className="headword mt-0.5 break-words text-[22px] leading-tight">{own.name}</p>
            {own.closesAt !== null && (
              <p className="mt-1 text-[14px] font-semibold text-bad">
                Nobody is inside. It closes in <Closing at={own.closesAt} />
              </p>
            )}
            <button type="button" onClick={() => onOpen(own.id)} className="btn btn-primary press min-h-[50px] disabled:opacity-50 mt-4 w-full">
              Go to your room
              <Icon name="arrow" size={18} />
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void make(e)} className="mt-6 flex flex-col gap-3">
            {me && (
              <>
                <input required minLength={2} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="Name of the room" aria-label="Name of the room" className={nameField} />
                <Doors open={open} onPick={setOpen} />
                <Problem text={err} />
              </>
            )}
            <button type="submit" disabled={busy || (me !== null && name.trim().length < 2)} className="btn btn-primary press min-h-[50px] disabled:opacity-50 w-full">
              {me ? (busy ? "Opening…" : "Open the room") : "Sign in to open a room"}
            </button>
          </form>
        )}
        {me && (
          <div className="mt-6">
            <p className="mb-2 text-[14.5px] text-mute">Do you have a code?</p>
            <CodeForm onJoined={onIn} />
          </div>
        )}
      </div>
    </div>
  );
}
