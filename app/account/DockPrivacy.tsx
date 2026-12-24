"use client";

import { useCallback, useEffect, useState } from "react";
import { chatError } from "@/lib/chat";
import * as remote from "@/lib/store/remote";
import { Switch } from "../ui/SettingsParts";

type Member = { id: string; name: string; avatar: string | null };

/** Who may write to you in The Dock, and the members you blocked. The same settings as in the messages there. */
export function DockPrivacy({ me }: { me: string }) {
  const [allow, setAllow] = useState<boolean | null>(null);
  const [blocked, setBlocked] = useState<Member[]>([]);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ bad: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    const sb = remote.supabase();
    if (!sb) return;
    setFailed(false);
    try {
      const [s, b] = await Promise.all([sb.from("dm_settings").select("allow").eq("user_id", me).maybeSingle(), sb.from("chat_blocks").select("blocked_id")]);
      if (s.error || b.error) throw s.error ?? b.error;
      const ids = ((b.data as { blocked_id: string }[] | null) ?? []).map((x) => x.blocked_id);
      // Names only when they are needed.
      const all = ids.length ? (((await sb.rpc("announcement_members")).data as Member[] | null) ?? []) : [];
      setBlocked(ids.map((id) => all.find((m) => m.id === id) ?? { id, name: "A member", avatar: null }));
      setAllow((s.data as { allow: boolean } | null)?.allow ?? true);
    } catch {
      setFailed(true);
    }
  }, [me]);
  useEffect(() => void load(), [load]);

  async function change(fn: string, args: Record<string, unknown>, done: () => void, text: string) {
    setBusy(true);
    try {
      const { error } = await remote.supabase()!.rpc(fn, args);
      if (error) throw error;
      done();
      setNote({ bad: false, text });
    } catch (e) {
      setNote({ bad: true, text: chatError((e as { message?: string }).message) });
    } finally {
      setBusy(false);
    }
  }

  if (failed)
    return (
      <div className="card flex items-center gap-3 px-5 py-4 text-[15px]">
        <span className="flex-1">We could not open these settings.</span>
        <button type="button" onClick={() => void load()} className="btn btn-ghost min-h-[40px] px-4">
          Try again
        </button>
      </div>
    );
  return (
    <div className="card divide-y divide-line">
      <div className="flex items-center gap-4 px-5 py-4">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Message requests</p>
          <p className="text-[14px] text-mute">{allow === false ? "Nobody can ask to write to you." : "Members can ask to write to you. You say yes or no."}</p>
        </div>
        <Switch
          on={allow ?? true}
          disabled={allow === null || busy}
          label="Message requests"
          onClick={() => {
            const next = !allow;
            void change("dm_settings_save", { p_allow: next }, () => setAllow(next), next ? "Members can ask you again." : "Nobody can ask you now.");
          }}
        />
      </div>
      <div className="px-5 py-4">
        <p className="font-semibold">Blocked members</p>
        {blocked.length === 0 ? (
          <p className="text-[14px] text-mute">You blocked nobody.</p>
        ) : (
          <ul className="mt-1">
            {blocked.map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-1.5">
                {m.avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.avatar} alt="" width={34} height={34} referrerPolicy="no-referrer" className="h-[34px] w-[34px] shrink-0 rounded-full bg-soft object-cover" />
                ) : (
                  <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-soft font-bold uppercase text-co" aria-hidden="true">
                    {m.name.charAt(0)}
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate">{m.name}</span>
                <button
                  type="button"
                  disabled={busy}
                  aria-label={`Unblock ${m.name}`}
                  onClick={() => void change("chat_block", { p_user: m.id, p_on: false }, () => setBlocked((l) => l.filter((x) => x.id !== m.id)), `You unblocked ${m.name}.`)}
                  className="btn btn-ghost min-h-[40px] shrink-0 px-3.5 text-[15px]"
                >
                  Unblock
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {note && (
        <p role="status" className={`px-5 py-3 text-[14px] font-medium ${note.bad ? "text-bad" : "text-ok"}`}>
          {note.text}
        </p>
      )}
    </div>
  );
}
