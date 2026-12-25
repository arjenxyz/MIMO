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
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      {/* In the middle of the page; a page that is too low scrolls from its top. */}
      <div className="mx-auto flex min-h-full w-full max-w-[492px] flex-col px-4 pb-6 pt-7 md:justify-center md:px-6 md:pb-[9vh] md:pt-6 flat:!justify-start flat:!pt-3">
        <Friends scale={4} act="hop" className="md:hidden flat:!hidden" />
        <Friends scale={5} act="hop" className="hidden md:flex flat:!hidden" />
        <h2 className="headword mt-3 text-center text-[27px] leading-tight md:mt-4 md:text-[38px] flat:!mt-0 flat:!text-[23px]">Watch together</h2>
        <p className="mt-1 text-balance text-center text-[14.5px] leading-snug text-mute md:mt-2 md:text-[16px]">Pick a YouTube video and watch it with friends.</p>
        {own ? (
          <div className="mt-6 text-center md:mt-8">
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
          <form onSubmit={(e) => void make(e)} className="mt-6 flex flex-col gap-3 md:mt-8">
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
          <div className="mt-7">
            <p className="mb-3 flex items-center gap-3 text-[14px] text-mute before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">Do you have a code?</p>
            <CodeForm onJoined={onIn} />
          </div>
        )}
      </div>
    </div>
  );
}
