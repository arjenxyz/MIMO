import { describe, expect, it } from "vitest";
import { RELEASES, readEmbed, releasePost } from "./releases";

describe("releases", () => {
  it("keys are unique and entries are short", () => {
    const keys = RELEASES.map((r) => r.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const r of RELEASES) {
      expect(r.title.length).toBeLessThanOrEqual(60);
      expect(r.points.length).toBeLessThanOrEqual(8);
    }
  });
  it("builds a bot post for #updates", () => {
    const p = releasePost(RELEASES[0], "v900");
    expect(p).toMatchObject({ channel: "updates", author_kind: "bot", author_name: "MIMO", release_key: RELEASES[0].key });
    expect(p.embed.version).toBe("v900");
    expect(releasePost(RELEASES[0], "").embed.version).toBeUndefined();
  });
  it("reads only sane cards", () => {
    expect(readEmbed(null)).toBeNull();
    expect(readEmbed({ title: "" })).toBeNull();
    expect(readEmbed({ title: "Hi", points: ["a", 3, "", "b"] })).toEqual({ title: "Hi", summary: "", points: ["a", "b"], version: undefined });
  });
});
