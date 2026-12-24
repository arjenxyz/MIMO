import { describe, expect, it } from "vitest";
import { dropMessage, putMessage, wholeMessage } from "./chatFeed";
import type { ChatMessage } from "./chat";

const m = (id: number, at: number, body = "x") => ({ id, body, channel: "general", created_at: `2026-01-01T00:00:0${at}` }) as ChatMessage;

describe("chat feed", () => {
  const list = [m(1, 1), m(3, 3)];
  it("puts a new message in its place, once", () => {
    expect(putMessage(list, m(4, 4)).map((x) => x.id)).toEqual([1, 3, 4]);
    expect(putMessage(list, m(2, 2)).map((x) => x.id)).toEqual([1, 2, 3]);
    expect(putMessage(putMessage([], m(4, 4)), m(4, 4))).toHaveLength(1);
  });
  it("replaces a changed message", () => expect(putMessage(list, m(3, 3, "new"))[1].body).toBe("new"));
  it("leaves a message older than the loaded ones for later", () => expect(putMessage(list, m(9, 0))).toBe(list));
  it("drops a deleted message and leaves the list alone otherwise", () => {
    expect(dropMessage(list, 1).map((x) => x.id)).toEqual([3]);
    expect(dropMessage(list, 7)).toBe(list);
  });
  it("knows an incomplete row", () => {
    expect(wholeMessage(m(1, 1))).not.toBeNull();
    expect(wholeMessage({ ...m(1, 1), body: undefined })).toBeNull();
    expect(wholeMessage({})).toBeNull();
  });
});
