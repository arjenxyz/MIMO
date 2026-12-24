import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DOCK_RULES, DOCK_RULES_VERSION } from "./dockRules";

describe("the rules of The Dock", () => {
  it("say the same amount in both languages", () => {
    const shape = (l: "en" | "tr") => DOCK_RULES[l].rules.map((r) => [r.do?.length ?? 0, r.dont?.length ?? 0]);
    expect(shape("tr")).toEqual(shape("en"));
  });
  it("have the number that the database asks for", () => {
    const dir = "supabase/migrations/";
    const last = readdirSync(dir).sort().map((f) => /function public\.dock_rules_version\(\)[\s\S]*?select (\d+)/.exec(readFileSync(dir + f, "utf8"))?.[1]).filter(Boolean).at(-1);
    expect(Number(last)).toBe(DOCK_RULES_VERSION);
  });
});
