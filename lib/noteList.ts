import type { ChatNotification } from "./chat";

/** One line in the notifications: a note, or a few of the same kind about the same thing, with the newest first. */
export type NoteLine = { note: ChatNotification; count: number; ids: number[] };
export type NoteDay = { day: string; at: Date; lines: NoteLine[] };

const dayOf = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
/** What a note is about. Messages in one ticket belong together; every chat message stands alone. */
const about = (n: ChatNotification) => (n.ticket_id ? `ticket ${n.ticket_id} ${n.actor_name}` : `note ${n.id}`);

/** The notes by day, newest first. "Bünyamin wrote in a ticket" three times on one day is one line with a 3. */
export function noteDays(list: ChatNotification[]): NoteDay[] {
  const days: NoteDay[] = [];
  for (const n of [...list].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) || b.id - a.id)) {
    const at = new Date(n.created_at);
    let d = days[days.length - 1];
    if (!d || d.day !== dayOf(at)) days.push((d = { day: dayOf(at), at, lines: [] }));
    const same = d.lines.find((l) => about(l.note) === about(n));
    if (same) {
      same.count++;
      same.ids.push(n.id);
    } else d.lines.push({ note: n, count: 1, ids: [n.id] });
  }
  return days;
}
