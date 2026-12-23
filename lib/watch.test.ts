import { describe, expect, it } from "vitest";
import { byVotes, clock, correction, placeNow, readWatch, untilText, youTubeId, type WatchItem, readCode, showCode } from "./watch";

describe("room codes", () => {
  it("reads a code however it is typed, and from an invite link", () => {
    for (const x of ["ABCD2345", " abcd-2345 ", "ABCD 2345", "https://mimo.example/announcements?room=ABCD2345", "https://x.test/announcements?c=a&room=abcd-2345#y"]) expect(readCode(x)).toBe("ABCD2345");
    for (const x of ["", "ABCD234", "ABCD23456", "https://mimo.example/announcements"]) expect(readCode(x)).toBeNull();
    expect(showCode("ABCD2345")).toBe("ABCD-2345");
  });
});

describe("watch together", () => {
  it("finds the video in every kind of YouTube link", () => {
    for (const s of [
      "dQw4w9WgXcQ",
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=30s",
      "youtube.com/watch?list=x&v=dQw4w9WgXcQ",
      "https://youtu.be/dQw4w9WgXcQ?si=abc",
      "https://m.youtube.com/shorts/dQw4w9WgXcQ",
      "https://www.youtube.com/live/dQw4w9WgXcQ",
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
    ])
      expect(youTubeId(s)).toBe("dQw4w9WgXcQ");
    for (const s of ["", "hello", "https://evil.com/watch?v=dQw4w9WgXcQ", "https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ", "https://youtube.com/@name", "https://youtu.be/short"]) expect(youTubeId(s)).toBeNull();
  });
  it("counts the place from the server's clock and the speed", () => {
    const at = "2026-12-23T10:00:00Z";
    const now = Date.parse(at) + 10_000;
    expect(placeNow({ playing: true, position: 5, rate: 1, at }, now)).toBe(15);
    expect(placeNow({ playing: true, position: 5, rate: 0.5, at }, now)).toBe(10);
    expect(placeNow({ playing: false, position: 5, rate: 1, at }, now)).toBe(5);
    expect(placeNow({ playing: true, position: 0, rate: 1, at }, now - 20_000)).toBe(0);
  });
  it("jumps only when it helps", () => {
    expect(correction({ target: 100, current: 99, moving: true, sinceSeek: 9999 })).toBe("ok");
    expect(correction({ target: 100, current: 80, moving: true, sinceSeek: 9999 })).toBe("seek");
    // Up to ten seconds: a little faster, no jump, until the gap is gone.
    expect(correction({ target: 100, current: 95, moving: true, sinceSeek: 0 })).toBe("ease");
    expect(correction({ target: 100, current: 99, moving: true, sinceSeek: 0, easing: true })).toBe("ease");
    expect(correction({ target: 100, current: 99.8, moving: true, sinceSeek: 0, easing: true })).toBe("ok");
    expect(correction({ target: 100, current: 95, moving: false, sinceSeek: 0 })).toBe("wait");
    // After a jump that did not help, wait longer.
    expect(correction({ target: 100, current: 80, moving: true, sinceSeek: 9999, tries: 2 })).toBe("wait");
    expect(correction({ target: 100, current: 80, moving: true, sinceSeek: 16500, tries: 2 })).toBe("seek");
    expect(correction({ target: 100, current: 0, moving: false, sinceSeek: 9999 })).toBe("wait");
    expect(correction({ target: 100, current: 80, moving: true, sinceSeek: 500 })).toBe("wait");
  });
  it("orders by votes, then by who waits longest", () => {
    const i = (id: number, created_at: string) => ({ id, created_at }) as WatchItem;
    const list = [i(1, "2026-01-02"), i(2, "2026-01-01"), i(3, "2026-01-03")];
    expect(byVotes(list, new Map([[3, ["a"]]])).map((x) => x.id)).toEqual([3, 2, 1]);
  });
  it("writes times in easy words", () => {
    expect(clock(65)).toBe("1:05");
    expect(clock(3700)).toBe("1:01:40");
    const now = Date.parse("2026-12-23T10:00:00Z");
    expect(untilText("2026-12-23T10:01:00Z", now)).toBe("in 1 minute");
    expect(untilText("2026-12-23T13:00:00Z", now)).toBe("in 3 hours");
    expect(untilText("2026-12-23T09:00:00Z", now)).toBe("now");
  });
  it("reads only its own card", () => {
    expect(readWatch({ kind: "watch", title: "A film", words: ["sea", 3] })).toEqual({ title: "A film", words: ["sea"] });
    expect(readWatch({ kind: "poll", title: "A film" })).toBeNull();
  });
});
