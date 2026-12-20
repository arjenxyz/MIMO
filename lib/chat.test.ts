import { describe, expect, it } from "vitest";
import { chatError, chatParts, countReactions, mentionedIds, typingMention } from "./chat";

describe("chat", () => {
  it("counts reactions in the emoji order and marks mine", () => {
    const m = countReactions(
      [
        { message_id: 1, user_id: "a", emoji: "😂" },
        { message_id: 1, user_id: "b", emoji: "👍" },
        { message_id: 1, user_id: "a", emoji: "👍" },
      ],
      "a",
    );
    expect(m.get(1)).toEqual([
      { emoji: "👍", count: 2, mine: true },
      { emoji: "😂", count: 1, mine: true },
    ]);
  });
  it("finds the members named with @", () => {
    const picked = [
      { id: "1", name: "Ayla" },
      { id: "2", name: "Bora" },
    ];
    expect(mentionedIds("hi @Ayla, how are you?", picked)).toEqual(["1"]);
    expect(mentionedIds("@Aylan hi", picked)).toEqual([]);
    expect(mentionedIds("mail@Bora", picked)).toEqual([]);
  });
  it("sees the @word being typed", () => {
    expect(typingMention("hello @ay", 9)).toEqual({ start: 6, query: "ay" });
    expect(typingMention("hello @", 7)).toEqual({ start: 6, query: "" });
    expect(typingMention("mail@x", 6)).toBeNull();
  });
  it("splits text into mentions and links", () => {
    expect(chatParts("hi @Ayla see https://example.com.").map((p) => p.kind)).toEqual(["text", "mention", "text", "link", "text"]);
  });
  it("explains a refused message", () => {
    expect(chatError("kind words")).toMatch(/kind words/);
    expect(chatError("muted")).toMatch(/for a while/);
  });
});
