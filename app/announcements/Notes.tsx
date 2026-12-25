"use client";

import { useCallback, useEffect, useState } from "react";
import { previewText, type ChatChannel, type ChatNotification } from "@/lib/chat";
import { useAccounts } from "@/lib/accounts";
import { useMutedList } from "@/lib/mutes";
import { noteDays } from "@/lib/noteList";
import { createClient } from "@/lib/supabase/client";
import { Icon, type IconName } from "../ui/Icon";
import { Modal, ModalHead } from "../ui/Modal";
import { PixelFriend } from "../ui/pond/PixelFriend";
import { dayLabel, timeLabel } from "./Chat";
import { EmoteText } from "./Emote";
import { Face } from "./Members";

/** What happened, its sign and the colour of the sign. */
const WHAT: Record<string, { text: string; icon: IconName | null; back: string }> = {
  mention: { text: "named you", icon: null, back: "#2b44d6" },
  reply: { text: "replied to you", icon: "reply", back: "#2b44d6" },
  correction: { text: "suggested a correction", icon: "edit", back: "#12783c" },
  thanks: { text: "thanked you for a correction", icon: "smile", back: "#b02a74" },
  ticket: { text: "wrote in a ticket", icon: "flag", back: "#a65300" },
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
      className={`tap relative mx-3 -mb-2 flex h-10 shrink-0 items-start rounded-t-xl px-3 text-left text-[12.5px] font-semibold focus-visible:!-outline-offset-[3px] md:h-[34px] ${on ? "bg-co text-white hover:brightness-110 focus-visible:!outline-white" : "bg-mute/[0.17] text-ink/80 hover:bg-mute/25 hover:text-ink"}`}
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
  const accounts = useAccounts();
  const waiting = list.some((n) => !n.read_at);
  useEffect(() => {
    if (waiting) onRead();
  }, [waiting, onRead]);
  const days = noteDays(list);
  const news = days.flatMap((d) => d.lines).filter((l) => l.ids.some((id) => fresh.has(id))).length;
  return (
    <Modal onClose={onClose} labelledBy="notes-title" place="foot" width={430}>
      <ModalHead id="notes-title" title="Notifications" onClose={onClose} note={list.length ? (news ? `${news} new` : "Nothing new. These are the last ones.") : undefined} />
      {list.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <PixelFriend who="snail" scale={4} />
          <p className="text-[15px] text-mute">Nothing yet. When someone names you with @, answers you, corrects a sentence or thanks you, it shows up here.</p>
        </div>
      ) : (
        <div className="-mx-2.5 flex flex-col gap-4">
          {days.map((d) => (
            <section key={d.day} aria-label={dayLabel(d.at)}>
              <h3 className="mb-1 px-2.5 text-[13px] font-bold text-mute first-letter:uppercase">{dayLabel(d.at)}</h3>
              <ul className="flex flex-col gap-0.5">
                {d.lines.map(({ note: n, count, ids }) => (
                  <NoteRow
                    key={n.id}
                    n={n}
                    count={count}
                    news={ids.some((id) => fresh.has(id))}
                    pic={accounts.find((a) => a.name === n.actor_name)?.avatar ?? null}
                    onOpen={() => {
                      onClose();
                      if (n.ticket_id) onTicket(n.ticket_id);
                      else if (n.chat_messages && n.message_id) onGo(n.chat_messages.channel, n.message_id, n.chat_messages.thread_root);
                    }}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Modal>
  );
}

/** One line: who, what and when, and under it the words it is about. */
function NoteRow({ n, count, news, pic, onOpen }: { n: ChatNotification; count: number; news: boolean; pic: string | null; onOpen: () => void }) {
  const what = WHAT[n.kind] ?? WHAT.reply;
  const m = n.chat_messages;
  const gone = !m && !n.ticket_id;
  return (
    <li>
      <button type="button" disabled={gone} onClick={onOpen} className={`tap group flex w-full items-start gap-3 rounded-2xl p-2.5 text-left ${news ? "bg-co/[0.08] enabled:hover:bg-co/[0.13]" : "enabled:hover:bg-soft"}`}>
        <span className="relative mt-0.5 shrink-0">
          <Face m={{ key: n.actor_name, name: n.actor_name, pic, role: "verified", joined: null, online: false, you: false }} size={42} />
          <span className="absolute -bottom-1 -right-1 grid h-[21px] w-[21px] place-items-center rounded-full text-[12px] font-bold leading-none text-white ring-2 ring-paper" style={{ backgroundColor: what.back }} aria-hidden="true">
            {what.icon ? <Icon name={what.icon} size={12} /> : "@"}
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <strong className="min-w-0 truncate text-[15px] leading-snug">{n.actor_name}</strong>
            <span className="ml-auto shrink-0 text-[12.5px] tabular-nums text-mute">{timeLabel(new Date(n.created_at))}</span>
            {news && (
              <span className="h-2 w-2 shrink-0 self-center rounded-full bg-co">
                <span className="sr-only">new</span>
              </span>
            )}
          </span>
          <span className="block text-[14px] leading-snug text-mute">
            {what.text}
            {count > 1 && <> {count} times</>}
            {m && <> in #{m.channel}</>}
          </span>
          {gone ? (
            <span className="mt-1 block text-[14px] italic text-mute">This message was deleted.</span>
          ) : (
            <span className={`mt-1.5 block w-fit max-w-full rounded-xl rounded-tl-[4px] px-2.5 py-1.5 text-[14px] leading-snug text-ink ${news ? "bg-paper" : "bg-soft group-hover:bg-paper"}`}>
              <span className="line-clamp-2 [overflow-wrap:anywhere]">{m ? <EmoteText text={previewText(m.body)} line /> : n.support_tickets?.subject ?? "A ticket"}</span>
            </span>
          )}
        </span>
      </button>
    </li>
  );
}
