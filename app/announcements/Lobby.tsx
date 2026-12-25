"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { watchError } from "@/lib/watch";
import type { Party } from "@/lib/watchParty";
import { Icon } from "../ui/Icon";
import { Cinema, FrontRow } from "./Cinema";
import { CodeForm, Doors, Problem, nameField } from "./Party";

/** #make-a-room: the cinema itself. A name and a door make a room, right here; the rooms are in the channel list. */
export function Lobby({
  me,
  parties,
  onSignIn,
  onOpen,
  onIn,
  recount,
}: {
  /** Null: not signed in. The button then asks for that. */
  me: string | null;
  parties: Party[];
  onSignIn: () => void;
  onOpen: (id: string) => void;
  /** A new room, or one you came into with a code. */
  onIn: (id: string) => void;
  recount: () => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [open, setOpen] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Rooms appear in the channel list at once; how many people are in them is asked for again now and then.
  useEffect(() => {
    if (!me) return;
    const t = window.setInterval(() => document.visibilityState === "visible" && void recount(), 60_000);
    return () => window.clearInterval(t);
  }, [me, recount]);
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
    <Cinema curtains className="flex min-h-0 flex-1 flex-col">
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex min-h-full max-w-[460px] flex-col px-12 pt-12 md:px-8 md:pt-16">
          <div className="my-auto pb-6 text-center">
            <h2 className="headword text-[28px] leading-tight md:text-[38px]">Watch together</h2>
            <p className="mt-1.5 text-[15px] leading-snug text-mute md:text-[16px]">Open a room, add a YouTube video and watch it with friends.</p>
            {own ? (
              <div className="mt-6">
                <p className="text-[14.5px] text-mute">Your room is open</p>
                <p className="headword mt-0.5 break-words text-[22px] leading-tight">{own.name}</p>
                <button type="button" onClick={() => onOpen(own.id)} className="btn btn-hl press mt-4 min-h-[50px] w-full">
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
                <button type="submit" disabled={busy || (me !== null && name.trim().length < 2)} className="btn btn-hl press min-h-[50px] w-full disabled:opacity-50">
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
          <div className="shrink-0 pb-1">
            <FrontRow />
          </div>
        </div>
      </div>
    </Cinema>
  );
}
