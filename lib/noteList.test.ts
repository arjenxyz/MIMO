import { describe, expect, it } from "vitest";
import type { ChatNotification } from "./chat";
import { noteDays } from "./noteList";

const note = (id: number, created_at: string, x: Partial<ChatNotification> = {}): ChatNotification => ({ id, kind: "reply", actor_name: "Ada", created_at, read_at: null, message_id: id, ticket_id: null, conversation_id: null, chat_messages: null, support_tickets: null, ...x });
const ticket = (id: number, at: string, t: number, who = "Ada") => note(id, at, { kind: "ticket", message_id: null, ticket_id: t, actor_name: who });

describe("the notifications", () => {
  it("stand by day, the newest first", () => {
    const d = noteDays([note(1, "2026-12-20T09:00:00"), note(3, "2026-12-24T20:56:00"), note(2, "2026-12-24T08:00:00")]);
    expect(d.map((x) => x.lines.map((l) => l.note.id))).toEqual([[3, 2], [1]]);
  });
  it("make one line of a ticket, and only of the same ticket, person and day", () => {
    const d = noteDays([ticket(5, "2026-12-20T12:52:00", 9), ticket(4, "2026-12-20T12:51:00", 9), ticket(3, "2026-12-20T12:51:00", 9), ticket(2, "2026-12-20T12:50:00", 8), ticket(1, "2026-12-20T12:40:00", 9, "Can"), ticket(0, "2026-12-19T12:40:00", 9)]);
    expect(d.map((x) => x.lines.map((l) => [l.note.id, l.count]))).toEqual([[[5, 3], [2, 1], [1, 1]], [[0, 1]]]);
    expect(d[0].lines[0].ids).toEqual([5, 4, 3]);
  });
  it("never join two messages in the chat", () => {
    expect(noteDays([note(1, "2026-12-24T08:00:00"), note(2, "2026-12-24T08:00:00")])[0].lines).toHaveLength(2);
    expect(noteDays([])).toEqual([]);
  });
});
