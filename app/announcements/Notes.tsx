"use client";

import { useCallback, useEffect, useState } from "react";
import { previewText, type ChatChannel, type ChatNotification } from "@/lib/chat";
import { useMutedList } from "@/lib/mutes";
import { createClient } from "@/lib/supabase/client";
import { Icon, type IconName } from "../ui/Icon";
import { Modal, ModalHead } from "../ui/Modal";
import { PixelFriend } from "../ui/pond/PixelFriend";
import { dayLabel, timeLabel } from "./Chat";
import { EmoteText } from "./Emote";

const WHAT: Record<string, [string, IconName]> = {
  mention: ["named you", "users"],
  correction: ["suggested a correction", "edit"],
  thanks: ["thanked you for a correction", "check"],
  ticket: ["wrote in a ticket", "flag"],
};

/** Your notes in The Dock: mentions, answers, corrections and thank-yous, newest first. One list for the whole page. */
export function useNotes(me: string | null, staff: boolean) {
  const [list, setList] = useState<ChatNotification[]>([]);
  const load = useCallback(async () => {
    const { data } = (await createClient()
      ?.from("chat_notifications")
      .select("id,kind,actor_name,created_at,read_at,message_id,ticket_id,conversation_id,chat_messages(body,channel,thread_root),support_tickets(subject)")
      .order("created_at", { ascending: false })
      .limit(30)) ?? { data: null };
    // Direct messages and support tickets were taken out: their notes don't show any more.
    if (Array.isArray(data))
      setList((data as unknown as ChatNotification[]).filter((n) => !n.conversation_id && !n.kind.startsWith("dm") && (staff || !n.ticket_id)));
  }, [staff]);
  useEffect(() => {
    if (!me) return;
    void load();
    const sb = createClient();
    if (!sb) return;
    const live = sb
      .channel(`chat-notes-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_notifications", filter: `user_id=eq.${me}` }, () => void load())
      .subscribe();
    return () => void sb.removeChannel(live);
  }, [me, load]);
  const readAll = useCallback(() => {
    void createClient()
      ?.rpc("chat_read_notifications")
      .then(({ error }) => {
        if (!error) setList((l) => l.map((n) => (n.read_at ? n : { ...n, read_at: new Date().toISOString() })));
      });
  }, []);
  // A channel the member muted shows no new marks, even for notes from before the mute.
  const muted = useMutedList();
  const unread = list.filter((n) => !n.read_at && !(n.chat_messages && muted.includes(n.chat_messages.channel))).length;
  return { list, unread, readAll };
}

/** The bell next to your name. */
/** The way to your notifications: a thin tab that looks out behind your card. It is blue when something new waits, and quiet when not. */
export function NotesTab({ unread, onOpen }: { unread: number; onOpen: () => void }) {
  const on = unread > 0;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      title="Notifications"
      // Its last pixels are under the card.
      className={`tap relative mx-3 -mb-2 flex h-10 shrink-0 items-start rounded-t-xl px-3 text-left text-[12.5px] font-semibold focus-visible:!-outline-offset-[3px] md:h-[34px] ${on ? "bg-co text-white hover:brightness-110 focus-visible:!outline-white" : "bg-ink/[0.05] text-mute hover:bg-ink/[0.08] hover:text-ink"}`}
      style={on ? { backgroundColor: "rgb(var(--fill, var(--co)))" } : undefined}
    >
      <span className="flex h-8 w-full items-center gap-2 md:h-[26px]">
        <Icon name="bell" size={14} className={`shrink-0 ${on ? "bell-ring" : ""}`} key={unread} />
        <span className="min-w-0 flex-1 truncate">{on ? (unread === 1 ? "You have a notification" : "You have notifications") : "Notifications"}</span>
        {on && <span className="min-w-[20px] shrink-0 rounded-full bg-white px-1.5 text-center text-[12px] font-bold leading-[18px] tabular-nums text-[#1d2f9e]">{unread > 99 ? "99+" : unread}</span>}
      </span>
    </button>
  );
}

export function NotesModal({
  list,
  onRead,
  onClose,
  onGo,
  onTicket,
}: {
  list: ChatNotification[];
  onRead: () => void;
  onClose: () => void;
  onGo: (channel: ChatChannel, id: number, thread: number | null) => void;
  onTicket: (id: number) => void;
}) {
  // What was new when the window opened stays marked while it is open.
  const [fresh] = useState(() => new Set(list.filter((n) => !n.read_at).map((n) => n.id)));
  const waiting = list.some((n) => !n.read_at);
  useEffect(() => {
    if (waiting) onRead();
  }, [waiting, onRead]);
  return (
    <Modal onClose={onClose} labelledBy="notes-title" place="foot" width={400}>
      <ModalHead id="notes-title" title="Notifications" onClose={onClose} />
      {list.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <PixelFriend who="snail" scale={4} />
          <p className="text-[15px] text-mute">Nothing yet. When someone names you with @, answers you, corrects a sentence or thanks you, it shows up here.</p>
        </div>
      ) : (
        <ul className="-mx-2 flex flex-col gap-0.5">
          {list.map((n) => {
            const [what, icon] = WHAT[n.kind] ?? ["replied to you", "reply"];
            const m = n.chat_messages;
            const at = new Date(n.created_at);
            return (
              <li key={n.id}>
                <button
                  type="button"
                  disabled={!m && !n.ticket_id}
                  onClick={() => {
                    onClose();
                    if (n.ticket_id) onTicket(n.ticket_id);
                    else if (m && n.message_id) onGo(m.channel, n.message_id, m.thread_root);
                  }}
                  className={`tap flex w-full gap-3 rounded-xl px-2.5 py-2.5 text-left enabled:hover:bg-soft ${fresh.has(n.id) ? "bg-co/[0.07]" : ""}`}
                >
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${fresh.has(n.id) ? "bg-co text-white" : "bg-soft text-mute"}`}>
                    <Icon name={icon} size={17} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14.5px] leading-snug">
                      <strong>{n.actor_name}</strong> {what}
                    </span>
                    <span className="line-clamp-2 block text-[14px] leading-snug text-mute [overflow-wrap:anywhere]">
                      {n.kind === "ticket" ? n.support_tickets?.subject ?? "A ticket" : m ? <EmoteText text={previewText(m.body)} line /> : "This message was deleted."}
                    </span>
                    <span className="mt-0.5 block text-[12.5px] text-mute">
                      {m ? `#${m.channel} · ` : ""}
                      {dayLabel(at)} {timeLabel(at)}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}
